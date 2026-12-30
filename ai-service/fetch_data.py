"""Fetch licensed Mendeley releases into the ignored raw data area."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
import zipfile
import hashlib

ROOT = Path(__file__).resolve().parent / 'data' / 'raw'
SOURCES = ["59rz3cj69v/1","ct79299k27/1","7wbstnfpjy/1","mdtpp2cmj4/1","sfxcjwf6cb/1","p3g46cwz7r/1","k8pp8cbp8k/3","wwpxmwdd7v/1","ncg7kk3gwx/1","89rfgtxbdc/1","sjtxmcv5d4/3"]


def fetch(source):
    code, version = source.split('/')
    path = ROOT / (code + '.zip')
    if path.exists() and zipfile.is_zipfile(path):
        return
    try:
        with requests.get(f'https://data.mendeley.com/public-api/zip/{code}/download/{version}',
                          stream=True, timeout=(15, 80)) as r:
            r.raise_for_status()
            tmp = path.with_suffix('.part')
            with tmp.open('wb') as out:
                for chunk in r.iter_content(256*1024):
                    if out.tell() == 0 and not chunk.startswith(b'PK'):
                        raise ValueError('non-zip ' + r.headers.get('Content-Type',''))
                    out.write(chunk)
            if not zipfile.is_zipfile(tmp):
                raise ValueError('incomplete zip')
            tmp.rename(path)
            print(code, path.stat().st_size, flush=True)
    except Exception as e:
        print(code, type(e).__name__, str(e).split('?')[0][:150], flush=True)


def backbone():
    path = ROOT / "mobilenet.h5"
    if not path.exists():
        r=requests.get("https://storage.googleapis.com/tensorflow/keras-applications/mobilenet_v2/"
                       "mobilenet_v2_weights_tf_dim_ordering_tf_kernels_0.35_224_no_top.h5", timeout=120)
        r.raise_for_status()
        if hashlib.sha256(r.content).hexdigest() != "df1c3db1d0d9193719c4c70f707c56f7021f999f825bdc57454c275cf6def19f":
            raise ValueError("Unexpected backbone digest")
        path.write_bytes(r.content)


if __name__ == '__main__':
    import sys
    ROOT.mkdir(parents=True, exist_ok=True)
    backbone()
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(fetch, [src for src in SOURCES if not sys.argv[1:] or src.split("/")[0] in sys.argv[1:]]))
