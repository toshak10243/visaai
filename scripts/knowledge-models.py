"""Explicit pinned local embedding artifact installation; no student content or inference API."""
import hashlib
import json
from pathlib import Path
import urllib.request
import argparse

ROOT = Path(__file__).resolve().parents[1]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('action', choices=['download', 'verify'])
    args = p.parse_args()
    models = json.loads((ROOT/'ai-service/app/knowledge/models.json').read_text())
    for name, model in models.items():
        for file, expected in model['files'].items():
            path = ROOT/'.local-tools/knowledge-models'/name/Path(file).name
            path.parent.mkdir(parents=True, exist_ok=True)
            if not path.exists() and args.action == 'download':
                url = f"https://huggingface.co/{model['repository']}/resolve/{model['revision']}/{file}"
                temp = path.with_suffix('.part')
                count = 0
                with urllib.request.urlopen(url, timeout=60) as response, temp.open('wb') as out:
                    while block := response.read(1024*1024):
                        count += len(block)
                        if count > 600_000_000:
                            raise ValueError('Model artifact exceeds bound')
                        out.write(block)
                if hashlib.file_digest(temp.open('rb'), 'sha256').hexdigest() != expected:
                    temp.unlink()
                    raise ValueError('Pinned model integrity mismatch')
                temp.replace(path)
            with path.open('rb') as stream:
                if hashlib.file_digest(stream, 'sha256').hexdigest() != expected:
                    raise ValueError('Pinned model integrity mismatch')
        print(name, 'artifacts verified', flush=True)


if __name__ == '__main__':
    main()
