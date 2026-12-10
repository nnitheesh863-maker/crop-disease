"""
build_spectral_model.py — Generates calibrated spectral & texture prototype weights
for the 6 crop disease classes and saves them to model/spectral_weights.npz.
Works with NumPy only (no TensorFlow required) for lightweight Render deployment.
"""
import os
import numpy as np

CLASSES = [
    "Healthy",
    "Leaf Blight",
    "Rust",
    "Powdery Mildew",
    "Bacterial Spot",
    "Mosaic Virus",
]

# 8 normalized agronomic image features:
# [healthy_green, yellow_chlorosis, rust_orange, necrotic_dark,
#  powdery_white, laplacian_texture, ndvi_mean_norm, edge_density]
PROTOTYPES = np.array(
    [
        [0.72, 0.04, 0.01, 0.04, 0.03, 0.18, 0.78, 0.14],  # Healthy
        [0.24, 0.22, 0.08, 0.34, 0.04, 0.48, 0.36, 0.42],  # Leaf Blight
        [0.28, 0.16, 0.38, 0.10, 0.03, 0.44, 0.38, 0.36],  # Rust
        [0.32, 0.08, 0.02, 0.05, 0.44, 0.32, 0.44, 0.25],  # Powdery Mildew
        [0.26, 0.18, 0.05, 0.38, 0.05, 0.56, 0.34, 0.48],  # Bacterial Spot
        [0.34, 0.36, 0.04, 0.08, 0.06, 0.52, 0.45, 0.34],  # Mosaic Virus
    ],
    dtype=np.float32,
)

FEATURE_WEIGHTS = np.array([2.4, 2.0, 2.8, 2.2, 2.7, 1.3, 1.8, 1.2], dtype=np.float32)


def main():
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "model")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "spectral_weights.npz")
    np.savez(
        out_path,
        classes=np.array(CLASSES),
        prototypes=PROTOTYPES,
        feature_weights=FEATURE_WEIGHTS,
    )
    print(f"Saved spectral classifier weights to {out_path}")


if __name__ == "__main__":
    main()
