"""Read-only verification of pinned official research artifacts. No downloads."""
import hashlib,json
from pathlib import Path,PurePosixPath

ROOT=Path(__file__).resolve().parents[2]


def verify(model_id=None):
    models=json.loads((ROOT/'docs/testing/results/phase664-model-preflight.json').read_text())['models']
    models.append(json.loads((ROOT/'docs/testing/results/phase664-layout-preflight.json').read_text()))
    if model_id is not None:
        models=[m for m in models if m['model']==model_id]
        if not models:raise ValueError('Unknown pinned research model')
    checks=[]
    for model in models:
        folder=ROOT/'.local-tools/phase664-models'/model['model'].replace('/','--')
        count=0
        for record in model['files']:
            name=PurePosixPath(record['rfilename'])
            if name.is_absolute() or '..' in name.parts:raise ValueError('Unsafe model manifest path')
            target=folder.joinpath(*name.parts)
            if not target.resolve().is_relative_to(folder.resolve()):raise ValueError('Model artifact outside cache')
            with target.open('rb') as stream:actual=hashlib.file_digest(stream,'sha256').hexdigest()
            if actual!=record['verifiedSha256']:raise ValueError('Pinned model integrity mismatch')
            count+=1
        checks.append(dict(model=model['model'],revision=model['revision'],verifiedFiles=count))
    return checks


if __name__=='__main__':
    result=dict(readOnly=True,network=False,checks=verify())
    (ROOT/'docs/testing/results/phase664-model-integrity.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result))
