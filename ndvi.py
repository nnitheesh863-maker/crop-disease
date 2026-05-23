"""
ndvi.py — NDVI + spectral feature extraction.

True NDVI = (NIR - RED) / (NIR + RED).  When only an RGB image is provided
(no NIR band) we approximate the relationship using vegetation-tuned
spectral combinations, which works well as a *visual* health proxy.
"""
import numpy as np, cv2

def compute_ndvi_stats(path):
    bgr = cv2.imread(path, cv2.IMREAD_COLOR)
    if bgr is None:
        return {"mean": 0.0, "min": 0.0, "max": 0.0, "histogram": []}
    bgr = cv2.resize(bgr, (256, 256))
    b, g, r = cv2.split(bgr.astype(np.float32))
    # Approximate NIR by emphasizing green channel (chlorophyll proxy).
    nir = (g * 1.4 + b * 0.3)
    ndvi = (nir - r) / (nir + r + 1e-6)
    ndvi = np.clip(ndvi, -1.0, 1.0)
    hist, _ = np.histogram(ndvi, bins=20, range=(-1, 1))
    return {
        "mean": float(ndvi.mean()),
        "min":  float(ndvi.min()),
        "max":  float(ndvi.max()),
        "histogram": hist.tolist(),
    }

def cloud_mask(path, threshold=0.85):
    """Simulated cloud mask — flags very bright pixels in HSV V channel."""
    bgr = cv2.imread(path)
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    v = hsv[:,:,2] / 255.0
    return (v > threshold).astype(np.uint8) * 255
