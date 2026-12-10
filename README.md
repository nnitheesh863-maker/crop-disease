<div align="center">

![AgroVision AI Animated Hero Banner](docs/hero-banner.svg)

<br/>

[![Frontend](https://img.shields.io/badge/Frontend-React_18_+_Vite-22c55e?style=for-the-badge&logo=react&logoColor=white)](frontend/)
[![Backend](https://img.shields.io/badge/Backend-Flask_+_OpenCV-10b981?style=for-the-badge&logo=flask&logoColor=white)](backend/)
[![Database](https://img.shields.io/badge/Database-MongoDB_Atlas-2dd4bf?style=for-the-badge&logo=mongodb&logoColor=white)](backend/db.py)
[![Vercel](https://img.shields.io/badge/Deploy_UI-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](frontend/vercel.json)
[![Render](https://img.shields.io/badge/Deploy_API-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](render.yaml)

</div>

---

## Why We Built This

Farming shouldn't require expensive multispectral hardware just to catch a leaf infection early. **AgroVision AI** turns everyday leaf photos and aerial field shots into instant pathology diagnostics, false-color **NDVI vegetation vigor maps**, and exportable agronomic PDF/CSV reports — wrapped in a lush, phone-friendly **3D Crop Studio** that runs cleanly across **Vercel** (frontend), **Render** (backend), and **MongoDB Atlas** (cloud database).

Whether you're an agronomist checking a single tomato leaf on your phone in the field, or an administrator auditing scan trends across dozens of growers, the app adapts automatically to your role.

---

## Spectral Health & Pathology Pipeline

![Live NDVI Spectral Health Scale](docs/ndvi-spectrum.svg)

Every uploaded crop image passes through a two-stage diagnostic pipeline:
1. **Disease Classification (`backend/predict.py`):**
   - Automatically loads `backend/model/crop_model.h5` (MobileNetV2 CNN) when TensorFlow weights are present, or runs our lightweight **OpenCV + NumPy Spectral Classifier** (`backend/model/spectral_weights.npz`) designed specifically to stay fast and memory-safe on Render's Free Tier.
   - Outputs calibrated probabilities across **6 classes**: *Healthy, Leaf Blight, Rust, Powdery Mildew, Bacterial Spot, and Mosaic Virus*.
2. **NDVI & Lesion Mapping (`backend/ndvi.py`):**
   - Approximates NIR reflectance from RGB chlorophyll channels to compute `mean`, `min`, `max`, a 20-bin histogram, canopy vigor zones, a **TURBO false-color NDVI heatmap**, and an **AI lesion stress contour overlay**.

---

## What's Inside

### Interactive 3D & Animated UI (`frontend/`)
- **3D Crop Model Loading Experience:** A 60fps HTML5 Canvas 3D perspective crop plant with shaded spiraling leaves, sunlit midribs, golden apical crown, and a sweeping laser scan ring.
- **Interactive 3D Crop Bio-Twin:** Mouse-reactive 3D specimen card with live **Lush Bio-3D** and **NDVI Thermal** color shader modes.
- **Laser Diagnostic Scanner:** Drag-and-drop image uploader with 1-click synthetic sample generators (*Healthy, Rust, Leaf Blight, Powdery Mildew*) and a live laser scan overlay while analyzing.
- **Before/After Spectral Lens:** Interactive split-slider to scrub smoothly between **Original RGB**, **NDVI Heatmap**, and **AI Lesion Stress Contours**.
- **Phone-Ratio First:** Native-style mobile bottom navigation bar, 2×2 compact mobile KPI grid, and zero horizontal overflow on 320px–430px phone viewports.

### Strict Role-Based Dashboards (`App.jsx`)
| Role | Landing Workspace | Capabilities |
| :--- | :--- | :--- |
| **Standard User** (`role: "user"`) | **Diagnostic Studio** (`DashboardView`) | Upload & scan crops, inspect NDVI heatmaps, save field observation notes, browse Pathology Atlas, download PDF reports, and edit personal profile. Zero admin controls shown. |
| **Administrator** (`role: "admin"`) | **Admin Command Center** (`AdminDashboardView`) | Platform-wide **20× Reports & KPIs** (Donut chart, Daily Velocity chart, User Scan Activity leaderboard), **User Management (full CRUD)**, **Global Scan Audit & Verification**, inline **Scan Inspection Modal**, and 1-click **CSV / PDF exports**. |

> **Admin Registration Key:** To create an Administrator account on the **Create Account** screen, select **Admin (Private Key)** and enter your configured `ADMIN_SECRET_KEY` (default: `crop2026`).

---

## Cloud Architecture

![Vercel, Render, and MongoDB Atlas Architecture](docs/architecture-pulse.svg)

```mermaid
flowchart LR
    U[Browser / Mobile Phone] -->|HTTPS + Bearer Token| V[Vercel React + Vite SPA]
    V -->|REST API Calls| R[Render Flask + Gunicorn API]
    R -->|OpenCV + NumPy| ML[Spectral Classifier & NDVI Engine]
    R -->|ReportLab| PDF[PDF & CSV Reports]
    R -->|PyMongo + TLS| M[(MongoDB Atlas / SQLite Fallback)]
```

---

## Folder Structure

```text
crop-disease/
├── frontend/                     # Deployed on Vercel
│   ├── src/
│   │   ├── components/
│   │   │   ├── Loading3DCropScreen.jsx   # 3D botanical crop boot animation
│   │   │   ├── Crop3DShowcase.jsx        # Interactive shaded 3D crop model
│   │   │   ├── ParticleTerrainCanvas.jsx # 60fps contour waves & spores
│   │   │   ├── ScannerDropzone.jsx       # Laser scanner & quick leaf samples
│   │   │   ├── SpectralCompareSlider.jsx # RGB vs NDVI vs Lesion slider
│   │   │   ├── ConfidenceGauge.jsx       # Animated radial SVG gauge
│   │   │   ├── NdviCharts.jsx            # Histogram, vigor meter & matrix
│   │   │   ├── AuthView.jsx              # Role-based Sign In / Register
│   │   │   ├── DashboardView.jsx         # Normal User workspace
│   │   │   ├── AdminDashboardView.jsx    # Dedicated Admin Command Center
│   │   │   ├── AdminConsole.jsx          # User CRUD, Global Scans & Reports
│   │   │   └── ProfileView.jsx           # User / Admin profile settings
│   │   └── services/api.js               # Auth token & Render API client
│   ├── vercel.json
│   └── vite.config.js
│
├── backend/                      # Deployed on Render
│   ├── app.py                    # Flask REST API, RBAC, PDF & CSV exports
│   ├── db.py                     # MongoDB Atlas store + SQLite fallback
│   ├── predict.py                # Spectral CV classifier & CNN loader
│   ├── ndvi.py                   # NDVI stats, heatmaps & lesion overlays
│   ├── build_spectral_model.py   # Generates model/spectral_weights.npz
│   ├── train_model.py            # Optional MobileNetV2 PlantVillage trainer
│   ├── model/spectral_weights.npz
│   ├── requirements.txt          # Lightweight production dependencies
│   ├── requirements-ml.txt       # Optional TensorFlow training dependencies
│   ├── Dockerfile
│   └── Procfile
│
├── docs/                         # Animated SVG assets for README
├── render.yaml                   # One-click Render Blueprint
├── docker-compose.yml            # Full-stack local Docker setup
└── ARCHITECTURE.md
```

---

## Quick Start (Local Development)

### 1. Start the Backend (`http://127.0.0.1:5000`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```
Verify at `http://127.0.0.1:5000/api/health` — it automatically connects to MongoDB Atlas if `MONGODB_URI` is set in `backend/.env`, or falls back gracefully to SQLite.

### 2. Start the Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in desktop or mobile DevTools view.

<details>
<summary><strong>Option B: Run with Docker Compose</strong></summary>

```powershell
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`

</details>

---

## Deploying to Render & Vercel

### Backend on Render (`backend/`)
1. Connect your GitHub repo in **Render** as a **Blueprint** (uses [`render.yaml`](render.yaml)) or **Web Service** (`Root Directory: backend`).
2. Set your environment variables in Render:
   - `SECRET_KEY` — random production secret
   - `ADMIN_SECRET_KEY` — private admin registration key (e.g. `crop2026`)
   - `MONGODB_URI` — `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/crop_disease?retryWrites=true&w=majority`
   - `MONGODB_DB` — `crop_disease`
   - `CORS_ORIGINS` — your Vercel domain (or `*` for Bearer-token clients)
3. Ensure **`0.0.0.0/0`** (or Render outbound IPs) is allowed under **MongoDB Atlas → Network Access**.

### Frontend on Vercel (`frontend/`)
1. Import the repo in **Vercel** and set **Root Directory** to `frontend`.
2. Add Environment Variable:
   - `VITE_API_URL` = `https://crop-disease-5e5a.onrender.com` *(your Render backend URL, no trailing slash)*.
3. Deploy — [`frontend/vercel.json`](frontend/vercel.json) handles SPA routing and asset caching automatically.

---

## API Reference

<details>
<summary><strong>Click to expand all REST endpoints</strong></summary>

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns service, MongoDB/SQLite, and model status |
| `GET` | `/api/diseases` | Public | Returns supported pathology classes & treatment metadata |
| `POST` | `/api/register` | Public | Register User or Admin (with `admin_key`) & issue Bearer token |
| `POST` | `/api/login` | Public | Authenticate & receive signed 7-day Bearer token |
| `GET / PATCH` | `/api/profile` | Auth | View or update full name, farm location, and password |
| `POST` | `/api/predict` | Auth | Upload image → run classification + NDVI heatmap → save to DB |
| `GET / PATCH / DELETE` | `/api/history` | Auth | List user's scans, update field notes, or delete scan |
| `GET` | `/api/report/<id>.pdf` | Owner / Admin | Download formatted PDF diagnostic report |
| `GET` | `/api/admin/overview` | Admin | Global KPIs, disease breakdown, daily activity & top scanners |
| `GET / POST / PATCH / DELETE` | `/api/admin/users` | Admin | Full User Management CRUD (roles, status, passwords, cascade delete) |
| `GET / PATCH / DELETE` | `/api/admin/predictions` | Admin | View all user scans, verify/annotate diagnosis, or delete |
| `GET` | `/api/admin/reports/export.csv` | Admin | Export complete diagnostic dataset as CSV |

</details>

---

<div align="center">
  <sub>Built with React, Flask, OpenCV & MongoDB Atlas • Designed for field agronomists on desktop & mobile</sub>
</div>
