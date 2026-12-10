# AgroVision AI — Crop Disease & Spectral NDVI Studio

Full-stack crop pathology diagnostics and vegetation vigor analysis platform with a split **React + Vite** frontend (Vercel) and **Flask + OpenCV** REST backend (Render).

## Project Structure

- **`frontend/`** — React 18 + Vite + Framer Motion + HTML5 Canvas & SVG graphics (Vercel-ready)
- **`backend/`** — Flask REST API, OpenCV NDVI spectral engine, MobileNetV2-ready inference, SQLite storage, and ReportLab PDF export (Render-ready)
- **`render.yaml`** — One-click Render Blueprint for `backend/`
- **`docker-compose.yml`** — Local full-stack container orchestration

---

## Deploying to Render (Backend)

1. Push this repository to GitHub.
2. In **Render**, choose **New + -> Blueprint** (uses `render.yaml`) OR **New + -> Web Service** with:
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn -w 2 -b 0.0.0.0:$PORT app:app`
   - **Health Check Path:** `/api/health`
3. Environment variables on Render:
   - `SECRET_KEY` — random secret string
   - `FLASK_ENV` — `production`
   - `MONGODB_URI` — your MongoDB Atlas connection string (`mongodb+srv://...`)
   - `MONGODB_DB` — `crop_disease`
   - `CORS_ORIGINS` — your Vercel domain (e.g. `https://your-app.vercel.app`) or `*`
4. Copy your deployed Render URL (e.g. `https://crop-disease-api.onrender.com`).

> **Note on ML dependencies:** `backend/requirements.txt` uses lightweight OpenCV spectral CV inference so builds fit comfortably on Render's Free Tier. If you train a custom `backend/model/crop_model.h5` with `backend/train_model.py`, install `backend/requirements-ml.txt` as well.

---

## Deploying to Vercel (Frontend)

1. In **Vercel**, import the same GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Vercel automatically detects `frontend/vercel.json` (`vite`, build `npm run build`, output `dist`).
4. Add Environment Variable in Vercel Project Settings:
   - `VITE_API_URL` = `https://your-render-backend.onrender.com` (no trailing slash)
5. Deploy!

---

## Local Development

### 1. Backend
```bash
cd backend
pip install -r requirements.txt
python app.py
# Runs on http://localhost:5000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173 (proxies /api and /static to :5000)
```
