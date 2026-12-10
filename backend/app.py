"""
Crop Disease Detection — Flask REST API (MongoDB Atlas / SQLite + Admin CRUD)
=============================================================================
Routes:
  GET    /                          -> API status JSON
  GET    /api/health                -> Render health check (database + model status)
  POST   /api/register              -> create user + signed Bearer token
  POST   /api/login                 -> authenticate + signed Bearer token
  POST   /api/logout                -> clear session cookie
  GET    /api/me                    -> current authenticated user
  GET    /api/profile               -> get current user profile
  PATCH  /api/profile               -> update name, farm_location, password
  POST   /api/admin/bootstrap       -> elevate current user to admin if 0 admins exist
  POST   /api/predict               -> upload image, run inference + NDVI spectral mapping
  GET    /api/history               -> list previous predictions for current user
  PATCH  /api/history/<id>          -> update user's scan notes
  DELETE /api/history/<id>          -> delete user's scan
  GET    /api/stats                 -> aggregate user analytics
  GET    /api/diseases              -> disease encyclopedia metadata
  GET    /api/report/<id>.pdf       -> download formatted PDF report (owner or admin)
  GET    /api/admin/overview        -> platform-wide KPIs, daily activity & scanner leaderboard
  GET    /api/admin/users           -> list all users + scan metrics
  POST   /api/admin/users           -> create user/admin
  PATCH  /api/admin/users/<id>      -> update user profile, role, status, password
  DELETE /api/admin/users/<id>      -> delete user + cascade their scans
  GET    /api/admin/predictions     -> list all scans across all users
  PATCH  /api/admin/predictions/<id>-> verify/update scan diagnosis & notes
  DELETE /api/admin/predictions/<id>-> delete any scan
  GET    /api/admin/reports/export.csv -> export full diagnostic CSV report
"""
import base64
import csv
import io
import json
import os
import uuid
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, Response, jsonify, request, send_file, send_from_directory, session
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

from db import create_store
from ndvi import compute_ndvi_stats
from predict import CLASSES, DISEASE_INFO, get_model_engine, is_model_loaded, predict_image

load_dotenv()

APP_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.environ.get("UPLOAD_DIR", os.path.join(APP_DIR, "static", "uploads"))
DB_PATH = os.environ.get("DATABASE_PATH", os.path.join(APP_DIR, "crop.db"))
ALLOWED_EXT = {"png", "jpg", "jpeg", "tif", "tiff", "webp"}
TOKEN_MAX_AGE = 60 * 60 * 24 * 7  # 7 days
ADMIN_SECRET_KEY = os.environ.get("ADMIN_SECRET_KEY", "crop2026").strip()
ADMIN_EMAILS = {
    e.strip().lower()
    for e in os.environ.get("ADMIN_EMAILS", "").split(",")
    if e.strip()
}

os.makedirs(UPLOAD_DIR, exist_ok=True)

app = Flask(__name__, static_folder=None)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-crop-disease-secret-change-in-prod")
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16 MB
app.config["SESSION_COOKIE_SAMESITE"] = "None" if os.environ.get("FLASK_ENV") == "production" else "Lax"
app.config["SESSION_COOKIE_SECURE"] = os.environ.get("FLASK_ENV") == "production"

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
store = create_store(DB_PATH)


# ---------- Helpers ----------
def _make_preview_data_url(fpath, max_dim=480):
    try:
        img = Image.open(fpath).convert("RGB")
        img.thumbnail((max_dim, max_dim))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=82)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/jpeg;base64,{b64}"
    except Exception:
        return None


def _resolve_upload_file(image_path):
    rel = (image_path or "").replace("\\", "/")
    prefix = "static/uploads/"
    if rel.startswith(prefix):
        return os.path.join(UPLOAD_DIR, rel[len(prefix):])
    return os.path.join(APP_DIR, rel)


