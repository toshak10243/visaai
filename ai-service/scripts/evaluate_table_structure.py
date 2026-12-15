"""Explicit local SLANet evaluation. Synthetic cropped tables only; no API inference."""
import argparse
import hashlib
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prefetch', action='store_true', help='Explicit official open-source model setup')
    args = parser.parse_args()
    cache = ROOT / '.ocr-models/paddle'
    model_dir = cache / 'official_models/SLANet'
    if not model_dir.exists() and not args.prefetch:
        raise RuntimeError('Explicit --prefetch required for first model download')
    os.environ['PADDLE_PDX_CACHE_HOME'] = str(cache)
    os.environ['PADDLE_PDX_MODEL_SOURCE'] = 'BOS'
    os.environ['PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK'] = 'True'
    from app.document_intelligence.worker_limits import install_worker_limits
    install_worker_limits()
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    from paddleocr import TableStructureRecognition
    import psutil
    started = time.perf_counter()
    kwargs = {} if args.prefetch else {'model_dir': str(model_dir)}
    model = TableStructureRecognition(model_name='SLANet', device='cpu', cpu_threads=2,
                                      enable_mkldnn=False, **kwargs)
    initialization = (time.perf_counter()-started)*1000
    manifest = []
    for file in sorted(model_dir.glob('*')):
        if file.is_file():
            manifest.append({'file': file.name, 'sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
                             'bytes': file.stat().st_size})
    if not manifest:
        raise RuntimeError('Downloaded model manifest unavailable')
    records = []
    for bordered, merged in [(True, False), (False, False), (True, True)]:
        image = Image.new('RGB', (720, 240), 'white')
        draw = ImageDraw.Draw(image)
        font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 22)
        labels = [['Subject', 'Obtained', 'Maximum'], ['Statistics', '84', '100'], ['Computing', '91', '100']]
        if merged:
            labels[0] = ['SPECIMEN ACADEMIC RESULTS', '', '']
        for r, row in enumerate(labels):
            for c, text in enumerate(row):
                draw.text((12+c*240, 20+r*80), text, fill='black', font=font)
        if bordered:
            for r in range(4):
                draw.line((0,r*80,719,r*80), fill='black', width=2)
            for c in range(4):
                draw.line((min(c*240,719),80 if merged and c in (1,2) else 0,min(c*240,719),239),fill='black',width=2)
        start = time.perf_counter()
        result = list(model.predict(np.asarray(image), batch_size=1))[0]
        structure = result.get('structure', [])
        html = ''.join(structure)
        rows = html.count('<tr>')
        cells = html.count('<td')
        expected_cells = 7 if merged else 9
        records.append({'bordered':bordered,'mergedHeader':merged,'expectedRows':3,'predictedRows':rows,
                        'expectedCells':expected_cells,'predictedCells':cells,'structureExactCounts':rows==3 and cells==expected_cells,
                        'latencyMs':round((time.perf_counter()-start)*1000,2),
                        'rssBytesAfter':psutil.Process().memory_info().rss})
        image.close()
    report = {'model':'SLANet','license':'Apache-2.0 per official model card, reviewed 2026-12-15',
              'source':'https://huggingface.co/PaddlePaddle/SLANet','modelFiles':manifest,
              'initializationMs':round(initialization,2),'records':records,
              'promotedToStudentPipeline':False,
              'limitations':['Three synthetic crops, not independent layout validation.',
                             'Structure model does not itself provide text/cell associations or establish table accuracy.',
                             'Student routing requires measured cell alignment benefit; current conservative parsers/review remain authoritative.']}
    output = ROOT.parent / 'docs/testing/results/phase43-slanet-evaluation.json'
    output.write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({'cases':len(records),'exactStructureCounts':sum(r['structureExactCounts'] for r in records),
                      'promoted':False,'initializationMs':report['initializationMs']}))


if __name__ == '__main__':
    main()
