"""Reproduce known development OCR baseline/final without overwriting history.

For baseline, pass --baseline-root pointing to an ignored Git snapshot's
ai-service directory. No code is fetched or executed from documents.
"""
import argparse
from pathlib import Path
import sys


def main():
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--baseline-root',type=Path)
    parsed=args.parse_args()
    script=Path(__file__).with_name('benchmark_stabilization.py')
    code=script.read_text(encoding='utf-8')
    target='phase66-baseline-ocr.json' if parsed.baseline_root else 'phase66-final-ocr.json'
    code=code.replace('stabilization-ocr.json',target)
    if parsed.baseline_root:
        code=code.replace('from app.document_intelligence.pipeline import analyze',
            'sys.path.insert(0,'+repr(str(parsed.baseline_root.resolve()))+');from app.document_intelligence.pipeline import analyze')
    exec(compile(code,str(script),'exec'),{'__file__':str(script),'__name__':'__main__'})


if __name__=='__main__':main()
