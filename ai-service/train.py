"""Versioned CPU experiments. Never promote weights during training."""
import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import shutil
import time

os.environ["CUDA_VISIBLE_DEVICES"] = "-1"
import numpy as np
from PIL import Image
import tensorflow as tf

SEED = 427
tf.keras.utils.set_random_seed(SEED)
tf.config.experimental.enable_op_determinism()
tf.config.threading.set_intra_op_parallelism_threads(4)


def features(rows, encoder):
    output = []
    for i in range(0, len(rows), 16):
        batch = []
        for row in rows[i:i+16]:
            path = Path(row["path"])
            if hashlib.sha256(path.read_bytes()).hexdigest() != row["sha256"]:
                raise ValueError("Image digest mismatch " + str(path))
            with Image.open(path) as im:
                batch.append(np.asarray(im.convert("RGB").resize((224, 224)), dtype="float32"))
        output.extend(encoder(np.array(batch) / 127.5 - 1, training=False).numpy())
    return np.asarray(output)


def train(rows, folder, epochs):
    encoder = tf.keras.applications.MobileNetV2(input_shape=(224,224,3), alpha=.35,
        include_top=False, pooling="avg", weights="data/raw/mobilenet.h5")
    encoder.trainable = False
    x = features(rows, encoder)
    inputs = tf.keras.Input((224,224,3))
    embedding = encoder(inputs, training=False)
    outputs = []
    meta = dict(seed=SEED, tensorflow=tf.__version__, keras=tf.keras.__version__,
                preprocessing="RGB 224 PIL bicubic, x/127.5-1",
                samples=len(rows), approved=False, version=folder.name)
    for task in ("species","health"):
        names = [r["species"] if task=="species" else
                 r["species"]+"|"+r["condition"] if r["condition"] else None for r in rows]
        labels = sorted(set(names)-{None})
        if len(labels)<2:
            raise ValueError("Need two or more classes per head")
        idx = [i for i,n in enumerate(names) if n is not None]
        y = np.asarray([labels.index(names[i]) for i in idx])
        head = tf.keras.Sequential([tf.keras.layers.Input((x.shape[1],)),
             tf.keras.layers.Dropout(.2),tf.keras.layers.Dense(len(labels),activation="softmax")],name=task)
        head.compile(optimizer=tf.keras.optimizers.Adam(.002),loss="sparse_categorical_crossentropy")
        rng = np.random.default_rng(SEED)
        for _ in range(epochs):
            for indexes in np.array_split(rng.permutation(len(idx)),max(1,len(idx)//32)):
                head.train_on_batch(x[np.array(idx)[indexes]],y[indexes])
        outputs.append(head(embedding))
        meta[task]=labels
    meta["scientific"] = {}
    for name in meta["species"]:
        names={r["scientific"] for r in rows if r["species"]==name and r["scientific"]!="unknown"}
        if len(names)==1 and " " in next(iter(names)):
            meta["scientific"][name]=next(iter(names))
    meta.update(epochs=epochs,allow={s:[label for label in meta["health"] if label.startswith(s+"|")]
                                     for s in meta["species"]})
    tf.keras.Model(inputs,outputs).save(folder/"candidate.keras")
    (folder/"metadata.json").write_text(json.dumps(meta,indent=2))
    print("Candidate only",len(rows),"training images",meta["species"],meta["health"])


def evaluate(rows, folder):
    meta=json.loads((folder/"metadata.json").read_text())
    net=tf.keras.models.load_model(folder/"candidate.keras",compile=False)
    report={}
    for task in ("species","health"):
        inputs=[r for r in rows if task=="species" or r["condition"]]
        records=[]
        for r in inputs:
            with Image.open(r["path"]) as im:
                x=np.asarray(im.convert("RGB").resize((224,224)),dtype="float32")[None]/127.5-1
            start=time.perf_counter()
            s,h=[out.numpy()[0] for out in net(x,training=False)]
            records.append((r,s,h,(time.perf_counter()-start)*1000))
        if not records:
            raise ValueError("No independent examples")
        def predict(row, threshold, margin):
            r,s,h,_=row
            scores=s if task=="species" else h
            i,j=np.argsort(scores)[-2:]
            label=meta[task][j]
            if scores[j]<threshold or scores[j]-scores[i]<margin or label.split("|")[0] in ("unknown","nonplant"):
                return ""
            if task=="health" and label.split("|")[0]!=species[r["sha256"]]:
                return ""
            return label
        def truth(r):
            return r["species"] if task=="species" else r["species"]+"|"+r["condition"]
        val=[v for v in records if v[0]["split"]=="validation"]
        test=[v for v in records if v[0]["split"]=="test"]
        for partition in (val,test):
            if not partition or not set(meta[task])-{"nonplant","unknown"} <= {truth(v[0]) for v in partition}:
                raise ValueError("Missing evaluation classes for "+task)
            if task=="species" and not {"nonplant","unknown"} <= {truth(v[0]) for v in partition}:
                raise ValueError("Need unknown and nonplant controls")
        choices=[]
        for t in (.6,.7,.8,.9,.95,.99):
            for m in (.1,.2,.35):
                accepted=[v for v in val if predict(v,t,m)]
                if accepted and all(predict(v,t,m)==truth(v[0]) for v in accepted):
                    choices.append((len(accepted),t,m))
        if not choices:
            raise ValueError("No validation setting avoided false acceptances")
        _,t,m=max(choices)
        meta[task+"_gate"]=[t,m]
        pairs=[(truth(v[0]),predict(v,t,m)) for v in test]
        metrics={}
        for label in meta[task]:
            tp=pairs.count((label,label))
            p=tp/max(1,sum(b==label for a,b in pairs))
            recall=tp/max(1,sum(a==label for a,b in pairs))
            metrics[label]=dict(precision=p,recall=recall,f1=2*p*recall/max(1e-9,p+recall))
        report[task]=dict(validation=len(val),test=len(test),classes=metrics,
            macro_f1=float(np.mean([v["f1"] for v in metrics.values()])),
            abstention=sum(not b for a,b in pairs)/len(test),
            inference_ms=float(np.median([v[-1] for v in test])))
        if task=="species":
            unknown=[b for a,b in pairs if a not in meta[task] or a in ("nonplant","unknown")]
            report["unknown_false_acceptance"]=sum(bool(b) for b in unknown)/len(unknown)
            species={v[0]["sha256"]:predict(v,t,m) for v in records}
        else:
            local=pairs
            report["end_to_end_accuracy"]=sum(a==b for a,b in local)/len(test)
            report["wrong_species_disease_rate"]=sum(bool(b) and a.split("|")[0]!=b.split("|")[0] for a,b in local)/len(test)
            report["estimated_credits_per_100_all_consent"]=200*sum(not b for a,b in local)/len(test)
    (folder/"metrics.json").write_text(json.dumps(report,indent=2))
    (folder/"metadata.json").write_text(json.dumps(meta,indent=2))


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("action",choices=["train","evaluate","export"])
    parser.add_argument("run")
    parser.add_argument("--manifest",default="manifest.csv")
    parser.add_argument("--epochs",type=int,default=12)
    parser.add_argument("--reviewed",action="store_true")
    args=parser.parse_args()
    if not args.run.isidentifier() or args.run=="v1":
        parser.error("Use a new named run")
    folder=Path("runs")/args.run
    if args.action=="train":
        folder.mkdir(parents=True,exist_ok=False)
        shutil.copyfile(args.manifest,folder/"manifest.csv")
    rows=list(csv.DictReader((folder/"manifest.csv").open(encoding="utf8")))
    groups={}
    for r in rows:
        if r["split"]=="excluded":
            continue
        if not r["group"] or (r["original"]!="yes" and r["split"]!="train"):
            raise ValueError("Invalid split")
        keys = [r["group"],r["sha256"]]
        if r["plant_id"] not in ("","unknown"):
            keys.append(r["plant_id"])
        for key in keys:
            if groups.setdefault(key,r["split"])!=r["split"]:
                raise ValueError("Split leakage")
    if args.action=="train":
        train([r for r in rows if r["split"]=="train"],folder,args.epochs)
    elif args.action=="evaluate":
        evaluate([r for r in rows if r["split"] in ("validation","test")],folder)
    else:
        if not args.reviewed or not (folder/"metrics.json").is_file():
            parser.error("Evaluate and review held-out results before exporting")
        meta=json.loads((folder/"metadata.json").read_text())
        target=Path("models/v2")/args.run
        target.mkdir(parents=True,exist_ok=False)
        shutil.copyfile(folder/"candidate.keras",target/"model.keras")
        meta["approved"]=True
        (target/"metadata.json").write_text(json.dumps(meta,indent=2))
