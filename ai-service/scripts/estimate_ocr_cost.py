"""Estimate OCR API page cost from an explicitly supplied quote; does not call a provider."""
import argparse
import json
from decimal import Decimal


def estimate(pages_per_student, students, price_per_1000, retry_percent=Decimal(0)):
    if pages_per_student <= 0 or students <= 0 or not price_per_1000.is_finite() or price_per_1000 < 0 or not retry_percent.is_finite() or retry_percent < 0:
        raise ValueError('Use positive page/student counts and finite nonnegative rates')
    pages = Decimal(pages_per_student) * students * (1 + retry_percent / 100)
    total = pages / 1000 * price_per_1000
    return {'expectedBillablePages': str(pages), 'apiTotal': str(total), 'apiPerStudent': str(total / students)}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--pages-per-student',type=int,required=True)
    cli.add_argument('--students',type=int,required=True)
    cli.add_argument('--price-per-1000-pages',type=Decimal,required=True)
    cli.add_argument('--currency',choices=['USD','INR','EUR'],required=True)
    cli.add_argument('--retry-percent',type=Decimal,default=Decimal(0))
    cli.add_argument('--inr-per-currency-unit',type=Decimal)
    args=cli.parse_args()
    result=estimate(args.pages_per_student,args.students,args.price_per_1000_pages,args.retry_percent)
    result['currency']=args.currency
    if args.inr_per_currency_unit is not None:
        fx=args.inr_per_currency_unit
        if not fx.is_finite() or fx<=0: raise ValueError('Supply a positive finite conversion rate')
        result['inrTotalAtSuppliedRate']=str(Decimal(result['apiTotal'])*fx)
    result['excludes']='Hosting, review, storage, taxes, extraction add-ons, free credits and tier/volume changes. Supplied quote only; not an invoice.'
    print(json.dumps(result,indent=2))

if __name__=='__main__':
    main()
