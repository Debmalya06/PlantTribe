"""Import licensed images. Keep all credit fields and avoid cross-source evaluation leakage."""
import csv
import hashlib
import io
import random
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests
from PIL import Image

base = 'https://huggingface.co/datasets/vmmirchev/ornamental-plants-23/resolve/main/'
folder = Path('data/ornamental')
folder.mkdir(exist_ok=True, parents=True)
credits = Path('data/raw/credits.csv')
if not credits.exists():
    credits.parent.mkdir(exist_ok=True, parents=True)
    reply = requests.get(base + 'credits.csv', timeout=40)
    reply.raise_for_status()
    credits.write_bytes(reply.content)
items = list(csv.DictReader(credits.open(encoding='utf8')))
random.Random(427).shuffle(items)


def download(r):
    name = r['file_name']
    path = folder / hashlib.sha256(name.encode()).hexdigest()
    if not r['license'].startswith(('CC BY ', 'CC BY-SA ', 'CC0', 'Public domain')):
        return
    try:
        if not path.exists():
            response = requests.get(base + name, timeout=20)
            response.raise_for_status()
            Image.open(io.BytesIO(response.content)).verify()
            path.write_bytes(response.content)
        return path
    except (requests.RequestException, OSError):
        return


if __name__ == '__main__':
    with ThreadPoolExecutor(8) as pool:
        print('downloaded', sum(bool(p) for p in pool.map(download,items)))
