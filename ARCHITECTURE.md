# Architecture

## CNN (MobileNetV2 transfer learning)

```
Input (224x224x3)
   |
MobileNetV2 base (ImageNet weights, frozen → last 30 layers fine-tuned)
   |
GlobalAveragePooling2D
   |
Dropout(0.3)
   |
Dense(128, ReLU)
   |
Dense(NUM_CLASSES, Softmax)
   |
Output → [Healthy, Leaf Blight, Rust, Powdery Mildew, Bacterial Spot, Mosaic Virus]
```

## SQLite Schema

```
users(id PK, email UNIQUE, password_hash, created_at)
predictions(id PK, user_id FK→users, image_path, disease, confidence,
            status, ndvi_mean, treatment, fertilizer, created_at)
```

## Request flow

```
Browser ──POST /api/predict (image)──▶ Flask
                                         │
                                         ├─ save to static/uploads/<uid>/
                                         ├─ predict.py → CNN → (disease, confidence)
                                         ├─ ndvi.py    → NDVI stats
                                         ├─ INSERT into SQLite
                                         └─ JSON {disease, confidence, ndvi, treatment, …}
Browser ◀─────── render result card + Chart.js NDVI histogram ─────────┘
```
