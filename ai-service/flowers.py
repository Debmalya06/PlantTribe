"""Keep the mixed-provenance rose/marigold collection training-only."""
import csv
import hashlib
import io
import shutil
import zipfile
from pathlib import Path
from PIL import Image

source = "p3g46cwz7r"
path = Path("data/raw/flowers.zip")
if not path.exists():
    with zipfile.ZipFile("data/raw/"+source+".zip") as release:
        with release.open(release.namelist()[0]) as inp, path.open("wb") as out:
            shutil.copyfileobj(inp,out,2**20)
folder=Path("data")/source
folder.mkdir(exist_ok=True)
rows=[]
with zipfile.ZipFile(path) as archive:
    for name in sorted(archive.namelist()):
        if not name.endswith(".jpg"):
            continue
        plant,condition,filename=name.split("/")[-3:]
        condition={"Helathy Leaves":"healthy","Pest Damaged":"pest damage"}.get(condition,condition.lower())
        kind={"healthy":"healthy","pest damage":"pest"}.get(condition,"disease")
        with Image.open(io.BytesIO(archive.read(name))) as im:
            im.draft("RGB",(224,224))
            data=io.BytesIO()
            im.convert("RGB").resize((224,224)).save(data,format="PNG")
        key=hashlib.sha256(data.getvalue()).hexdigest()
        photo=folder/(key+".png")
        photo.write_bytes(data.getvalue())
        rows.append(dict(source=source,license="CC BY 4.0",image_id=name,sha256=key,
            path=photo.as_posix(),plant_id="unknown",group=source,common=plant.capitalize(),
            scientific={"rose":"Rosa","marigold":"Tagetes"}[plant],species=plant.capitalize(),
            condition=condition,label_type=kind,original="unknown",
            flags="leaf_only;resized;mixed_provenance",split="train"))
with open("data/flowers.csv","w",newline="",encoding="utf8") as out:
    writer=csv.DictWriter(out,fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
print(len(rows))
