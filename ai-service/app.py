"""Private PlantTribe adapter for the Image-Analyser-App classifier."""
import hmac
import io
import json
import os
from pathlib import Path

import numpy as np
from fastapi import FastAPI, Header, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError

app = FastAPI()
root = Path(__file__).parent
from local_settings import load_settings
load_settings()
labels = json.loads((root / "class_indices.json").read_text())
import local_v2
bundle = local_v2.load(root, os.getenv("LOCAL_MODEL_VERSION", "v1"))
weights = root / "models" / "plant_disease_prediction_model.h5"
if not weights.is_file():
    weights = root / "models" / "plant_disease_prediction_model (1).h5"
model = None
if weights.is_file():
    import tensorflow as tf
    model = tf.keras.models.load_model(weights, compile=False)
    if model.input_shape[1:] != (224, 224, 3):
        raise ValueError("Expected a 224 x 224 RGB image model")
    if model.output_shape[-1] != len(labels):
        raise ValueError("Model output does not match class indices")


@app.get("/health")
def health():
    return {"available": model is not None, "classes": len(labels),
            "speciesReady": bundle is not None,
            "experimental": bool(bundle and bundle[1]["version"] == "experimental"),
            "healthReady": bool(bundle and any(bundle[1]["allow"].values()))}


def preprocess(raw):
    if len(raw) > 5 * 1024**2:
        raise HTTPException(413, "Maximum size is 5 MB")
    try:
        with Image.open(io.BytesIO(raw), formats=["PNG", "JPEG"]) as image:
            if image.width * image.height > 20_000_000 or min(image.size) < 64:
                raise HTTPException(422, "Use a clearer image of a single leaf")
            rgb = image.convert("RGB").resize((224, 224))
            return np.expand_dims(np.asarray(rgb, dtype="float32") / 255.0, 0)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(422, "Invalid leaf photo")


@app.post("/predict")
def predict(file: UploadFile, authorization: str = Header("")):
    token = os.getenv("AI_TOKEN")
    if not token or not hmac.compare_digest(authorization, "Bearer " + token):
        raise HTTPException(401, "Invalid service token")
    batch = preprocess(file.file.read(5 * 1024**2 + 1))
    if model is None:
        raise HTTPException(503, "Classifier not installed")
    return legacy(batch)


def legacy(batch):
    if model is None:
        return {}
    probs = model.predict(batch, verbose=0)[0]
    if not np.isclose(probs.sum(), 1, atol=1e-3):
        probs = tf.nn.softmax(probs).numpy()
    index = int(np.argmax(probs))
    score = float(probs[index])
    if not np.isfinite(score) or score < 0.60:
        return {"details": "Uncertain prediction. Try a well-lit close-up on a plain background."}
    species, condition = labels[str(index)].replace("___", "|").replace("_", " ").split("|")
    return {"species": species, "condition": condition, "confidence": score,
            "details": f"Model prediction · {species} · {condition} · score {score:.1%}. "
                       "Confirm the species and symptoms before acting. "
                       "Reference care: inspect nearby leaves and monitor new growth."}


@app.post("/analyse")
def analyse(file: UploadFile, leaf: UploadFile | None = None, authorization: str = Header("")):
    token = os.getenv("AI_TOKEN")
    if not token or not hmac.compare_digest(authorization, "Bearer " + token):
        raise HTTPException(401, "Invalid service token")
    whole = preprocess(file.file.read(5 * 1024**2 + 1))
    detail = preprocess(leaf.file.read(5 * 1024**2 + 1)) if leaf else None
    crops = {label.split("___")[0].replace("_", " ") for label in labels.values()}
    return local_v2.assess(bundle, whole, detail, legacy, crops)

