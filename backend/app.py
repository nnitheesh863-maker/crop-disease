"""
Crop Disease Detection — Flask REST API (Render-ready)
====================================================
Routes:
  GET  /                    -> API status JSON
  GET  /api/health          -> Render health check
  POST /api/register        -> create user + return signed Bearer token
  POST /api/login           -> authenticate + return signed Bearer token
  POST /api/logout          -> clear session cookie
  GET  /api/me              -> current authenticated user
  POST /api/predict         -> upload image, run inference + NDVI spectral mapping
  GET  /api/history         -> list previous predictions for current user
  DELETE /api/history/<id>  -> delete a prediction entry
  GET  /api/stats           -> aggregate user analytics
  GET  /api/diseases        -> disease encyclopedia metadata
  GET  /api/report/<id>.pdf -> download formatted PDF report
  GET  /static/uploads/...  -> serve uploaded crop images
"""
import io
import json
import os
import sqlite3
import uuid
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_file, send_from_directory, session
from flask_cors import CORS
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas as pdfcanvas
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

from ndvi import compute_ndvi_stats
from predict import CLASSES, DISEASE_INFO, is_model_loaded, predict_image

load_dotenv()

APP_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.environ.get("UPLOAD_DIR", os.path.join(APP_DIR, "static", "uploads"))
DB_PATH = os.environ.get("DATABASE_PATH", os.path.join(APP_DIR, "crop.db"))
ALLOWED_EXT = {"png", "jpg", "jpeg", "tif", "tiff", "webp"}
TOKEN_MAX_AGE = 60 * 60 * 24 * 7  # 7 days

os.makedirs(UPLOAD_DIR, exist_ok=True)
if os.path.dirname(DB_PATH):
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)

app = Flask(__name__, static_folder=None)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-crop-disease-secret-change-in-prod")
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16 MB
app.config["SESSION_COOKIE_SAMESITE"] = "None" if os.environ.get("FLASK_ENV") == "production" else "Lax"
app.config["SESSION_COOKIE_SECURE"] = os.environ.get("FLASK_ENV") == "production"

# CORS configuration for Vercel frontend <-> Render backend
raw_origins = os.environ.get("CORS_ORIGINS", "*").strip()
if raw_origins == "*":
    CORS(
        app,
        resources={r"/*": {"origins": "*"}},
        supports_credentials=False,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )
