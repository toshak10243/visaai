"""Fresh exposed regression. Never overwrite historical Phase664 results."""
import json
from pathlib import Path
from benchmark_phase663_documents import evaluate

ROOT=Path(__file__).resolve().parents[2]
if __name__=='__main__':
    evaluate('phase665-exposed-documents.json')
    path=ROOT/'docs/testing/results/phase665-exposed-documents.json'
    data=json.loads(path.read_text(encoding='utf8'))
    data.update(dataset='exposed-development', independent=False,
                note='Fresh sequential 180-file regression; original manifests/truth and Phase664 outputs preserved.')
    path.write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