def _remove_file_safe(image_path):
    try:
        full_path = _resolve_upload_file(image_path)
        if os.path.exists(full_path):
            os.remove(full_path)
    except OSError:
        pass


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
    u = store.get_user_by_id(uid)
    if u and u.get("email", "").lower() in ADMIN_EMAILS and u.get("role") != "admin":
        u = store.update_user(u["id"], {"role": "admin"}) or u
    return u


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = current_user()
        if not user:
            return jsonify({"error": "Authentication required"}), 401
        if user.get("status") == "suspended":
            return jsonify({"error": "Your account has been suspended by an administrator."}), 403
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn):
    @wraps(fn)
    @login_required
    def wrapper(*args, **kwargs):
        user = current_user()
        if user.get("role") != "admin":
            return jsonify({"error": "Administrator privileges required"}), 403
        return fn(*args, **kwargs)

    return wrapper


def _serialize_prediction(d):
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
    file_url = "/" + rel if rel and not rel.startswith("/") else rel
    image_url = d.get("image_data_url") or file_url
    return {
        "id": d["id"],
        "user_id": d.get("user_id"),
        "user_email": d.get("user_email") or "",
        "disease": d["disease"],
        "confidence": d["confidence"],
        "status": d["status"],
        "ndvi_mean": d["ndvi_mean"],
        "treatment": d["treatment"],
        "fertilizer": d["fertilizer"],
        "notes": d.get("notes") or "",
        "verified_by": d.get("verified_by") or "",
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
        "created_at": d.get("created_at"),
        "updated_at": d.get("updated_at") or d.get("created_at"),
    }


# ---------- Health & Info ----------
@app.get("/")
def root():
    return jsonify(
        {
            "service": "Crop Disease Detection API",
            "status": "online",
            "database": store.backend_name,
            "health": "/api/health",
            "model_loaded": is_model_loaded(),
            "model_engine": get_model_engine(),
        }
    )


@app.get("/api/health")
def api_health():
    db_ok = True
    if hasattr(store, "ping"):
        try:
            store.ping()
        except Exception as exc:
            db_ok = f"error: {exc}"
    payload = {
        "status": "ok",
        "service": "crop-disease-api",
        "database": store.backend_name,
        "database_ok": db_ok,
        "model_loaded": is_model_loaded(),
        "model_engine": get_model_engine(),
        "classes": CLASSES,
    }
    if getattr(store, "mongo_error", None):
        payload["mongo_fallback_reason"] = store.mongo_error
    return jsonify(payload)


@app.get("/api/diseases")
def api_diseases():
    return jsonify({"classes": CLASSES, "diseases": DISEASE_INFO})


@app.get("/static/uploads/<path:filename>")
def serve_upload(filename):
    return send_from_directory(UPLOAD_DIR, filename)


# ---------- Auth & Profile API ----------
@app.post("/api/register")
def api_register():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    pw = data.get("password") or ""
    full_name = (data.get("full_name") or "").strip()
    farm_location = (data.get("farm_location") or "").strip()
    requested_role = (data.get("role") or "user").strip().lower()
    admin_key = (data.get("admin_key") or "").strip()

    if "@" not in email or len(email) < 5 or len(pw) < 6:
        return jsonify({"error": "Enter a valid email and password (min 6 chars)."}), 400

    if requested_role == "admin" or admin_key:
        if admin_key != ADMIN_SECRET_KEY:
            return jsonify({"error": "Invalid private Admin key."}), 403
        role = "admin"
    elif email in ADMIN_EMAILS:
        role = "admin"
    else:
        role = "user"

    uid = store.create_user(
        email,
        generate_password_hash(pw),
        full_name=full_name,
        farm_location=farm_location,
        role=role,
        status="active",
    )
    if uid is None:
        return jsonify({"error": "Email is already registered."}), 409

    user_obj = store.get_user_by_id(uid)
    session["user_id"] = uid
    token = make_token(uid)
    return jsonify({"ok": True, "token": token, "user": user_obj}), 201


