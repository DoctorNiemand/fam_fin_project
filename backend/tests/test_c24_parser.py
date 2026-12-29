from pathlib import Path
from services.bank_import_service import parse_c24_pdf


def test_c24_statement_balance_reconciliation():
    sample_dir = Path(__file__).resolve().parents[3]
    statements = list(sample_dir.glob('Kontoauszug_2026-12_*.pdf'))
    if not statements:
        return
    for statement in statements:
        parsed = parse_c24_pdf(statement.read_bytes())
        assert parsed['records']
        assert sum(row['amount'] for row in parsed['records']) == parsed['closing_balance'] - parsed['opening_balance']
