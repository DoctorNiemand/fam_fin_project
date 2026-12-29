import csv, hashlib, io, re
from datetime import datetime
from decimal import Decimal
from pypdf import PdfReader

DATE_RE = re.compile(r'^\s*(\d{2})\.(\d{2})\.\s+(\d{2})\.(\d{2})\.\s+(.+?)\s+([+-]?[\d.]+,\d{2})\s*€\s*$')
ORIGINAL_RE = re.compile(r'Originalbetrag:\s*([+-]?[\d.]+,\d{2})\s*([A-Z]{3})')
IBAN_RE = re.compile(r'IBAN:\s*([A-Z]{2}\d{2}[A-Z0-9 ]+)')
BALANCE_RE = re.compile(r'Kontostand\s+([\d.]+,\d{2})\s*€')

def money(value):
    return Decimal(value.replace('.', '').replace(',', '.'))

def _decimal_separator(number):
    """Return ',' or '.' when the text makes the decimal separator clear."""
    commas, dots = number.count(','), number.count('.')
    if commas and dots:
        return max(',.', key=number.rfind)
    if commas + dots == 0:
        return None
    separator = ',' if commas else '.'
    if commas + dots > 1:
        return '.' if separator == ',' else ','  # repeated, so it groups thousands
    # Exactly three digits after it could also be thousands: 1.234
    return None if re.search(r'[1-9]\d{0,2}[.,]\d{3}$', number) else separator

def _clean_amount(value):
    text = re.sub(r"[\s'’€$₽]|EUR|USD|RUB", '', str(value), flags=re.I).replace('−', '-')
    if text.endswith('-'):
        text = '-' + text[:-1]
    return text

def detect_decimal_separator(values):
    """Find the separator a whole column uses; German notation if unclear."""
    found = {_decimal_separator(_clean_amount(v)) for v in values} - {None}
    return found.pop() if len(found) == 1 else ','

def parse_amount(value, default_decimal=','):
    """Parse 1.234,56 as well as 1,234.56. default_decimal lists the separators
    read as decimal when the number alone is ambiguous, such as 1.234."""
    number = _clean_amount(value)
    decimal = _decimal_separator(number)
    if decimal is None:
        decimal = next((c for c in default_decimal if c in number), ',' if '.' in number else '.')
    grouping = '.' if decimal == ',' else ','
    normalized = number.replace(grouping, '').replace(decimal, '.')
    if not re.fullmatch(r'[+-]?(\d+\.?\d*|\.\d+)', normalized):
        raise ValueError(f'Unrecognized amount: {value!r}')
    return Decimal(normalized)

def parse_c24_pdf(data: bytes):
    reader = PdfReader(io.BytesIO(data))
    text = '\n'.join(page.extract_text() or '' for page in reader.pages)
    lines = [line.rstrip() for line in text.splitlines()]
    account_name = 'C24 Smartkonto'
    for line in lines[:20]:
        candidate = line.strip()
        if candidate in ('food', 'savings', 'chill and fun', 'C24 Smartkonto'):
            account_name = candidate
            break
    iban_match = IBAN_RE.search(text)
    iban = re.sub(r'\s+', '', iban_match.group(1)) if iban_match else None
    period_match = re.search(r'(\d{2}/\d{4})', text)
    balance_match = BALANCE_RE.search(text)
    records=[]
    current=None
    pending=None
    for line in lines:
        m=re.match(r'^\s*(\d{2})\.(\d{2})\.\s+(\d{2})\.(\d{2})\.\s+(.+?)\s*$', line)
        if m:
            if current: records.append(current)
            day, month, vday, vmonth, description=m.groups()
            year=int(period_match.group(1)[3:]) if period_match else datetime.now().year
            pending={'booking_date':datetime(year,int(month),int(day)), 'value_date':datetime(year,int(vmonth),int(vday)), 'description':description.strip()}
            current=None
            continue
        if pending:
            amount_match=re.match(r'^\s*([+-]?[\d.]+,\d{2})\s*€\s*$', line)
            if amount_match:
                pending.update({'amount':money(amount_match.group(1)), 'currency':'EUR', 'original_amount':None, 'original_currency':None})
                current=pending; pending=None
                continue
        if current:
            om=ORIGINAL_RE.search(line)
            if om:
                current['original_amount']=money(om.group(1)); current['original_currency']=om.group(2)
            elif line.strip() and not line.strip().startswith(('IBAN:', 'BIC:')):
                if line.strip() not in ('Transaktionsübersicht','Buchung Valuta Transaktionsinformation Betrag'):
                    current['description'] += ' | ' + line.strip()
    if current: records.append(current)
    # C24 summary balances; statement balance is closing. Opening is derived from totals if available.
    closing=money(balance_match.group(1)) if balance_match else None
    summary_open=re.search(r'Startsaldo\s+([\d.]+,\d{2})\s*€', text)
    opening=money(summary_open.group(1)) if summary_open else None
    occurrence_counts={}
    for r in records:
        normalized=re.sub(r'\s+', ' ', r['description']).strip().lower()
        signature='|'.join([iban or account_name, r['booking_date'].isoformat(), str(r['amount']), normalized])
        occurrence_counts[signature]=occurrence_counts.get(signature,0)+1
        raw=f'{signature}|{occurrence_counts[signature]}'
        r['fingerprint']=hashlib.sha256(raw.encode()).hexdigest()
        r['category']=categorize(r['description'], r['amount'])
    return {'account_name':account_name,'iban':iban,'period':period_match.group(1) if period_match else None,'opening_balance':opening,'closing_balance':closing,'records':records}

def categorize(description, amount):
    d=description.lower()
    if any(x in d for x in ['c24 smartkonto','food','savings','chill and fun']): return 'Internal transfer'
    if any(x in d for x in ['paypal','amazon','google play','telegram','chatgpt','prime']): return 'Online & subscriptions'
    if any(x in d for x in ['rewe','netto','penny','aldi','hemkop','maxburgers','happy lamb']): return 'Groceries & food'
    if any(x in d for x in ['ryanair','trip.com','hotel','db vertrieb','autogrill']): return 'Travel'
    if 'ferchau' in d: return 'Salary'
    if 'vodafone' in d or 'alditalk' in d: return 'Telecommunications'
    if 'refund' in d or 'rückerstattung' in d: return 'Refund'
    return 'Other expense' if amount < 0 else 'Other income'

def parse_csv(data: bytes):
    text=data.decode('utf-8-sig', errors='replace')
    sample=text[:4096]
    try: dialect=csv.Sniffer().sniff(sample, delimiters=';,\t')
    except csv.Error: dialect=csv.excel
    reader=csv.DictReader(io.StringIO(text), dialect=dialect)
    rows=list(reader)
    if not rows: raise ValueError('The CSV file contains no data rows.')
    return rows
