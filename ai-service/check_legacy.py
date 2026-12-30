"""Measure forced legacy matches on non-crop test photos, without serving them."""
import csv
import json
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image
from train import tf

run = Path("runs") / sys.argv[1]
net = tf.keras.models.load_model("models/plant_disease_prediction_model.h5", compile=False)
labels = json.loads(Path("class_indices.json").read_text())
samples = [r for r in csv.DictReader((run / "manifest.csv").open(encoding="utf8"))
           if r["split"]=="test" and r["source"]=="ornamental-plants-23"]
report = []
for row in samples:
    with Image.open(row["path"]) as im:
        x = np.asarray(im.convert("RGB").resize((224,224)), dtype="float32")[None]/255
    start = time.perf_counter()
    y = net(x,training=False)[0].numpy()
    if not np.isclose(y.sum(),1,atol=.001):
        y=tf.nn.softmax(y).numpy()
    report.append(dict(group=row["species"],accepted=bool(y.max()>=.6),
                       label=labels[str(y.argmax())],ms=1000*(time.perf_counter()-start)))
stats=dict(n=len(report),accepted=sum(r["accepted"] for r in report),
           median_ms=float(np.median([r["ms"] for r in report])),
           jade=[r["label"] for r in report if r["group"]=="Jade" and r["accepted"]])
(run/"legacy.json").write_text(json.dumps(stats,indent=2))
print(stats)
