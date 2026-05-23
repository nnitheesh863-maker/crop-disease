"""
Crop Disease Detection — Flask REST API
=======================================
Routes:
  GET  /              -> dashboard (HTML)
  GET  /login         -> login page
  POST /api/register  -> create user
  POST /api/login     -> log in
  POST /api/logout    -> log out
  POST /api/predict   -> upload image, run CNN inference, return JSON
  GET  /api/history   -> list previous predictions for current user
  GET  /api/report/<id>.pdf -> download PDF report

Storage: SQLite (crop.db). Images saved under static/uploads/<user_id>/.
"""
import os, io, sqlite3, uuid, datetime as dt
from flask import Flask, request, jsonify, render_template, send_file, session, redirect, url_for
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from PIL import Image
from predict import predict_image, DISEASE_INFO
from ndvi import compute_ndvi_stats
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.lib.units import cm

APP_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(APP_DIR, "static", "uploads")
DB_PATH = os.path.join(APP_DIR, "crop.db")
ALLOWED_EXT = {"png", "jpg", "jpeg", "tif", "tiff"}

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "change-me-in-prod")
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16 MB
CORS(app, supports_credentials=True)


# ---------- Database ----------
def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS predictions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          image_path TEXT NOT NULL,
          disease TEXT NOT NULL,
          confidence REAL NOT NULL,
          status TEXT NOT NULL,
          ndvi_mean REAL,
          treatment TEXT,
          fertilizer TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id)
        );
        """)
init_db()


def current_user():
    uid = session.get("user_id")
    if not uid: return None
    with db() as c:
        return c.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()

def login_required(fn):
    from functools import wraps
    @wraps(fn)
    def wrapper(*a, **kw):
        if not current_user():
            return jsonify({"error": "auth required"}), 401
        return fn(*a, **kw)
    return wrapper


# ---------- Pages ----------
@app.route("/")
def index():
    if not current_user(): return redirect(url_for("login_page"))
    return render_template("dashboard.html", user=current_user())

@app.route("/login")
def login_page():
    return render_template("login.html")

@app.route("/result/<int:pid>")
@login_required
def result_page(pid):
    with db() as c:
        row = c.execute("SELECT * FROM predictions WHERE id=? AND user_id=?",
                        (pid, current_user()["id"])).fetchone()
    if not row: return "Not found", 404
    return render_template("result.html", p=dict(row))


# ---------- Auth API ----------
@app.post("/api/register")
def api_register():
    data = request.get_json(force=True)
    email = (data.get("email") or "").strip().lower()
    pw = data.get("password") or ""
    if len(email) < 3 or len(pw) < 6:
        return jsonify({"error": "invalid email or short password"}), 400
    try:
        with db() as c:
            c.execute("INSERT INTO users (email, password_hash) VALUES (?,?)",
                      (email, generate_password_hash(pw)))
        return jsonify({"ok": True})
    except sqlite3.IntegrityError:
        return jsonify({"error": "email already in use"}), 409

@app.post("/api/login")
def api_login():
    data = request.get_json(force=True)
    email = (data.get("email") or "").strip().lower()
    pw = data.get("password") or ""
    with db() as c:
        u = c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    if not u or not check_password_hash(u["password_hash"], pw):
        return jsonify({"error": "invalid credentials"}), 401
    session["user_id"] = u["id"]
    return jsonify({"ok": True, "email": u["email"]})

@app.post("/api/logout")
def api_logout():
    session.clear()
    return jsonify({"ok": True})


# ---------- Prediction API ----------
def allowed(name): return "." in name and name.rsplit(".",1)[1].lower() in ALLOWED_EXT

@app.post("/api/predict")
@login_required
def api_predict():
    if "image" not in request.files:
        return jsonify({"error": "no image"}), 400
    f = request.files["image"]
    if not f or not allowed(f.filename):
        return jsonify({"error": "invalid file"}), 400

    user = current_user()
    user_dir = os.path.join(UPLOAD_DIR, str(user["id"]))
    os.makedirs(user_dir, exist_ok=True)
    fname = f"{uuid.uuid4().hex}_{secure_filename(f.filename)}"
    fpath = os.path.join(user_dir, fname)
    f.save(fpath)

    # Inference
    try:
        pred = predict_image(fpath)
    except Exception as e:
        return jsonify({"error": f"inference failed: {e}"}), 500

    # NDVI (simulated from RGB if no NIR band)
    ndvi = compute_ndvi_stats(fpath)
    info = DISEASE_INFO.get(pred["disease"], {})
    status = "healthy" if pred["disease"].lower() == "healthy" else "unhealthy"

    with db() as c:
        cur = c.execute("""INSERT INTO predictions
            (user_id, image_path, disease, confidence, status, ndvi_mean, treatment, fertilizer)
            VALUES (?,?,?,?,?,?,?,?)""",
            (user["id"], os.path.relpath(fpath, APP_DIR),
             pred["disease"], pred["confidence"], status,
             ndvi["mean"], info.get("treatment"), info.get("fertilizer")))
        pid = cur.lastrowid

    return jsonify({
        "id": pid, "disease": pred["disease"], "confidence": pred["confidence"],
        "status": status, "ndvi": ndvi,
        "treatment": info.get("treatment"), "fertilizer": info.get("fertilizer"),
        "image_url": "/" + os.path.relpath(fpath, APP_DIR).replace(os.sep,"/"),
    })

@app.get("/api/history")
@login_required
def api_history():
    with db() as c:
        rows = c.execute("""SELECT * FROM predictions WHERE user_id=?
                             ORDER BY created_at DESC LIMIT 100""",
                          (current_user()["id"],)).fetchall()
    return jsonify([dict(r) for r in rows])


# ---------- PDF report ----------
@app.get("/api/report/<int:pid>.pdf")
@login_required
def api_report(pid):
    with db() as c:
        row = c.execute("SELECT * FROM predictions WHERE id=? AND user_id=?",
                        (pid, current_user()["id"])).fetchone()
    if not row: return "Not found", 404

    buf = io.BytesIO()
    cv = pdfcanvas.Canvas(buf, pagesize=A4)
    w, h = A4
    cv.setFont("Helvetica-Bold", 18)
    cv.drawString(2*cm, h-2*cm, "Crop Disease Detection Report")
    cv.setFont("Helvetica", 11)
    y = h - 3*cm
    for label, val in [
        ("Date", row["created_at"]),
        ("Disease", row["disease"]),
        ("Confidence", f'{row["confidence"]:.2f}%'),
        ("Status", row["status"].upper()),
        ("NDVI mean", f'{row["ndvi_mean"]:.3f}' if row["ndvi_mean"] is not None else "n/a"),
        ("Treatment", row["treatment"] or "—"),
        ("Fertilizer", row["fertilizer"] or "—"),
    ]:
        cv.drawString(2*cm, y, f"{label}: {val}")
        y -= 0.8*cm
    try:
        img = Image.open(os.path.join(APP_DIR, row["image_path"]))
        img.thumbnail((400,400))
        tmp = io.BytesIO(); img.save(tmp, format="PNG"); tmp.seek(0)
        cv.drawImage(Image.open(tmp).filename if False else tmp, 2*cm, 2*cm, width=10*cm, preserveAspectRatio=True, mask='auto')
    except Exception:
        pass
    cv.showPage(); cv.save()
    buf.seek(0)
    return send_file(buf, mimetype="application/pdf", as_attachment=True,
                     download_name=f"report_{pid}.pdf")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=True)
