"""Join local original indoor leaves with licensed ornamental images.
Split whole photographer groups. Use no augmented variants in evaluation.
"""
import csv
import hashlib
from pathlib import Path
from PIL import Image, ImageOps
from ornamental import items, folder

common = dict(zip(
    sorted({r['label'] for r in items}),
    ['Aglaonema','Aloe vera','Anthurium','Parlor palm','Spider plant','Chrysanthemum',
     'Jade','Cyclamen','Dieffenbachia','Snake plant','Pothos','Poinsettia',
     'Daylily','Monstera','Daffodil','Boston fern','Moth orchid','Heartleaf philodendron',
     'African violet','Holiday cactus','Peace lily','Tulip','ZZ plant'],strict=True))


def build():
    rows = list(csv.DictReader(open("manifest.csv",encoding="utf8")))
    for r in rows:
        if r["common"]=="Money plant":
            r.update(split="excluded",flags="unresolved_common_name")
    if Path("data/flowers.csv").exists():
        rows.extend(csv.DictReader(open("data/flowers.csv",encoding="utf8")))
    for item in sorted(items,key=lambda x:x["file_name"]):
        name=item["file_name"]
        path=folder/hashlib.sha256(name.encode()).hexdigest()
        if not path.exists():
            continue
        author=item["creator_credit"].strip() or item["source_page"]
        group=hashlib.sha256(author.encode()).hexdigest()
        bucket=int(group,16)%10
        split=("validation","test")[bucket] if bucket < 2 else "train"
        label=item["label"]
        plant=common[label]
        rows.append(dict(source="ornamental-plants-23",license=item["license"],image_id=name,
            sha256=hashlib.sha256(path.read_bytes()).hexdigest(),path=path.as_posix(),
            plant_id="unknown",group=group,common=plant,scientific=label.capitalize(),
            species=plant,condition="",label_type="identity",original="yes",
            flags="publisher_crop;taxon_group" if " " not in label else "publisher_crop",split=split))
    hashes=[]
    for r in rows:
        if r["split"]=="excluded":
            continue
        with Image.open(r["path"]) as im:
            g=ImageOps.grayscale(im).resize((9,8))
            d=sum((g.getpixel((x,y))>g.getpixel((x+1,y)))<<(8*y+x) for x in range(8) for y in range(8))
        if any((d^v).bit_count()<=4 for v in hashes):
            r.update(split="excluded",flags="near_duplicate")
        else:
            hashes.append(d)
    with open("combined.csv","w",newline="",encoding="utf8") as out:
        writer=csv.DictWriter(out,fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    from collections import Counter
    print(Counter((r["source"],r["split"]) for r in rows))


if __name__=="__main__":
    build()
