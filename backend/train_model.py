"""
train_model.py — Train a CNN (MobileNetV2 transfer learning) on PlantVillage.

Dataset folder layout expected:
  dataset/
    train/<class>/*.jpg
    val/<class>/*.jpg

Run:  python train_model.py
Output: model/crop_model.h5  +  model/confusion_matrix.png
"""
import os, json
import numpy as np
import tensorflow as tf
from tensorflow.keras.applications import MobileNetV2
from tensorflow.keras.applications.mobilenet_v2 import preprocess_input
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from tensorflow.keras import layers, models, optimizers, callbacks
from sklearn.metrics import confusion_matrix, classification_report
import matplotlib.pyplot as plt
import seaborn as sns

DATA_DIR = "dataset"
IMG = 224
BATCH = 32
EPOCHS = 15
NUM_CLASSES = 6  # adjust if you use the full PlantVillage class set

def build_model():
    base = MobileNetV2(input_shape=(IMG,IMG,3), include_top=False, weights="imagenet")
    base.trainable = False
    x = layers.GlobalAveragePooling2D()(base.output)
    x = layers.Dropout(0.3)(x)
    x = layers.Dense(128, activation="relu")(x)
    out = layers.Dense(NUM_CLASSES, activation="softmax")(x)
    model = models.Model(base.input, out)
    model.compile(optimizer=optimizers.Adam(1e-4),
                  loss="categorical_crossentropy", metrics=["accuracy"])
    return model

def main():
    train_aug = ImageDataGenerator(preprocessing_function=preprocess_input,
        rotation_range=25, zoom_range=0.2, horizontal_flip=True,
        width_shift_range=0.1, height_shift_range=0.1)
    val_aug = ImageDataGenerator(preprocessing_function=preprocess_input)

    tr = train_aug.flow_from_directory(f"{DATA_DIR}/train",
        target_size=(IMG,IMG), batch_size=BATCH, class_mode="categorical")
    va = val_aug.flow_from_directory(f"{DATA_DIR}/val",
        target_size=(IMG,IMG), batch_size=BATCH, class_mode="categorical", shuffle=False)

    model = build_model()
    cb = [
        callbacks.ModelCheckpoint("model/crop_model.h5", save_best_only=True, monitor="val_accuracy"),
        callbacks.EarlyStopping(patience=3, restore_best_weights=True),
    ]
    os.makedirs("model", exist_ok=True)
    model.fit(tr, validation_data=va, epochs=EPOCHS, callbacks=cb)

    # Fine-tune top of the base model
    base = model.layers[1]; base.trainable = True
    for l in base.layers[:-30]: l.trainable = False
    model.compile(optimizer=optimizers.Adam(1e-5),
                  loss="categorical_crossentropy", metrics=["accuracy"])
    model.fit(tr, validation_data=va, epochs=5, callbacks=cb)

    # Confusion matrix
    va.reset()
    preds = model.predict(va, verbose=1).argmax(axis=1)
    y_true = va.classes
    cm = confusion_matrix(y_true, preds)
    plt.figure(figsize=(8,6))
    sns.heatmap(cm, annot=True, fmt="d", xticklabels=list(va.class_indices),
                yticklabels=list(va.class_indices), cmap="viridis")
    plt.tight_layout(); plt.savefig("model/confusion_matrix.png"); plt.close()
    print(classification_report(y_true, preds, target_names=list(va.class_indices)))
    with open("model/classes.json","w") as f:
        json.dump(list(va.class_indices), f)

if __name__ == "__main__":
    main()
