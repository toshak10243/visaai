import importlib.util
import unittest
from decimal import Decimal
from pathlib import Path
spec=importlib.util.spec_from_file_location('estimate_ocr_cost',Path(__file__).resolve().parents[1]/'scripts/estimate_ocr_cost.py')
c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
class CostTests(unittest.TestCase):
    def test_pages_retries_and_decimal_quote(self):
        result=c.estimate(20,100,Decimal('1.50'),Decimal('10'))
        self.assertEqual(Decimal(result['expectedBillablePages']),Decimal('2200'))
        self.assertEqual(Decimal(result['apiTotal']),Decimal('3.30'))
        self.assertEqual(Decimal(result['apiPerStudent']),Decimal('0.033'))
    def test_invalid_cost_inputs_are_rejected(self):
        for rate in (Decimal('-1'),Decimal('NaN'),Decimal('Infinity')):
            with self.assertRaises(ValueError):c.estimate(20,100,rate)
        with self.assertRaises(ValueError):c.estimate(0,100,Decimal('1'))
if __name__=='__main__':unittest.main()
