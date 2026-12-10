# Architecture — AgroVision AI (Vercel + Render Split)

## Repository Layout

```text
crop-disease/
├── frontend/              # React + Vite + Framer Motion (Deployed on Vercel)
│   ├── src/
│   │   ├── components/    # Canvas Terrain, Orbital SVG, Laser Scanner, NDVI Charts, Compare Slider
│   │   ├── services/      # API client (Bearer token auth + VITE_API_URL)
│   │   └── App.jsx
│   └── vercel.json
├── backend/               # Flask + Gunicorn + OpenCV + ReportLab (Deployed on Render)
│   ├── app.py             # REST API + signed Bearer token auth + SQLite + PDF generator
│   ├── predict.py         # MobileNetV2 CNN (optional) + OpenCV spectral CV fallback
│   ├── ndvi.py            # NDVI stats, vegetation zoning, false-color heatmap & lesion contours
│   ├── train_model.py     # MobileNetV2 transfer learning script
│   └── requirements.txt
└── render.yaml            # Render Blueprint configuration
```

## Cross-Origin Auth & Request Flow

```text
Vercel SPA (frontend) ──Authorization: Bearer <token>──▶ Render Flask API (backend)
                                                            ├─ Validate signed token (itsdangerous)
                                                            ├─ Save image to UPLOAD_DIR/<uid>/
                                                            ├─ predict.py → CNN or Spectral CV → probabilities
                                                            ├─ ndvi.py    → NDVI stats + Heatmap + Lesion overlay
                                                            ├─ INSERT into SQLite (DATABASE_PATH)
                                                            └─ JSON {disease, confidence, probabilities, ndvi, ...}
```