@app.post("/api/login")
def api_login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    pw = data.get("password") or ""
    u = store.get_user_by_email(email)
    if not u or not check_password_hash(u["password_hash"], pw):
        return jsonify({"error": "Invalid email or password."}), 401
    if u.get("status") == "suspended":
        return jsonify({"error": "Account suspended. Contact an administrator."}), 403

    if email in ADMIN_EMAILS and u.get("role") != "admin":
        store.update_user(u["id"], {"role": "admin"})

    session["user_id"] = u["id"]
    token = make_token(u["id"])
    user_obj = store.get_user_by_id(u["id"])
    return jsonify({"ok": True, "token": token, "email": u["email"], "user": user_obj})


@app.post("/api/logout")
def api_logout():
    session.clear()
    return jsonify({"ok": True})


@app.get("/api/me")
@login_required
def api_me():
    return jsonify({"user": current_user(), "database": store.backend_name})


@app.get("/api/profile")
@login_required
def api_get_profile():
    user = current_user()
    rows = store.get_user_stats_rows(user["id"])
    return jsonify(
        {
            "user": user,
            "database": store.backend_name,
            "scan_count": len(rows),
            "can_bootstrap_admin": store.count_admins() == 0,
        }
    )


@app.patch("/api/profile")
@login_required
def api_update_profile():
    user = current_user()
    data = request.get_json(silent=True) or {}
    updates = {}
    if "full_name" in data:
        updates["full_name"] = str(data.get("full_name") or "").strip()[:100]
    if "farm_location" in data:
        updates["farm_location"] = str(data.get("farm_location") or "").strip()[:120]
    if data.get("password"):
        pw = str(data["password"])
        if len(pw) < 6:
            return jsonify({"error": "New password must be at least 6 characters."}), 400
        updates["password_hash"] = generate_password_hash(pw)

    updated = store.update_user(user["id"], updates)
    return jsonify({"ok": True, "user": updated})


@app.post("/api/admin/bootstrap")
@login_required
def api_bootstrap_admin():
    """Allows a signed-in user to activate Admin role with the private Admin key."""
    user = current_user()
    data = request.get_json(silent=True) or {}
    admin_key = (data.get("admin_key") or "").strip()
    if admin_key:
        if admin_key != ADMIN_SECRET_KEY:
            return jsonify({"error": "Invalid private Admin key."}), 403
    elif store.count_admins() > 0 and user.get("role") != "admin":
        return jsonify({"error": "Private Admin key required."}), 403
    updated = store.update_user(user["id"], {"role": "admin"})
    return jsonify({"ok": True, "user": updated})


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
    image_data_url = _make_preview_data_url(fpath)

    pid = store.create_prediction(
        {
            "user_id": user["id"],
            "user_email": user["email"],
            "image_path": rel_url,
            "image_data_url": image_data_url,
            "disease": pred["disease"],
            "confidence": pred["confidence"],
            "status": status,
            "ndvi_mean": ndvi["mean"],
            "treatment": info.get("treatment"),
            "fertilizer": info.get("fertilizer"),
            "notes": "",
            "verified_by": "",
            "probabilities_json": json.dumps(pred.get("probabilities", {})),
            "zones_json": json.dumps(ndvi.get("zones", {})),
            "heatmap_data_url": ndvi.get("heatmap_data_url"),
            "lesion_overlay_data_url": ndvi.get("lesion_overlay_data_url"),
            "model_mode": pred.get("model_mode", "spectral_cv_heuristic"),
        }
    )

    return jsonify(
        {
            "id": pid,
            "user_id": user["id"],
            "user_email": user["email"],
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
            "notes": "",
            "image_url": image_data_url or ("/" + rel_url),
        }
    )


@app.get("/api/history")
@login_required
def api_history():
    rows = store.list_predictions(current_user()["id"], limit=100)
    return jsonify([_serialize_prediction(r) for r in rows])


