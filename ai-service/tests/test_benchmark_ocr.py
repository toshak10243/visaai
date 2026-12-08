import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

MODULE = Path(__file__).resolve().parents[1] / 'scripts' / 'benchmark_ocr.py'
spec = importlib.util.spec_from_file_location('benchmark_ocr', MODULE)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

class BenchmarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        b.PRIVATE.mkdir(parents=True, exist_ok=True)
    def test_normalization_preserves_meaning(self):
        self.assertEqual(b.normalize('name',' Test   Student '), b.normalize('name','TEST STUDENT'))
        self.assertEqual(b.normalize('dateOfBirth','01/02/2000'), '2000-02-01')
        self.assertNotEqual(b.normalize('dateOfBirth','01/02/2000'), b.normalize('dateOfBirth','02/01/2000'))
        self.assertNotEqual(b.normalize('marks','8.2%'), b.normalize('marks','82%'))
        self.assertNotEqual(b.normalize('marks','82'), b.normalize('marks','82%'))

    def test_failed_cases_remain_in_accuracy_denominator(self):
        results = [{'expectedOutcome':'extract','documentType':'passport','outcome':'processing_failed','fields':{'name':'missing'},'elapsedMs':100}]
        summary = b.summarize(results,'synthetic')
        self.assertEqual(summary['fields']['name']['accuracy'],0)
        self.assertEqual(summary['processingFailures'],1)
        self.assertFalse(summary['realSampleCoverageMet'])
        self.assertEqual(summary['productionReadiness'],'NOT_ESTABLISHED')

    def test_missing_unannotated_and_wrong_fields_are_distinct(self):
        self.assertEqual(b.score_fields({'name':'TEST STUDENT','marks':'82%'},{'name':'WRONG','passportNumber':'ABC123'}), {'name':'mismatch','marks':'missing'})
        self.assertEqual(b.edit_distance('abc','axc'),1)
        self.assertEqual(b.percentile([1,2,3,4,100],.95),100)

    def test_private_paths_and_consent(self):
        b.PRIVATE.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=b.PRIVATE, prefix='benchmark-unit-') as folder:
            folder=Path(folder).resolve()
            self.assertTrue(folder.is_relative_to(b.PRIVATE.resolve()))
            (folder/'scan.png').write_bytes(b'fixture')
            manifest={'schemaVersion':1,'datasetKind':'consented_real','cases':[{'id':'R01','file':'scan.png','documentType':'passport','quality':'clear','expectedOutcome':'extract','expectedFields':{'name':'TEST'}}]}
            file=folder/'manifest.json'
            file.write_text(json.dumps(manifest))
            with self.assertRaises(ValueError): b.load_manifest(file)
            manifest['consentConfirmed']=True;file.write_text(json.dumps(manifest))
            self.assertEqual(b.load_manifest(file)['datasetKind'],'consented_real')
            manifest['cases'][0]['file']='../../../../README.md';file.write_text(json.dumps(manifest))
            with self.assertRaises(ValueError): b.load_manifest(file)
        with self.assertRaises(ValueError): b.private_path('../../README.md')

    def test_parser_errors_do_not_count_as_correct_rejections(self):
        with tempfile.TemporaryDirectory(dir=b.PRIVATE, prefix='benchmark-unit-') as folder:
            file=Path(folder)/'scan.png';file.write_bytes(b'fixture')
            manifest={'cases':[{'id':'N01','_path':file,'documentType':'passport','quality':'invalid','expectedOutcome':'reject'}]}
            with self.assertRaises(RuntimeError):
                b.benchmark(manifest, lambda _: {'rawText':'hello','pageCount':1}, lambda _: (_ for _ in ()).throw(RuntimeError('parser unavailable')))

    def test_case_report_does_not_store_document_text_or_field_values(self):
        with tempfile.TemporaryDirectory(dir=b.PRIVATE, prefix='benchmark-unit-') as folder:
            file=Path(folder)/'scan.png';file.write_bytes(b'fixture')
            manifest={'cases':[{'id':'S01','_path':file,'documentType':'passport','quality':'clear','expectedOutcome':'extract','expectedFields':{'name':'PRIVATE TEST NAME'}}]}
            results=b.benchmark(manifest, lambda _: {'rawText':'Name: PRIVATE TEST NAME','pageCount':1}, lambda _: {'name':'PRIVATE TEST NAME'})
            self.assertEqual(results[0]['fields'],{'name':'match'})
            self.assertNotIn('PRIVATE TEST NAME',json.dumps(results))
            self.assertNotIn(str(file),json.dumps(results))

if __name__=='__main__': unittest.main()
