"""Load reviewed exports or the explicitly selected local pilot."""
import hashlib
import json
import logging
import numpy as np


def load(root, version):
    if version == "v1" or not version.isidentifier():
        return None
    path = root / "models" / "v2" / version
    pilot = version == "experimental"
    if pilot:
        path = root / "runs" / "gardenPilot"
    weights = path / ("candidate.keras" if pilot else "model.keras")
    try:
        config = json.loads((path / "metadata.json").read_text())
        if pilot:
            if config["version"] != "gardenPilot" or hashlib.sha256(weights.read_bytes()).hexdigest() != "2a31a68257ec125f30a584546abf294bb9e6f0d6d51f797581600b1b53ebdc9b":
                raise ValueError("Unexpected pilot export")
            # Provisional health thresholds pending independent evaluation.
            config.update(version=version, species_gate=[0.70, 0.35], health_gate=[0.90, 0.35])
        elif config["approved"] is not True or config["version"] != version:
            return None
        import tensorflow as tf
        net = tf.keras.models.load_model(weights, compile=False)
        for i, name in enumerate(("species", "health")):
            if len(config[name]) != net.output_shape[i][-1] or len(config[name+"_gate"]) != 2:
                raise ValueError("Invalid model mapping")
        return net, config
    except Exception as e:
        logging.warning("Local species model unavailable (%s)", type(e).__name__)
        return None


def best(scores, names, gate):
    low, margin = gate
    if not np.isfinite(scores).all():
        return None
    i, j = np.argsort(scores)[-2:]
    if scores[j] < low or scores[j] - scores[i] < margin:
        return None
    return names[j]


def assess(bundle, whole, leaf, legacy, crops):
    if not bundle:
        return {"status": "unavailable"}
    net, meta = bundle
    def identify(image):
        scores, _ = net(2*image-1, training=False)
        values = np.asarray(scores)[0]
        return best(values, meta["species"], meta["species_gate"]), values

    species, scores = identify(whole)
    ranked = [dict(common=meta["species"][i],
                   scientific=meta.get("scientific", {}).get(meta["species"][i], ""),
                   score=float(scores[i]))
              for i in np.argsort(scores)[::-1][:3]
              if meta["species"][i] not in ("unknown", "nonplant")
              and np.isfinite(scores[i]) and scores[i] > 0]
    candidates = json.dumps(ranked)
    if not species or species in ("unknown","nonplant"):
        return {"status": "unknown", "candidates": candidates if species is None and np.isfinite(scores).all() else "[]"}
    if leaf is not None:
        other, _ = identify(leaf)
        if other != species:
            return {"status": "conflict", "species": species, "version": meta["version"]}
    result = dict(status="partial", species=species, version=meta["version"], candidates=candidates,
                  scientific=meta.get("scientific", {}).get(species, ""))
    image = leaf if leaf is not None else whole
    allowed = meta["allow"].get(species, [])
    if allowed:
        _, scores = net(2*image-1, training=False)
        label = best(np.asarray(scores)[0], meta["health"], meta["health_gate"])
        if label and label in allowed and label.startswith(species+"|"):
            result.update(status="matched", condition=label.split("|",1)[1], healthVersion=meta["version"])
    elif species in crops:
        old = legacy(image)
        if old.get("species") == species:
            result.update(status="matched", condition=old["condition"], healthVersion="v1")
    return result