@app.patch("/api/history/<int:pid>")
@login_required
def api_update_history(pid):
    data = request.get_json(silent=True) or {}
    notes = str(data.get("notes") or "").strip()[:1000]
    updated = store.update_prediction(pid, {"notes": notes}, user_id=current_user()["id"])
    if not updated:
        return jsonify({"error": "Prediction not found"}), 404
    return jsonify(_serialize_prediction(updated))


@app.delete("/api/history/<int:pid>")
@login_required
def api_delete_history(pid):
    deleted = store.delete_prediction(pid, user_id=current_user()["id"])
    if not deleted:
        return jsonify({"error": "Prediction not found"}), 404
    _remove_file_safe(deleted.get("image_path"))
    return jsonify({"ok": True})


@app.get("/api/stats")
@login_required
def api_stats():
    rows = store.get_user_stats_rows(current_user()["id"])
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


# ---------- Admin Overview, User CRUD, Prediction CRUD & Reports ----------
@app.get("/api/admin/overview")
@admin_required
def api_admin_overview():
    users = store.list_users_with_stats()
    rows = store.get_all_stats_rows()
    total_scans = len(rows)
    healthy = sum(1 for r in rows if r["status"] == "healthy")
    avg_conf = (sum(r["confidence"] for r in rows) / total_scans) if total_scans else 0.0
    ndvis = [r["ndvi_mean"] for r in rows if r["ndvi_mean"] is not None]
    avg_ndvi = (sum(ndvis) / len(ndvis)) if ndvis else 0.0

    disease_breakdown = {}
    daily_map = {}
    for r in rows:
        d_name = r["disease"]
        disease_breakdown[d_name] = disease_breakdown.get(d_name, 0) + 1
        day = str(r.get("created_at") or "")[:10]
        if day:
            entry = daily_map.setdefault(day, {"date": day, "total": 0, "healthy": 0, "unhealthy": 0})
            entry["total"] += 1
            if r["status"] == "healthy":
                entry["healthy"] += 1
            else:
                entry["unhealthy"] += 1

    daily_activity = sorted(daily_map.values(), key=lambda x: x["date"])[-14:]
    top_scanners = sorted(users, key=lambda u: u["scan_count"], reverse=True)[:8]

    return jsonify(
        {
            "database": store.backend_name,
            "total_users": len(users),
            "total_admins": sum(1 for u in users if u.get("role") == "admin"),
            "active_users": sum(1 for u in users if u.get("status") != "suspended"),
            "total_scans": total_scans,
            "healthy_count": healthy,
            "unhealthy_count": total_scans - healthy,
            "healthy_rate": round((healthy / total_scans) * 100.0, 1) if total_scans else 0.0,
            "avg_confidence": round(avg_conf, 1),
            "avg_ndvi": round(avg_ndvi, 3),
            "disease_breakdown": disease_breakdown,
            "daily_activity": daily_activity,
            "top_scanners": top_scanners,
        }
    )


@app.get("/api/admin/users")
@admin_required
def api_admin_list_users():
    return jsonify(store.list_users_with_stats())


@app.post("/api/admin/users")
@admin_required
def api_admin_create_user():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    pw = data.get("password") or ""
    full_name = (data.get("full_name") or "").strip()
    farm_location = (data.get("farm_location") or "").strip()
    role = data.get("role") if data.get("role") in {"user", "admin"} else "user"
    status = data.get("status") if data.get("status") in {"active", "suspended"} else "active"

    if "@" not in email or len(email) < 5 or len(pw) < 6:
        return jsonify({"error": "Valid email and password (min 6 chars) are required."}), 400

    uid = store.create_user(
        email,
        generate_password_hash(pw),
        full_name=full_name,
        farm_location=farm_location,
        role=role,
        status=status,
    )
    if uid is None:
        return jsonify({"error": "Email already exists."}), 409
    return jsonify({"ok": True, "user": store.get_user_by_id(uid)}), 201


