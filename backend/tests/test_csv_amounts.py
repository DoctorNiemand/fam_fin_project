from decimal import Decimal

import pytest

from api.routes.imports import normalize_csv
from services.bank_import_service import parse_amount


@pytest.mark.parametrize("text, expected", [
    ("-12.50", "-12.50"), ("-12,50", "-12.50"), ("12.5", "12.5"), ("0.125", "0.125"),
    ("1.234,56", "1234.56"), ("1,234.56", "1234.56"), ("1.234.567", "1234567"),
    ("1 234,56 €", "1234.56"), ("+7", "7"), ("−3,10", "-3.10"), ("12,50-", "-12.50"),
    ("EUR 5.00", "5.00"), ("1.234", "1234"),
])
def test_parse_amount(text, expected):
    assert parse_amount(text) == Decimal(expected)


@pytest.mark.parametrize("text", ["", "abc", "1-2", "12,50 CHF", "--5"])
def test_rejects_text_that_is_not_an_amount(text):
    with pytest.raises(ValueError):
        parse_amount(text)


def rows(*amounts):
    return [{"Date": "2026-12-01", "Amount": a, "Description": "Coffee"} for a in amounts]


def test_ambiguous_amount_follows_the_rest_of_the_file():
    english = normalize_csv(rows("-1,234", "-12.50"))["records"]
    german = normalize_csv(rows("-1.234", "-12,50"))["records"]
    assert [r["amount"] for r in english] == [r["amount"] for r in german] == [-1234, Decimal("-12.50")]


def test_identical_purchases_stay_separate_but_reimport_matches():
    first = [r["fingerprint"] for r in normalize_csv(rows("-2.50", "-2.50"))["records"]]
    again = [r["fingerprint"] for r in normalize_csv(rows("-2,50", "-2,50"))["records"]]
    assert len(set(first)) == 2
    assert first == again
