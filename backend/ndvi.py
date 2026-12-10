"""
ndvi.py — NDVI, vegetation health zoning, lesion overlay & spectral heatmap generation.

True NDVI = (NIR - RED) / (NIR + RED). When only an RGB image is provided
(no NIR band), we approximate the NIR channel using vegetation-tuned spectral
combinations (excess green + blue compensation) as a visual health proxy.
"""
import base64
import cv2
import numpy as np


def _encode_png_data_url(bgr_img):
    ok, buf = cv2.imencode(".png", bgr_img, [cv2.IMWRITE_PNG_COMPRESSION, 6])
    if not ok:
        return None
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def compute_ndvi_stats(path):
    bgr = cv2.imread(path, cv2.IMREAD_COLOR)
    if bgr is None:
        return {
            "mean": 0.0,
            "min": 0.0,
            "max": 0.0,
            "std": 0.0,
            "cloud_pct": 0.0,
            "histogram": [0] * 20,
            "zones": {
                "healthy_dense": 0.0,
                "moderate": 0.0,
                "stressed": 0.0,
                "barren_cloud": 0.0,
            },
            "heatmap_data_url": None,
            "lesion_overlay_data_url": None,
        }

    # Resize preserving aspect ratio up to 384px for fast spectral processing
    h, w = bgr.shape[:2]
    scale = min(384.0 / max(h, w), 1.0)
    if scale < 1.0:
        bgr_proc = cv2.resize(bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    else:
        bgr_proc = bgr.copy()

    b, g, r = cv2.split(bgr_proc.astype(np.float32))
    # Approximate NIR using chlorophyll-weighted green channel
    nir = g * 1.45 + b * 0.25
    ndvi = (nir - r) / (nir + r + 1e-6)
    ndvi = np.clip(ndvi, -1.0, 1.0)

    hist, _ = np.histogram(ndvi, bins=20, range=(-1.0, 1.0))

    total = float(ndvi.size) or 1.0
    healthy_dense = float(np.sum(ndvi >= 0.35) / total * 100.0)
    moderate = float(np.sum((ndvi >= 0.12) & (ndvi < 0.35)) / total * 100.0)
    stressed = float(np.sum((ndvi >= -0.08) & (ndvi < 0.12)) / total * 100.0)
    barren_cloud = float(np.sum(ndvi < -0.08) / total * 100.0)

    hsv = cv2.cvtColor(bgr_proc, cv2.COLOR_BGR2HSV)
    v_norm = hsv[:, :, 2] / 255.0
    cloud_pct = float(np.sum(v_norm > 0.85) / total * 100.0)

    # Generate false-color NDVI spectral heatmap
    ndvi_u8 = np.clip(((ndvi + 1.0) * 0.5) * 255.0, 0, 255).astype(np.uint8)
    heatmap_bgr = cv2.applyColorMap(ndvi_u8, cv2.COLORMAP_TURBO)
    heatmap_data_url = _encode_png_data_url(heatmap_bgr)

    # Generate lesion/stress highlight overlay blended onto original image
    stress_mask = (ndvi < 0.12).astype(np.float32)
    overlay = bgr_proc.astype(np.float32).copy()
    # Tint stressed/lesion regions vibrant coral-amber while preserving leaf texture
    tint = np.zeros_like(overlay)
    tint[:, :, 2] = 255.0  # Red
    tint[:, :, 1] = 85.0   # Green -> Orange/Red
    tint[:, :, 0] = 60.0
    alpha = stress_mask[:, :, None] * 0.52
    blended = np.clip(overlay * (1.0 - alpha) + tint * alpha, 0, 255).astype(np.uint8)
    # Draw crisp contour lines around significant lesion clusters
    contours, _ = cv2.findContours((stress_mask * 255).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    large_contours = [c for c in contours if cv2.contourArea(c) > 25]
    cv2.drawContours(blended, large_contours, -1, (0, 220, 255), 1)
    lesion_overlay_data_url = _encode_png_data_url(blended)

    return {
        "mean": round(float(ndvi.mean()), 4),
        "min": round(float(ndvi.min()), 4),
        "max": round(float(ndvi.max()), 4),
        "std": round(float(ndvi.std()), 4),
        "cloud_pct": round(cloud_pct, 2),
        "histogram": hist.tolist(),
        "zones": {
            "healthy_dense": round(healthy_dense, 1),
            "moderate": round(moderate, 1),
            "stressed": round(stressed, 1),
            "barren_cloud": round(barren_cloud, 1),
        },
        "heatmap_data_url": heatmap_data_url,
        "lesion_overlay_data_url": lesion_overlay_data_url,
    }


def cloud_mask(path, threshold=0.85):
    """Simulated cloud mask — flags very bright pixels in HSV V channel."""
    bgr = cv2.imread(path)
    if bgr is None:
        return None
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    v = hsv[:, :, 2] / 255.0
    return (v > threshold).astype(np.uint8) * 255