@app.patch("/api/admin/users/<int:uid>")
@admin_required
def api_admin_update_user(uid):
    actor = current_user()
    target = store.get_user_by_id(uid)
    if not target:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {}
    if "full_name" in data:
        updates["full_name"] = str(data.get("full_name") or "").strip()[:100]
    if "farm_location" in data:
        updates["farm_location"] = str(data.get("farm_location") or "").strip()[:120]
    if "role" in data and data["role"] in {"user", "admin"}:
        if uid == actor["id"] and data["role"] != "admin":
            return jsonify({"error": "You cannot remove your own admin role."}), 400
        updates["role"] = data["role"]
    if "status" in data and data["status"] in {"active", "suspended"}:
        if uid == actor["id"] and data["status"] != "active":
            return jsonify({"error": "You cannot suspend your own account."}), 400
        updates["status"] = data["status"]
    if data.get("password"):
        pw = str(data["password"])
        if len(pw) < 6:
            return jsonify({"error": "Password must be at least 6 characters."}), 400
        updates["password_hash"] = generate_password_hash(pw)

    updated = store.update_user(uid, updates)
    return jsonify({"ok": True, "user": updated})


@app.delete("/api/admin/users/<int:uid>")
@admin_required
def api_admin_delete_user(uid):
    actor = current_user()
    if uid == actor["id"]:
        return jsonify({"error": "You cannot delete your own active admin account."}), 400
    deleted_preds = store.delete_user(uid)
    if deleted_preds is None:
        return jsonify({"error": "User not found."}), 404
    for p in deleted_preds:
        _remove_file_safe(p.get("image_path"))
    return jsonify({"ok": True, "deleted_scans": len(deleted_preds)})


@app.get("/api/admin/predictions")
@admin_required
def api_admin_list_predictions():
    rows = store.list_all_predictions(limit=300)
    return jsonify([_serialize_prediction(r) for r in rows])


@app.patch("/api/admin/predictions/<int:pid>")
@admin_required
def api_admin_update_prediction(pid):
    admin_user = current_user()
    data = request.get_json(silent=True) or {}
    updates = {"verified_by": admin_user["email"]}

    if data.get("disease") in DISEASE_INFO:
        updates["disease"] = data["disease"]
        updates["status"] = "healthy" if data["disease"].lower() == "healthy" else "unhealthy"
        info = DISEASE_INFO[data["disease"]]
        updates.setdefault("treatment", info.get("treatment"))
        updates.setdefault("fertilizer", info.get("fertilizer"))
    if data.get("status") in {"healthy", "unhealthy"}:
        updates["status"] = data["status"]
    if "treatment" in data:
        updates["treatment"] = str(data.get("treatment") or "").strip()
    if "fertilizer" in data:
        updates["fertilizer"] = str(data.get("fertilizer") or "").strip()
    if "notes" in data:
        updates["notes"] = str(data.get("notes") or "").strip()[:1000]

    updated = store.update_prediction(pid, updates, user_id=None)
    if not updated:
        return jsonify({"error": "Scan record not found."}), 404
    return jsonify(_serialize_prediction(updated))


@app.delete("/api/admin/predictions/<int:pid>")
@admin_required
def api_admin_delete_prediction(pid):
    deleted = store.delete_prediction(pid, user_id=None)
    if not deleted:
        return jsonify({"error": "Scan record not found."}), 404
    _remove_file_safe(deleted.get("image_path"))
    return jsonify({"ok": True})


