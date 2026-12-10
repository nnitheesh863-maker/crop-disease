"""
db.py — Unified persistence layer supporting MongoDB Atlas (primary when MONGODB_URI
is configured) with automatic SQLite fallback. Supports User profiles, Admin role,
full CRUD on users & predictions, and platform-wide reporting queries.
"""
import os
import sqlite3
from datetime import datetime, timezone

try:
    import certifi
except ImportError:
    certifi = None

try:
    from pymongo import ASCENDING, DESCENDING, MongoClient, ReturnDocument
    from pymongo.errors import DuplicateKeyError, PyMongoError
except ImportError:
    ASCENDING = 1
    DESCENDING = -1
    MongoClient = None
    ReturnDocument = None
    DuplicateKeyError = Exception
    PyMongoError = Exception


def _utc_now_str():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


class SQLiteStore:
    backend_name = "sqlite"

    def __init__(self, db_path):
        self.db_path = db_path
        if os.path.dirname(db_path):
            os.makedirs(os.path.dirname(db_path), exist_ok=True)
        self._init_db()

    def _conn(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self):
        with self._conn() as c:
            c.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  email TEXT UNIQUE NOT NULL,
                  password_hash TEXT NOT NULL,
                  full_name TEXT DEFAULT '',
                  farm_location TEXT DEFAULT '',
                  role TEXT DEFAULT 'user',
                  status TEXT DEFAULT 'active',
                  created_at TEXT DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS predictions (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  user_id INTEGER NOT NULL,
                  user_email TEXT DEFAULT '',
                  image_path TEXT NOT NULL,
                  image_data_url TEXT,
                  disease TEXT NOT NULL,
                  confidence REAL NOT NULL,
                  status TEXT NOT NULL,
                  ndvi_mean REAL,
                  treatment TEXT,
                  fertilizer TEXT,
                  notes TEXT DEFAULT '',
                  verified_by TEXT DEFAULT '',
                  probabilities_json TEXT,
                  zones_json TEXT,
                  heatmap_data_url TEXT,
                  lesion_overlay_data_url TEXT,
                  model_mode TEXT,
                  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY(user_id) REFERENCES users(id)
                );
                """
            )
            user_cols = {
                row["name"] for row in c.execute("PRAGMA table_info(users)").fetchall()
            }
            for col, default in [
                ("full_name", "TEXT DEFAULT ''"),
                ("farm_location", "TEXT DEFAULT ''"),
                ("role", "TEXT DEFAULT 'user'"),
                ("status", "TEXT DEFAULT 'active'"),
            ]:
                if col not in user_cols:
                    c.execute(f"ALTER TABLE users ADD COLUMN {col} {default}")

            pred_cols = {
                row["name"] for row in c.execute("PRAGMA table_info(predictions)").fetchall()
            }
            for col, col_type in {
                "user_email": "TEXT DEFAULT ''",
                "image_data_url": "TEXT",
                "notes": "TEXT DEFAULT ''",
                "verified_by": "TEXT DEFAULT ''",
                "probabilities_json": "TEXT",
                "zones_json": "TEXT",
                "heatmap_data_url": "TEXT",
                "lesion_overlay_data_url": "TEXT",
                "model_mode": "TEXT",
                "updated_at": "TEXT DEFAULT ''",
            }.items():
                if col not in pred_cols:
                    c.execute(f"ALTER TABLE predictions ADD COLUMN {col} {col_type}")

    def count_users(self):
        with self._conn() as c:
            return int(c.execute("SELECT COUNT(*) FROM users").fetchone()[0])

    def count_admins(self):
        with self._conn() as c:
            return int(
                c.execute("SELECT COUNT(*) FROM users WHERE role='admin'").fetchone()[0]
            )

    def create_user(self, email, password_hash, full_name="", farm_location="", role=None, status="active"):
        if role is None:
            role = "admin" if self.count_users() == 0 else "user"
        try:
            with self._conn() as c:
                cur = c.execute(
                    """INSERT INTO users (email, password_hash, full_name, farm_location, role, status)
                       VALUES (?,?,?,?,?,?)""",
                    (email, password_hash, full_name, farm_location, role, status),
                )
                return cur.lastrowid
        except sqlite3.IntegrityError:
            return None

    def get_user_by_email(self, email):
        with self._conn() as c:
            row = c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
            return dict(row) if row else None

    def get_user_by_id(self, uid):
        with self._conn() as c:
            row = c.execute(
                """SELECT id, email, full_name, farm_location, role, status, created_at
                   FROM users WHERE id=?""",
                (int(uid),),
            ).fetchone()
            if not row:
                return None
            d = dict(row)
            d["role"] = d.get("role") or ("admin" if d["id"] == 1 else "user")
            d["status"] = d.get("status") or "active"
            return d

    def update_user(self, uid, fields):
        allowed = {"full_name", "farm_location", "role", "status", "password_hash", "email"}
        updates = {k: v for k, v in fields.items() if k in allowed and v is not None}
        if not updates:
            return self.get_user_by_id(uid)
        sets = ", ".join(f"{k}=?" for k in updates)
        vals = list(updates.values()) + [int(uid)]
        try:
            with self._conn() as c:
                c.execute(f"UPDATE users SET {sets} WHERE id=?", vals)
            return self.get_user_by_id(uid)
        except sqlite3.IntegrityError:
            return None

    def delete_user(self, uid):
        with self._conn() as c:
            pred_rows = c.execute(
                "SELECT image_path FROM predictions WHERE user_id=?", (int(uid),)
            ).fetchall()
            c.execute("DELETE FROM predictions WHERE user_id=?", (int(uid),))
            cur = c.execute("DELETE FROM users WHERE id=?", (int(uid),))
            if cur.rowcount == 0:
                return None
            return [dict(r) for r in pred_rows]

    def list_users_with_stats(self):
        with self._conn() as c:
            rows = c.execute(
                """
                SELECT u.id, u.email, u.full_name, u.farm_location, u.role, u.status, u.created_at,
                       COUNT(p.id) AS scan_count,
                       SUM(CASE WHEN p.status='healthy' THEN 1 ELSE 0 END) AS healthy_count,
                       AVG(p.ndvi_mean) AS avg_ndvi,
                       MAX(p.created_at) AS last_scan_at
                FROM users u
                LEFT JOIN predictions p ON u.id = p.user_id
                GROUP BY u.id
                ORDER BY u.id DESC
                """
            ).fetchall()
            result = []
            for r in rows:
                d = dict(r)
                d["role"] = d.get("role") or ("admin" if d["id"] == 1 else "user")
                d["status"] = d.get("status") or "active"
                d["scan_count"] = int(d["scan_count"] or 0)
                d["healthy_count"] = int(d["healthy_count"] or 0)
                d["avg_ndvi"] = round(float(d["avg_ndvi"]), 3) if d["avg_ndvi"] is not None else 0.0
                result.append(d)
            return result

    def create_prediction(self, doc):
        now = _utc_now_str()
        with self._conn() as c:
            cur = c.execute(
                """INSERT INTO predictions
                (user_id, user_email, image_path, image_data_url, disease, confidence, status,
                 ndvi_mean, treatment, fertilizer, notes, verified_by, probabilities_json,
                 zones_json, heatmap_data_url, lesion_overlay_data_url, model_mode, created_at, updated_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    doc["user_id"],
                    doc.get("user_email", ""),
                    doc["image_path"],
                    doc.get("image_data_url"),
                    doc["disease"],
                    doc["confidence"],
                    doc["status"],
                    doc["ndvi_mean"],
                    doc.get("treatment"),
                    doc.get("fertilizer"),
                    doc.get("notes", ""),
                    doc.get("verified_by", ""),
                    doc.get("probabilities_json"),
                    doc.get("zones_json"),
                    doc.get("heatmap_data_url"),
                    doc.get("lesion_overlay_data_url"),
                    doc.get("model_mode"),
                    now,
                    now,
                ),
            )
            return cur.lastrowid

    def list_predictions(self, user_id, limit=100):
        with self._conn() as c:
            rows = c.execute(
                """SELECT p.*, COALESCE(NULLIF(p.user_email, ''), u.email) AS user_email
                   FROM predictions p
                   LEFT JOIN users u ON p.user_id = u.id
                   WHERE p.user_id=?
                   ORDER BY p.id DESC LIMIT ?""",
                (int(user_id), limit),
            ).fetchall()
            return [dict(r) for r in rows]

    def list_all_predictions(self, limit=300):
        with self._conn() as c:
            rows = c.execute(
                """SELECT p.*, COALESCE(NULLIF(p.user_email, ''), u.email) AS user_email
                   FROM predictions p
                   LEFT JOIN users u ON p.user_id = u.id
                   ORDER BY p.id DESC LIMIT ?""",
                (limit,),
            ).fetchall()
            return [dict(r) for r in rows]

    def get_prediction(self, pid, user_id=None):
        with self._conn() as c:
            if user_id is None:
                row = c.execute(
                    """SELECT p.*, COALESCE(NULLIF(p.user_email, ''), u.email) AS user_email
                       FROM predictions p LEFT JOIN users u ON p.user_id = u.id
                       WHERE p.id=?""",
                    (int(pid),),
                ).fetchone()
            else:
                row = c.execute(
                    """SELECT p.*, COALESCE(NULLIF(p.user_email, ''), u.email) AS user_email
                       FROM predictions p LEFT JOIN users u ON p.user_id = u.id
                       WHERE p.id=? AND p.user_id=?""",
                    (int(pid), int(user_id)),
                ).fetchone()
            return dict(row) if row else None

    def update_prediction(self, pid, fields, user_id=None):
        allowed = {"disease", "status", "treatment", "fertilizer", "notes", "verified_by"}
        updates = {k: v for k, v in fields.items() if k in allowed and v is not None}
        if not updates:
            return self.get_prediction(pid, user_id=user_id)
        updates["updated_at"] = _utc_now_str()
        sets = ", ".join(f"{k}=?" for k in updates)
        vals = list(updates.values()) + [int(pid)]
        with self._conn() as c:
            if user_id is None:
                c.execute(f"UPDATE predictions SET {sets} WHERE id=?", vals)
            else:
                vals.append(int(user_id))
                c.execute(f"UPDATE predictions SET {sets} WHERE id=? AND user_id=?", vals)
        return self.get_prediction(pid, user_id=user_id)

    def delete_prediction(self, pid, user_id=None):
        with self._conn() as c:
            if user_id is None:
                row = c.execute("SELECT image_path FROM predictions WHERE id=?", (int(pid),)).fetchone()
                if not row:
                    return None
                c.execute("DELETE FROM predictions WHERE id=?", (int(pid),))
            else:
                row = c.execute(
                    "SELECT image_path FROM predictions WHERE id=? AND user_id=?",
                    (int(pid), int(user_id)),
                ).fetchone()
                if not row:
                    return None
                c.execute(
                    "DELETE FROM predictions WHERE id=? AND user_id=?",
                    (int(pid), int(user_id)),
                )
            return dict(row)

    def get_user_stats_rows(self, user_id):
        with self._conn() as c:
            rows = c.execute(
                "SELECT disease, confidence, status, ndvi_mean FROM predictions WHERE user_id=?",
                (int(user_id),),
            ).fetchall()
            return [dict(r) for r in rows]

    def get_all_stats_rows(self):
        with self._conn() as c:
            rows = c.execute(
                """SELECT p.id, p.user_id, COALESCE(NULLIF(p.user_email, ''), u.email) AS user_email,
                          p.disease, p.confidence, p.status, p.ndvi_mean, p.created_at
                   FROM predictions p LEFT JOIN users u ON p.user_id = u.id"""
            ).fetchall()
            return [dict(r) for r in rows]


