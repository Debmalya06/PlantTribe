"""Exploratory identity-only evaluation. No activation or production calibration."""
import csv
import json
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image
from train import tf

run=Path("runs")/sys.argv[1]
meta=json.loads((run/"metadata.json").read_text())
model=tf.keras.models.load_model(run/"candidate.keras",compile=False)
samples=list(csv.DictReader((run/"manifest.csv").open(encoding="utf8")))
classes=meta["species"]
valid=[]
test=[]
for row in samples:
    if row["split"] not in ("validation","test"):
        continue
    with Image.open(row["path"]) as im:
        data=np.asarray(im.convert("RGB").resize((224,224)),dtype="float32")[None]/127.5-1
    start=time.perf_counter()
    label,health=[v.numpy()[0] for v in model(data,training=False)]
    ms=(time.perf_counter()-start)*1000
    j,i=label.argsort()[-2:]
    (valid if row["split"]=="validation" else test).append(
        (row["species"],classes[i],float(label[i]),float(label[i]-label[j]),ms))

def predict(r, t, margin):
    return r[1] if r[2]>=t and r[3]>=margin else ""

choices=[]
for t in (.6,.7,.8,.9,.95,.99):
    for margin in (.1,.2,.35):
        hits=[r for r in valid if predict(r,t,margin)]
        if hits and sum(r[0]==r[1] for r in hits)/len(hits)>=.95:
            choices.append((len(hits),t,margin))
_,threshold,gap=max(choices,default=(0,1.,1.))
pred=[(r[0],predict(r,threshold,gap)) for r in test]
results=dict(validation=len(valid),test=len(test),gate=[threshold,gap],
    median_ms=float(np.median([r[-1] for r in test])),
    raw_top1=sum(r[0]==r[1] for r in test)/len(test),
    abstained=sum(not b for a,b in pred),
    correct=sum(a==b for a,b in pred),per_class={})
for label in classes:
    tp=pred.count((label,label))
    n=sum(a==label for a,b in pred)
    p=sum(b==label for a,b in pred)
    results["per_class"][label]=dict(n=n,correct=tp,predicted=p,precision=tp/p if p else None,recall=tp/n if n else None)
(run/"identity.json").write_text(json.dumps(results,indent=2))
print({k:v for k,v in results.items() if k!="per_class"})
print(results["per_class"].get("Jade"))
