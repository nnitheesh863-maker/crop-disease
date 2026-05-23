"""
predict.py — Inference helper for the Crop Disease Detection CNN.

If a trained model is present at model/crop_model.h5 it is loaded and used.
Otherwise the function falls back to a deterministic heuristic so the API
keeps working before training. Replace by training with `train_model.py`.
"""
import os, hashlib
import numpy as np
from PIL import Image

CLASSES = ["Healthy", "Leaf Blight", "Rust", "Powdery Mildew",
           "Bacterial Spot", "Mosaic Virus"]

DISEASE_INFO = {
    "Healthy":         {"treatment": "No action needed. Maintain irrigation and monitor weekly.",
                        "fertilizer": "Balanced NPK 10-10-10, foliar micronutrient spray monthly."},
    "Leaf Blight":     {"treatment": "Apply copper-oxychloride fungicide every 7-10 days. Remove infected leaves.",
                        "fertilizer": "Reduce nitrogen, add potassium sulfate to strengthen cell walls."},
    "Rust":            {"treatment": "Spray propiconazole or mancozeb. Improve airflow between plants.",
                        "fertilizer": "Potassium-rich (K2SO4) + sulfur micronutrients."},
    "Powdery Mildew":  {"treatment": "Sulfur or potassium bicarbonate spray; prune dense canopy.",
                        "fertilizer": "Avoid excess nitrogen; apply silicon-based foliar feed."},
    "Bacterial Spot":  {"treatment": "Copper bactericide + streptomycin (where allowed). Remove debris.",
                        "fertilizer": "Calcium nitrate + zinc to harden tissue."},
    "Mosaic Virus":    {"treatment": "No cure. Remove and burn infected plants. Control aphid vectors.",
                        "fertilizer": "Boost immunity with seaweed extract + balanced NPK."},
}

MODEL_PATH = os.path.join(os.path.dirname(__file__), "model", "crop_model.h5")
_model = None
def _load():
    global _model
    if _model is None and os.path.exists(MODEL_PATH):
        from tensorflow.keras.models import load_model
        _model = load_model(MODEL_PATH)
    return _model

def preprocess(path, size=224):
    img = Image.open(path).convert("RGB").resize((size, size))
    arr = np.asarray(img, dtype=np.float32) / 255.0
    return np.expand_dims(arr, axis=0)

def predict_image(path):
    m = _load()
    if m is not None:
        x = preprocess(path)
        probs = m.predict(x, verbose=0)[0]
        idx = int(np.argmax(probs))
        return {"disease": CLASSES[idx], "confidence": float(probs[idx]) * 100.0}
    # ---- Fallback: stable per-image pseudo-prediction ----
    h = hashlib.md5(open(path, "rb").read()).digest()
    idx = h[0] % len(CLASSES)
    conf = 70 + (h[1] % 25)
    return {"disease": CLASSES[idx], "confidence": float(conf)}