class MongoStore:
    backend_name = "mongodb"

    def __init__(self, uri, db_name="crop_disease"):
        if MongoClient is None:
            raise RuntimeError("pymongo is not installed")
        kwargs = {"serverSelectionTimeoutMS": 6000}
        if certifi is not None and uri.startswith("mongodb+srv://"):
            kwargs["tlsCAFile"] = certifi.where()
        self.client = MongoClient(uri, **kwargs)
        default_db = self.client.get_default_database(default=None)
        self.db = default_db if default_db is not None else self.client[db_name]
        self.users = self.db["users"]
        self.predictions = self.db["predictions"]
        self.counters = self.db["counters"]
        self.ping()
        self._init_indexes()

    def _init_indexes(self):
        self.users.create_index([("email", ASCENDING)], unique=True)
        self.users.create_index([("id", ASCENDING)], unique=True)
        self.predictions.create_index([("id", ASCENDING)], unique=True)
        self.predictions.create_index([("user_id", ASCENDING), ("id", DESCENDING)])

    def _next_id(self, name):
        doc = self.counters.find_one_and_update(
            {"_id": name},
            {"$inc": {"seq": 1}},
            upsert=True,
            return_document=ReturnDocument.AFTER,
        )
        return int(doc["seq"])

    def ping(self):
        self.client.admin.command("ping")
        return True

    def count_users(self):
        return self.users.count_documents({})

    def count_admins(self):
        return self.users.count_documents({"role": "admin"})

    def create_user(self, email, password_hash, full_name="", farm_location="", role=None, status="active"):
        if role is None:
            role = "admin" if self.count_users() == 0 else "user"
        uid = self._next_id("users")
        try:
            self.users.insert_one(
                {
                    "id": uid,
                    "email": email,
                    "password_hash": password_hash,
                    "full_name": full_name,
                    "farm_location": farm_location,
                    "role": role,
                    "status": status,
                    "created_at": _utc_now_str(),
                }
            )
            return uid
        except DuplicateKeyError:
            return None

    def get_user_by_email(self, email):
        doc = self.users.find_one({"email": email}, {"_id": 0})
        if doc:
            doc.setdefault("role", "admin" if doc.get("id") == 1 else "user")
            doc.setdefault("status", "active")
            doc.setdefault("full_name", "")
            doc.setdefault("farm_location", "")
        return doc

    def get_user_by_id(self, uid):
        doc = self.users.find_one(
            {"id": int(uid)},
            {
                "_id": 0,
                "id": 1,
                "email": 1,
                "full_name": 1,
                "farm_location": 1,
                "role": 1,
                "status": 1,
                "created_at": 1,
            },
        )
        if doc:
            doc.setdefault("role", "admin" if doc.get("id") == 1 else "user")
            doc.setdefault("status", "active")
            doc.setdefault("full_name", "")
            doc.setdefault("farm_location", "")
        return doc

    def update_user(self, uid, fields):
        allowed = {"full_name", "farm_location", "role", "status", "password_hash", "email"}
        updates = {k: v for k, v in fields.items() if k in allowed and v is not None}
        if not updates:
            return self.get_user_by_id(uid)
        try:
            self.users.update_one({"id": int(uid)}, {"$set": updates})
            return self.get_user_by_id(uid)
        except DuplicateKeyError:
            return None

    def delete_user(self, uid):
        user_doc = self.users.find_one_and_delete({"id": int(uid)}, projection={"_id": 0})
        if not user_doc:
            return None
        preds = list(
            self.predictions.find({"user_id": int(uid)}, {"_id": 0, "image_path": 1})
        )
        self.predictions.delete_many({"user_id": int(uid)})
        return preds

    def list_users_with_stats(self):
        users = list(
            self.users.find({}, {"_id": 0, "password_hash": 0}).sort([("id", DESCENDING)])
        )
        agg = list(
            self.predictions.aggregate(
                [
                    {
                        "$group": {
                            "_id": "$user_id",
                            "scan_count": {"$sum": 1},
                            "healthy_count": {
                                "$sum": {"$cond": [{"$eq": ["$status", "healthy"]}, 1, 0]}
                            },
                            "avg_ndvi": {"$avg": "$ndvi_mean"},
                            "last_scan_at": {"$max": "$created_at"},
                        }
                    }
                ]
            )
        )
        stats_map = {item["_id"]: item for item in agg}
        result = []
        for u in users:
            st = stats_map.get(u["id"], {})
            u.setdefault("role", "admin" if u.get("id") == 1 else "user")
            u.setdefault("status", "active")
            u.setdefault("full_name", "")
            u.setdefault("farm_location", "")
            u["scan_count"] = int(st.get("scan_count", 0))
            u["healthy_count"] = int(st.get("healthy_count", 0))
            avg_ndvi = st.get("avg_ndvi")
            u["avg_ndvi"] = round(float(avg_ndvi), 3) if avg_ndvi is not None else 0.0
            u["last_scan_at"] = st.get("last_scan_at")
            result.append(u)
        return result

    def create_prediction(self, doc):
        pid = self._next_id("predictions")
        now = _utc_now_str()
        record = {
            "id": pid,
            "user_id": int(doc["user_id"]),
            "user_email": doc.get("user_email", ""),
            "image_path": doc["image_path"],
            "image_data_url": doc.get("image_data_url"),
            "disease": doc["disease"],
            "confidence": float(doc["confidence"]),
            "status": doc["status"],
            "ndvi_mean": float(doc["ndvi_mean"]) if doc["ndvi_mean"] is not None else None,
            "treatment": doc.get("treatment"),
            "fertilizer": doc.get("fertilizer"),
            "notes": doc.get("notes", ""),
            "verified_by": doc.get("verified_by", ""),
            "probabilities_json": doc.get("probabilities_json"),
            "zones_json": doc.get("zones_json"),
            "heatmap_data_url": doc.get("heatmap_data_url"),
            "lesion_overlay_data_url": doc.get("lesion_overlay_data_url"),
            "model_mode": doc.get("model_mode"),
            "created_at": now,
            "updated_at": now,
        }
        self.predictions.insert_one(record)
        return pid

    def _attach_emails(self, rows):
        missing_uids = {r["user_id"] for r in rows if not r.get("user_email")}
        email_map = {}
        if missing_uids:
            for u in self.users.find({"id": {"$in": list(missing_uids)}}, {"_id": 0, "id": 1, "email": 1}):
                email_map[u["id"]] = u["email"]
        for r in rows:
            if not r.get("user_email"):
                r["user_email"] = email_map.get(r.get("user_id"), "")
        return rows

    def list_predictions(self, user_id, limit=100):
        rows = list(
            self.predictions.find({"user_id": int(user_id)}, {"_id": 0})
            .sort([("id", DESCENDING)])
            .limit(limit)
        )
        return self._attach_emails(rows)

    def list_all_predictions(self, limit=300):
        rows = list(
            self.predictions.find({}, {"_id": 0}).sort([("id", DESCENDING)]).limit(limit)
        )
        return self._attach_emails(rows)

    def get_prediction(self, pid, user_id=None):
        query = {"id": int(pid)}
        if user_id is not None:
            query["user_id"] = int(user_id)
        row = self.predictions.find_one(query, {"_id": 0})
        if row:
            self._attach_emails([row])
        return row

    def update_prediction(self, pid, fields, user_id=None):
        allowed = {"disease", "status", "treatment", "fertilizer", "notes", "verified_by"}
        updates = {k: v for k, v in fields.items() if k in allowed and v is not None}
        if not updates:
            return self.get_prediction(pid, user_id=user_id)
        updates["updated_at"] = _utc_now_str()
        query = {"id": int(pid)}
        if user_id is not None:
            query["user_id"] = int(user_id)
        self.predictions.update_one(query, {"$set": updates})
        return self.get_prediction(pid, user_id=user_id)

    def delete_prediction(self, pid, user_id=None):
        query = {"id": int(pid)}
        if user_id is not None:
            query["user_id"] = int(user_id)
        return self.predictions.find_one_and_delete(query, projection={"_id": 0, "image_path": 1})

    def get_user_stats_rows(self, user_id):
        return list(
            self.predictions.find(
                {"user_id": int(user_id)},
                {"_id": 0, "disease": 1, "confidence": 1, "status": 1, "ndvi_mean": 1},
            )
        )

    def get_all_stats_rows(self):
        rows = list(
            self.predictions.find(
                {},
                {
                    "_id": 0,
                    "id": 1,
                    "user_id": 1,
                    "user_email": 1,
                    "disease": 1,
                    "confidence": 1,
                    "status": 1,
                    "ndvi_mean": 1,
                    "created_at": 1,
                },
            )
        )
        return self._attach_emails(rows)


def create_store(sqlite_path):
    mongo_uri = os.environ.get("MONGODB_URI", "").strip()
    if mongo_uri:
        db_name = os.environ.get("MONGODB_DB", "crop_disease").strip() or "crop_disease"
        try:
            store = MongoStore(mongo_uri, db_name=db_name)
            print(f"[DB] Connected to MongoDB Atlas database '{store.db.name}'")
            return store
        except Exception as exc:
            print(f"[DB WARNING] Could not connect to MongoDB Atlas ({exc}). Falling back to SQLite.")
            fallback = SQLiteStore(sqlite_path)
            fallback.mongo_error = str(exc)
            return fallback
    return SQLiteStore(sqlite_path)