else:
    allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    CORS(
        app,
        resources={r"/*": {"origins": allowed_origins}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

serializer = URLSafeTimedSerializer(app.config["SECRET_KEY"], salt="crop-auth-token")


# ---------- Database ----------
def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with db() as c:
        c.executescript(
            """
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
              probabilities_json TEXT,
              zones_json TEXT,
              heatmap_data_url TEXT,
              lesion_overlay_data_url TEXT,
              model_mode TEXT,
              created_at TEXT DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY(user_id) REFERENCES users(id)
            );
            """
        )
        # Safe schema migration for existing crop.db files
        existing_cols = {
            row["name"] for row in c.execute("PRAGMA table_info(predictions)").fetchall()
        }
        migrations = {
            "probabilities_json": "TEXT",
            "zones_json": "TEXT",
            "heatmap_data_url": "TEXT",
            "lesion_overlay_data_url": "TEXT",
            "model_mode": "TEXT",
        }
        for col, col_type in migrations.items():
            if col not in existing_cols:
                c.execute(f"ALTER TABLE predictions ADD COLUMN {col} {col_type}")


init_db()


# ---------- Token & Session Auth ----------
def make_token(user_id):
    return serializer.dumps({"uid": int(user_id)})


def verify_token(token):
    if not token:
        return None
    try:
        data = serializer.loads(token, max_age=TOKEN_MAX_AGE)
        return data.get("uid")
    except (BadSignature, SignatureExpired):
        return None


def _extract_uid():
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        uid = verify_token(auth_header[7:].strip())
        if uid is not None:
            return uid
    query_token = request.args.get("token")
    if query_token:
        uid = verify_token(query_token.strip())
        if uid is not None:
            return uid
    return session.get("user_id")


def current_user():
    uid = _extract_uid()
    if not uid:
        return None
    with db() as c:
        return c.execute(
            "SELECT id, email, created_at FROM users WHERE id=?", (uid,)
        ).fetchone()


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = current_user()
        if not user:
            return jsonify({"error": "Authentication required"}), 401
        return fn(*args, **kwargs)

    return wrapper


def _serialize_prediction(row):
    d = dict(row)
    probs = {}
    zones = {}
    if d.get("probabilities_json"):
        try:
            probs = json.loads(d["probabilities_json"])
        except Exception:
            probs = {}
    if d.get("zones_json"):
        try:
            zones = json.loads(d["zones_json"])
        except Exception:
            zones = {}
    info = DISEASE_INFO.get(d["disease"], {})
    rel = (d.get("image_path") or "").replace("\\", "/")
    if rel and not rel.startswith("/"):
        image_url = "/" + rel
    else:
        image_url = rel
    return {
        "id": d["id"],
        "disease": d["disease"],
        "confidence": d["confidence"],
        "status": d["status"],
        "ndvi_mean": d["ndvi_mean"],
        "treatment": d["treatment"],
        "fertilizer": d["fertilizer"],
        "probabilities": probs,
        "zones": zones,
        "heatmap_data_url": d.get("heatmap_data_url"),
        "lesion_overlay_data_url": d.get("lesion_overlay_data_url"),
        "model_mode": d.get("model_mode") or "spectral_cv_heuristic",
        "severity": info.get("severity", "Unknown"),
        "pathogen_type": info.get("pathogen_type", ""),
        "symptoms": info.get("symptoms", ""),
        "prevention": info.get("prevention", ""),
        "color": info.get("color", "#22c55e"),
        "image_url": image_url,
        "created_at": d["created_at"],
    }


# ---------- Health & Info ----------
@app.get("/")
def root():
    return jsonify(
        {
            "service": "Crop Disease Detection API",
            "status": "online",
            "health": "/api/health",
            "model_loaded": is_model_loaded(),
        }
    )


@app.get("/api/health")
def api_health():
    return jsonify(
        {
            "status": "ok",
            "service": "crop-disease-api",
            "model_loaded": is_model_loaded(),
            "classes": CLASSES,
        }
    )


@app.get("/api/diseases")
def api_diseases():
    return jsonify({"classes": CLASSES, "diseases": DISEASE_INFO})


@app.get("/static/uploads/<path:filename>")
def serve_upload(filename):
    return send_from_directory(UPLOAD_DIR, filename)


# ---------- Auth API ----------
@app.post("/api/register")
def api_register():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    pw = data.get("password") or ""
    if "@" not in email or len(email) < 5 or len(pw) < 6:
        return jsonify({"error": "Enter a valid email and password (min 6 chars)."}), 400
    try:
        with db() as c:
            cur = c.execute(
                "INSERT INTO users (email, password_hash) VALUES (?,?)",
                (email, generate_password_hash(pw)),
            )
            uid = cur.lastrowid
        session["user_id"] = uid
        token = make_token(uid)
        return jsonify({"ok": True, "token": token, "user": {"id": uid, "email": email}}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Email is already registered."}), 409


@app.post("/api/login")
def api_login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    pw = data.get("password") or ""
    with db() as c:
        u = c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    if not u or not check_password_hash(u["password_hash"], pw):
        return jsonify({"error": "Invalid email or password."}), 401
    session["user_id"] = u["id"]
    token = make_token(u["id"])
    return jsonify(
        {
            "ok": True,
            "token": token,
            "email": u["email"],
            "user": {"id": u["id"], "email": u["email"]},
        }
    )


@app.post("/api/logout")
def api_logout():
    session.clear()
    return jsonify({"ok": True})


@app.get("/api/me")
@login_required
def api_me():
    u = current_user()
    return jsonify({"user": dict(u)})


# ---------- Prediction API ----------
def allowed(name):
    return "." in name and name.rsplit(".", 1)[1].lower() in ALLOWED_EXT


@app.post("/api/predict")
@login_required
def api_predict():
    if "image" not in request.files:
        return jsonify({"error": "No image file provided."}), 400
    f = request.files["image"]
    if not f or not f.filename or not allowed(f.filename):
        return jsonify({"error": "Unsupported file type. Use PNG, JPG, WEBP, or TIF."}), 400

    user = current_user()
    user_dir = os.path.join(UPLOAD_DIR, str(user["id"]))
    os.makedirs(user_dir, exist_ok=True)
    fname = f"{uuid.uuid4().hex}_{secure_filename(f.filename)}"
    fpath = os.path.join(user_dir, fname)
    f.save(fpath)

    try:
        pred = predict_image(fpath)
    except Exception as e:
        return jsonify({"error": f"Inference failed: {e}"}), 500

    ndvi = compute_ndvi_stats(fpath)
    info = DISEASE_INFO.get(pred["disease"], {})
    status = "healthy" if pred["disease"].lower() == "healthy" else "unhealthy"
    rel_url = f"static/uploads/{user['id']}/{fname}"

    with db() as c:
        cur = c.execute(
            """INSERT INTO predictions
            (user_id, image_path, disease, confidence, status, ndvi_mean, treatment, fertilizer,
             probabilities_json, zones_json, heatmap_data_url, lesion_overlay_data_url, model_mode)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                user["id"],
                rel_url,
                pred["disease"],
                pred["confidence"],
                status,
                ndvi["mean"],
                info.get("treatment"),
                info.get("fertilizer"),
                json.dumps(pred.get("probabilities", {})),
                json.dumps(ndvi.get("zones", {})),
                ndvi.get("heatmap_data_url"),
                ndvi.get("lesion_overlay_data_url"),
                pred.get("model_mode", "spectral_cv_heuristic"),
            ),
        )
        pid = cur.lastrowid

    return jsonify(
        {
            "id": pid,
            "disease": pred["disease"],
            "confidence": pred["confidence"],
            "probabilities": pred.get("probabilities", {}),
            "model_mode": pred.get("model_mode", "spectral_cv_heuristic"),
            "status": status,
            "ndvi": ndvi,
            "treatment": info.get("treatment"),
            "fertilizer": info.get("fertilizer"),
            "prevention": info.get("prevention"),
            "symptoms": info.get("symptoms"),
            "severity": info.get("severity"),
            "pathogen_type": info.get("pathogen_type"),
            "color": info.get("color", "#22c55e"),
            "image_url": "/" + rel_url,
        }
    )


@app.get("/api/history")
@login_required
def api_history():
    with db() as c:
        rows = c.execute(
            """SELECT * FROM predictions WHERE user_id=?
               ORDER BY created_at DESC, id DESC LIMIT 100""",
            (current_user()["id"],),
        ).fetchall()
    return jsonify([_serialize_prediction(r) for r in rows])


def _resolve_upload_file(image_path):
    rel = (image_path or "").replace("\\", "/")
    prefix = "static/uploads/"
    if rel.startswith(prefix):
        return os.path.join(UPLOAD_DIR, rel[len(prefix):])
    return os.path.join(APP_DIR, rel)


@app.delete("/api/history/<int:pid>")
@login_required
def api_delete_history(pid):
    user = current_user()
    with db() as c:
        row = c.execute(
            "SELECT image_path FROM predictions WHERE id=? AND user_id=?",
            (pid, user["id"]),
        ).fetchone()
        if not row:
            return jsonify({"error": "Prediction not found"}), 404
        c.execute("DELETE FROM predictions WHERE id=? AND user_id=?", (pid, user["id"]))
    try:
        full_path = _resolve_upload_file(row["image_path"])
        if os.path.exists(full_path):
            os.remove(full_path)
    except OSError:
        pass
    return jsonify({"ok": True})


@app.get("/api/stats")
@login_required
def api_stats():
    uid = current_user()["id"]
    with db() as c:
        rows = c.execute(
            "SELECT disease, confidence, status, ndvi_mean FROM predictions WHERE user_id=?",
            (uid,),
        ).fetchall()
    total = len(rows)
    if total == 0:
        return jsonify(
            {
                "total_scans": 0,
                "healthy_count": 0,
                "unhealthy_count": 0,
                "healthy_rate": 0.0,
                "avg_confidence": 0.0,
                "avg_ndvi": 0.0,
                "disease_breakdown": {},
            }
        )
    healthy = sum(1 for r in rows if r["status"] == "healthy")
    avg_conf = sum(r["confidence"] for r in rows) / total
    ndvis = [r["ndvi_mean"] for r in rows if r["ndvi_mean"] is not None]
    avg_ndvi = sum(ndvis) / len(ndvis) if ndvis else 0.0
    breakdown = {}
    for r in rows:
        breakdown[r["disease"]] = breakdown.get(r["disease"], 0) + 1
    return jsonify(
        {
            "total_scans": total,
            "healthy_count": healthy,
            "unhealthy_count": total - healthy,
            "healthy_rate": round(healthy / total * 100.0, 1),
            "avg_confidence": round(avg_conf, 1),
            "avg_ndvi": round(avg_ndvi, 3),
            "disease_breakdown": breakdown,
        }
    )


# ---------- PDF report ----------
@app.get("/api/report/<int:pid>.pdf")
@login_required
def api_report(pid):
    with db() as c:
        row = c.execute(
            "SELECT * FROM predictions WHERE id=? AND user_id=?",
            (pid, current_user()["id"]),
        ).fetchone()
    if not row:
        return jsonify({"error": "Not found"}), 404

    buf = io.BytesIO()
    cv = pdfcanvas.Canvas(buf, pagesize=A4)
    w, h = A4

    # Header banner
    cv.setFillColor(colors.HexColor("#0b132b"))
    cv.rect(0, h - 3.2 * cm, w, 3.2 * cm, fill=1, stroke=0)
    cv.setFillColor(colors.HexColor("#22c55e"))
    cv.setFont("Helvetica-Bold", 20)
    cv.drawString(2 * cm, h - 1.6 * cm, "AgroVision AI • Crop Diagnostic Report")
    cv.setFillColor(colors.HexColor("#cbd5e1"))
    cv.setFont("Helvetica", 10)
    cv.drawString(2 * cm, h - 2.3 * cm, f"Report #{pid}  |  Generated: {row['created_at']} UTC")

    cv.setFillColor(colors.black)
    y = h - 4.5 * cm
    fields = [
        ("Detected Condition", row["disease"]),
        ("Model Confidence", f"{row['confidence']:.2f}%"),
        ("Canopy Health Status", row["status"].upper()),
        ("Mean NDVI Proxy", f"{row['ndvi_mean']:.3f}" if row["ndvi_mean"] is not None else "n/a"),
        ("Recommended Treatment", row["treatment"] or "—"),
        ("Fertilizer Guidance", row["fertilizer"] or "—"),
    ]
    for label, val in fields:
        cv.setFont("Helvetica-Bold", 11)
        cv.drawString(2 * cm, y, f"{label}:")
        cv.setFont("Helvetica", 11)
        # Wrap long lines nicely
        text_str = str(val)
        if len(text_str) > 65:
            cv.drawString(6.8 * cm, y, text_str[:65])
            y -= 0.55 * cm
            cv.drawString(6.8 * cm, y, text_str[65:130])
        else:
            cv.drawString(6.8 * cm, y, text_str)
        y -= 0.85 * cm

    try:
        img_path = _resolve_upload_file(row["image_path"])
        if os.path.exists(img_path):
            img = Image.open(img_path).convert("RGB")
            img.thumbnail((420, 420))
            tmp = io.BytesIO()
            img.save(tmp, format="PNG")
            tmp.seek(0)
            cv.drawImage(
                ImageReader(tmp),
                2 * cm,
                3.5 * cm,
                width=9 * cm,
                height=9 * cm,
                preserveAspectRatio=True,
            )
    except Exception:
        pass

    cv.showPage()
    cv.save()
    buf.seek(0)
    return send_file(
        buf,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"crop_report_{pid}.pdf",
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=True)
