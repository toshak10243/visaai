"""Development regressions promoted from the Phase 4.1 first-use failures."""
import pytest
from app.document_intelligence.contracts import Page, Source
from app.document_intelligence.parsers import structured, decimal_value
from heldout_ocr_fixtures import EVALUATION


def parse(text):
    page = Page(number=1, method="fixture-text", text=text,
                lines=[Source(text=line, method="fixture-text") for line in text.splitlines()], durationMs=0)
    return structured([page], "UNKNOWN")


@pytest.mark.parametrize("name", ["transcript_unseen", "marksheet_stacked", "bank_decimal_comma"])
def test_promoted_failure_regressions(name):
    text, expected = EVALUATION[name]
    result = parse(text)
    actual = {field.key: field.normalized for field in result[2]}
    assert all(actual.get(key) == value for key, value in expected.items())
    assert all(field.reviewRequired for field in result[2])


def test_stacked_label_does_not_consume_another_label_or_table():
    result = parse("MARKSHEET\nName of Student\nRoll Number\nSubject | Marks\n")
    actual = {field.key: field.normalized for field in result[2]}
    assert actual["fullName"] is None
    assert actual["rollNumber"] is None


def test_locale_abstention_and_signed_amounts():
    assert str(decimal_value("EUR -1.250,50")) == "-1250.50"
    assert str(decimal_value("1,250.50")) == "1250.50"
    assert decimal_value("1,25") is None
    assert decimal_value("12.34,50") is None


def test_explicit_printed_locale_and_accounting_negatives():
    assert decimal_value('(USD 1,250.50)') is None  # unsupported nested currency prefix
    assert str(decimal_value('USD (1,250.50)')) == '-1250.50'
    assert str(decimal_value('0,00', 'decimal-comma')) == '0.00'
    assert str(decimal_value('1.250', 'decimal-comma')) == '1250'
    text='BANK STATEMENT\nNumber Format: decimal comma and dot grouping\nOpening Balance: 1.250\nClosing Balance: 0,00'
    fields={field.key:field.normalized for field in parse(text)[2]}
    assert fields['openingBalance']=='1250'
    assert fields['closingBalance']=='0.00'