@app.get("/api/admin/reports/export.csv")
@admin_required
def api_admin_export_csv():
    rows = store.list_all_predictions(limit=1000)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Scan ID",
            "User ID",
            "User Email",
            "Disease",
            "Confidence (%)",
            "Status",
            "NDVI Mean",
            "Treatment",
            "Fertilizer",
            "Agronomist Notes",
            "Verified By",
            "Created At (UTC)",
        ]
    )
    for r in rows:
        writer.writerow(
            [
                r.get("id"),
                r.get("user_id"),
                r.get("user_email") or "",
                r.get("disease"),
                f"{float(r.get('confidence', 0)):.2f}",
                r.get("status"),
                f"{float(r['ndvi_mean']):.4f}" if r.get("ndvi_mean") is not None else "",
                r.get("treatment") or "",
                r.get("fertilizer") or "",
                r.get("notes") or "",
                r.get("verified_by") or "",
                r.get("created_at") or "",
            ]
        )
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=agrovision_all_scans_report.csv"},
    )


# ---------- PDF report ----------
@app.get("/api/report/<int:pid>.pdf")
@login_required
def api_report(pid):
    user = current_user()
    row = (
        store.get_prediction(pid, user_id=None)
        if user.get("role") == "admin"
        else store.get_prediction(pid, user_id=user["id"])
    )
    if not row:
        return jsonify({"error": "Not found"}), 404

    buf = io.BytesIO()
    cv = pdfcanvas.Canvas(buf, pagesize=A4)
    w, h = A4

    cv.setFillColor(colors.HexColor("#0b132b"))
    cv.rect(0, h - 3.2 * cm, w, 3.2 * cm, fill=1, stroke=0)
    cv.setFillColor(colors.HexColor("#22c55e"))
    cv.setFont("Helvetica-Bold", 20)
    cv.drawString(2 * cm, h - 1.6 * cm, "AgroVision AI • Crop Diagnostic Report")
    cv.setFillColor(colors.HexColor("#cbd5e1"))
    cv.setFont("Helvetica", 10)
    cv.drawString(
        2 * cm,
        h - 2.3 * cm,
        f"Report #{pid}  |  User: {row.get('user_email') or user['email']}  |  {row['created_at']} UTC",
    )

    cv.setFillColor(colors.black)
    y = h - 4.5 * cm
    fields = [
        ("Detected Condition", row["disease"]),
        ("Model Confidence", f"{row['confidence']:.2f}%"),
        ("Canopy Health Status", row["status"].upper()),
        ("Mean NDVI Proxy", f"{row['ndvi_mean']:.3f}" if row["ndvi_mean"] is not None else "n/a"),
        ("Recommended Treatment", row["treatment"] or "—"),
        ("Fertilizer Guidance", row["fertilizer"] or "—"),
        ("Agronomist Notes", row.get("notes") or "—"),
        ("Verified By", row.get("verified_by") or "Automated Pipeline"),
    ]
    for label, val in fields:
        cv.setFont("Helvetica-Bold", 11)
        cv.drawString(2 * cm, y, f"{label}:")
        cv.setFont("Helvetica", 11)
        text_str = str(val)
        if len(text_str) > 65:
            cv.drawString(6.8 * cm, y, text_str[:65])
            y -= 0.55 * cm
            cv.drawString(6.8 * cm, y, text_str[65:130])
        else:
            cv.drawString(6.8 * cm, y, text_str)
        y -= 0.85 * cm

    try:
        img = None
        img_path = _resolve_upload_file(row.get("image_path"))
        if os.path.exists(img_path):
            img = Image.open(img_path).convert("RGB")
        elif row.get("image_data_url") and "," in row["image_data_url"]:
            raw_b64 = row["image_data_url"].split(",", 1)[1]
            img = Image.open(io.BytesIO(base64.b64decode(raw_b64))).convert("RGB")
        if img is not None:
            img.thumbnail((420, 420))
            tmp = io.BytesIO()
            img.save(tmp, format="PNG")
            tmp.seek(0)
            cv.drawImage(
                ImageReader(tmp),
                2 * cm,
                2.5 * cm,
                width=8.5 * cm,
                height=8.5 * cm,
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
