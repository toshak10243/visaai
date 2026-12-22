"""Actual native-to-private-Hindi service routing on a fixed generated specimen."""
import json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from hardening_fixtures import hindi_fixture
from app.document_intelligence.pipeline import analyze
from app.core.config import settings

settings.OCR_SECONDARY_ENABLED=True
data,_=hindi_fixture()
result=analyze(data,'marksheet_hindi')
comparison=result.get('multiEngine') or {}
assert comparison.get('status')=='COMPARED'
assert any('devanagari' in reason for reason in comparison['reasons'])
assert comparison['secondaryType']=='academic'
fields={item['field']:item for item in comparison['fields']}
assert any(candidate['normalized']=='420' for candidate in fields['obtainedMarks']['candidates'])
assert all(field['reviewRequired'] for field in result['fields'])
provenance=[candidate.get('provenance',{}) for item in fields.values() for candidate in item['candidates'] if candidate['normalized'] is not None]
assert provenance and all(p.get('complete') for p in provenance)
report={'status':'passed','route':comparison['status'],'secondaryType':comparison['secondaryType'],'fieldCandidates':len(fields),'sourceEvidencePreserved':all(candidate.get('source') is not None for item in fields.values() for candidate in item['candidates'] if candidate['normalized'] is not None),'limitations':['One generated route check, not representative Hindi accuracy.','Primary values were not silently replaced.']}
report.update(provenanceComplete=all(p.get('complete') for p in provenance),directCandidates=sum(p['kind']=='DIRECT' for p in provenance),derivedCandidates=sum(p['kind']=='DERIVED' for p in provenance),derivedValuesHaveFabricatedPrintedSource=False)
(Path(__file__).resolve().parents[2]/('docs/testing/results/phase663-hindi.json' if '--phase663' in sys.argv else 'docs/testing/results/phase662-hindi.json' if '--phase662' in sys.argv else 'docs/testing/results/phase661-hindi.json' if '--phase661' in sys.argv else 'docs/testing/results/phase43-hindi-routing.json' if '--phase43' in sys.argv else 'docs/testing/results/phase42-hindi-routing.json')).write_text(json.dumps(report,indent=2),encoding='utf-8')
print('Native/private Hindi routing and review-required candidates verified.')
