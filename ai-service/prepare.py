"""Build a training-only manifest for the original Sylhet leaf images."""
import csv
import hashlib
import io
import zipfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).parent
SOURCE = "7wbstnfpjy"
TYPES = {
    "healthy": "healthy", "manganese toxicity": "abiotic",
    "bacterial wilt disease": "disease", "anthracnose": "disease",
    "leaf withering": "symptom", "fungal leaf spot": "disease",
    "leaf tip necrosis": "symptom"
}


def prepare():
    raw = ROOT / "data/raw"
    with zipfile.ZipFile(raw / (SOURCE + ".zip")) as outer:
        inner = outer.read(next(n for n in outer.namelist() if n.endswith("01_raw_dataset.zip")))
    out = ROOT / "data" / SOURCE
    out.mkdir(exist_ok=True)
    rows, hashes = [], []
    with zipfile.ZipFile(io.BytesIO(inner)) as images:
        for file in sorted(images.namelist()):
            if not file.lower().endswith((".jpg", ".jpeg", ".png")):
                continue
            plant, condition = file.split("/")[-2].replace("_", " ").lower().split(" plant ")
            common = plant.capitalize() + " plant"
            data = images.read(file)
            key = hashlib.sha256(data).hexdigest()
            with Image.open(io.BytesIO(data)) as im:
                gray = ImageOps.grayscale(im).resize((9, 8))
                fingerprint = sum((gray.getpixel((x, y)) > gray.getpixel((x+1, y))) << (8*y+x)
                                  for y in range(8) for x in range(8))
            near = any((h ^ fingerprint).bit_count() <= 4 for h in hashes)
            if not near:
                hashes.append(fingerprint)
                (out / (key + ".jpg")).write_bytes(data)
            rows.append(dict(source=SOURCE, license="CC BY 4.0", image_id=file, sha256=key,
                             path=f"data/{SOURCE}/{key}.jpg", plant_id="unknown", group=SOURCE,
                             common=common, scientific="unknown", species=common,
                             condition=condition, label_type=TYPES[condition], original="yes",
                             flags="near_duplicate" if near else "common_name_only;leaf_only",
                             split="excluded" if near else "train"))
    with (ROOT / "manifest.csv").open("w", newline="", encoding="utf8") as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), "originals,", len(hashes), "training candidates")


if __name__ == "__main__":
    prepare()
