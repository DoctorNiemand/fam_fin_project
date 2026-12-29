from datetime import datetime
from decimal import Decimal
from pathlib import Path
import hashlib, io
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session
from sqlalchemy import select, func
from database import get_db
from api.auth_utils import get_current_user
from models.user import User
from models.imports import BankImport, BankRecord, InvestmentImport, InvestmentHolding
from services.bank_import_service import parse_c24_pdf, parse_csv, categorize, parse_amount, detect_decimal_separator

router=APIRouter(prefix='/imports', tags=['imports'], dependencies=[Depends(get_current_user)])

@router.post('/bank/preview')
async def bank_preview(file: UploadFile=File(...), db: Session=Depends(get_db), user: User=Depends(get_current_user)):
    data=await file.read()
    if len(data)>15*1024*1024: raise HTTPException(413, 'File is larger than 15 MB.')
    try:
        if file.filename.lower().endswith('.pdf'):
            parsed=parse_c24_pdf(data)
        elif file.filename.lower().endswith('.csv'):
            rows=parse_csv(data)
            parsed=normalize_csv(rows)
        else: raise ValueError('Supported bank statement formats: C24 PDF and CSV.')
    except Exception as exc:
        raise HTTPException(400, f'Could not parse statement: {exc}')
    batch=BankImport(user_id=user.id, account_name=parsed['account_name'], account_iban=parsed.get('iban'), statement_period=parsed.get('period'), opening_balance=parsed.get('opening_balance'), closing_balance=parsed.get('closing_balance'), filename=Path(file.filename).name)
    db.add(batch); db.flush()
    existing=set(db.scalars(select(BankRecord.fingerprint).where(BankRecord.user_id==user.id)).all())
    duplicate_count=0
    for r in parsed['records']:
        duplicate=r['fingerprint'] in existing
        if duplicate: duplicate_count+=1
        db.add(BankRecord(user_id=user.id, import_id=batch.id, account_name=parsed['account_name'], account_iban=parsed.get('iban'), booking_date=r['booking_date'], value_date=r.get('value_date'), description=r['description'][:2000], amount=r['amount'], currency=r.get('currency','EUR'), original_amount=r.get('original_amount'), original_currency=r.get('original_currency'), category=r.get('category') or categorize(r['description'],r['amount']), fingerprint=r['fingerprint'], duplicate=duplicate))
        existing.add(r['fingerprint'])
    db.flush()
    # Pair internal transfers across pocket statements without counting them as spending.
    internal=db.scalars(select(BankRecord).where(BankRecord.user_id==user.id, BankRecord.category=='Internal transfer', BankRecord.transfer_group.is_(None))).all()
    used=set()
    for left in internal:
        if left.id in used: continue
        for right in internal:
            if right.id==left.id or right.id in used: continue
            if left.amount != -right.amount or abs((left.booking_date-right.booking_date).days)>2: continue
            left_desc=left.description.lower(); right_desc=right.description.lower()
            if left.account_name.lower() in right_desc and right.account_name.lower() in left_desc:
                pair='xfer-'+str(min(left.id,right.id))+'-'+str(max(left.id,right.id))
                left.transfer_group=pair; right.transfer_group=pair
                used.update((left.id,right.id)); break
    db.commit()
    records=db.scalars(select(BankRecord).where(BankRecord.import_id==batch.id).order_by(BankRecord.booking_date.desc())).all()
    return {'import_id':batch.id,'account_name':batch.account_name,'iban':batch.account_iban,'period':batch.statement_period,'opening_balance':float(batch.opening_balance) if batch.opening_balance is not None else None,'closing_balance':float(batch.closing_balance) if batch.closing_balance is not None else None,'total':len(records),'duplicates':duplicate_count,'records':[bank_record(r) for r in records]}

def normalize_csv(rows):
    keys={k.lower().strip():k for k in rows[0] if k}
    def find(*terms):
        for k,orig in keys.items():
            if any(t in k for t in terms): return orig
        return None
    date_col=find('buchungstag','buchungsdatum','booking date','date','datum')
    amount_col=find('betrag','amount','umsatz')
    desc_col=find('verwendungszweck','buchungstext','beschreibung','description','empfänger','payee')
    if not date_col or not amount_col or not desc_col: raise ValueError('CSV needs recognizable date, amount and description columns. C24 PDF import is also supported.')
    decimal=detect_decimal_separator(row[amount_col] for row in rows if row.get(amount_col))
    occurrences={}
    out=[]
    for row in rows:
        if not row.get(date_col) or not row.get(amount_col): continue
        raw_date=row[date_col].strip()
        dt=None
        for fmt in ('%d.%m.%Y','%Y-%m-%d','%d/%m/%Y'):
            try: dt=datetime.strptime(raw_date,fmt); break
            except ValueError: pass
        if not dt: continue
        amount=parse_amount(row[amount_col],decimal).quantize(Decimal('0.01'))
        desc=(row.get(desc_col) or '').strip()
        signature=f'{dt.date()}|{amount}|{desc.lower()}'
        # Identical purchases on one day are separate records, not duplicates.
        occurrences[signature]=occurrences.get(signature,0)+1
        if occurrences[signature]>1: signature+=f'|{occurrences[signature]}'
        fp=hashlib.sha256(signature.encode()).hexdigest()
        out.append({'booking_date':dt,'value_date':dt,'description':desc,'amount':amount,'currency':'EUR','fingerprint':fp,'category':categorize(desc,amount)})
    if not out: raise ValueError('No rows with a recognizable date and amount were found.')
    return {'account_name':'Imported bank account','iban':None,'period':None,'opening_balance':None,'closing_balance':None,'records':out}

def bank_record(r):
    return {'id':r.id,'date':r.booking_date.date().isoformat(),'description':r.description,'amount':float(r.amount),'currency':r.currency,'original_amount':float(r.original_amount) if r.original_amount is not None else None,'original_currency':r.original_currency,'category':r.category,'duplicate':r.duplicate,'transfer_group':r.transfer_group}

@router.get('/bank')
def list_bank_records(db:Session=Depends(get_db), user:User=Depends(get_current_user)):
    rows=db.scalars(select(BankRecord).where(BankRecord.user_id==user.id).order_by(BankRecord.booking_date.desc()).limit(500)).all()
    return [bank_record(r) for r in rows]

@router.patch('/bank/{record_id}')
def update_bank_record(record_id:int, data:dict, db:Session=Depends(get_db), user:User=Depends(get_current_user)):
    r=db.scalar(select(BankRecord).where(BankRecord.id==record_id, BankRecord.user_id==user.id))
    if not r: raise HTTPException(404,'Bank record not found.')
    if 'category' in data: r.category=str(data['category'])[:80]
    db.commit(); return bank_record(r)

@router.post('/bank/{import_id}/confirm')
def confirm_bank_import(import_id:int, db:Session=Depends(get_db), user:User=Depends(get_current_user)):
    batch=db.scalar(select(BankImport).where(BankImport.id==import_id, BankImport.user_id==user.id))
    if not batch: raise HTTPException(404,'Import not found.')
    batch.confirmed=True; db.commit()
    return {'message':'Bank import confirmed.','import_id':batch.id}

@router.delete('/bank/{import_id}')
def delete_bank_import(import_id:int, db:Session=Depends(get_db), user:User=Depends(get_current_user)):
    batch=db.scalar(select(BankImport).where(BankImport.id==import_id, BankImport.user_id==user.id))
    if not batch: raise HTTPException(404,'Import not found.')
    db.query(BankRecord).filter(BankRecord.import_id==batch.id).delete(synchronize_session=False); db.delete(batch); db.commit()
    return {'message':'Import removed.'}

@router.post('/intelinvest/preview')
async def intelinvest_preview(file:UploadFile=File(...), db:Session=Depends(get_db), user:User=Depends(get_current_user)):
    data=await file.read()
    if len(data)>15*1024*1024: raise HTTPException(413,'File is larger than 15 MB.')
    try:
        if file.filename.lower().endswith('.xlsx'):
            from openpyxl import load_workbook
            wb=load_workbook(io.BytesIO(data), read_only=True, data_only=True)
            ws=wb.active; values=list(ws.iter_rows(values_only=True))
            headers=[str(v).strip() if v is not None else '' for v in values[0]]
            rows=[{headers[i]:row[i] for i in range(min(len(headers),len(row)))} for row in values[1:] if any(v is not None for v in row)]
        elif file.filename.lower().endswith('.csv'):
            rows=parse_csv(data)
        else: raise ValueError('Upload an IntelInvest CSV or XLSX export.')
        if not rows: raise ValueError('The export contains no holdings.')
        keys={k.lower().strip():k for k in rows[0] if k}
        def col(*names):
            for k,v in keys.items():
                if any(n in k for n in names): return v
            return None
        name_col=col('name','наименование','asset','instrument','security')
        ticker_col=col('ticker','тикер','symbol','isin')
        qty_col=col('quantity','количество','shares','units')
        price_col=col('price','цена')
        value_col=col('market value','market_value','стоимость','value','valuation')
        currency_col=col('currency','валюта')
        if not name_col: raise ValueError('Could not identify the asset/name column in this IntelInvest export.')
        batch=InvestmentImport(user_id=user.id,filename=Path(file.filename).name); db.add(batch); db.flush()
        holdings=[]
        for row in rows:
            name=(row.get(name_col) or '').strip()
            if not name: continue
            def num(v):
                if not v: return None
                return float(v) if isinstance(v,(int,float)) else float(parse_amount(v,',.'))
            h=InvestmentHolding(user_id=user.id,import_id=batch.id,name=name[:255],ticker=(row.get(ticker_col) or '')[:40] if ticker_col else None,quantity=num(row.get(qty_col)) if qty_col else None,price=num(row.get(price_col)) if price_col else None,market_value=num(row.get(value_col)) if value_col else None,currency=((row.get(currency_col) or 'EUR')[:3].upper() if currency_col else 'EUR'))
            db.add(h); holdings.append(h)
        db.commit()
        return {'import_id':batch.id,'source':'Intelinvest CSV','count':len(holdings),'holdings':[{'id':h.id,'name':h.name,'ticker':h.ticker,'quantity':float(h.quantity) if h.quantity is not None else None,'price':float(h.price) if h.price is not None else None,'market_value':float(h.market_value) if h.market_value is not None else None,'currency':h.currency} for h in holdings]}
    except Exception as exc: db.rollback(); raise HTTPException(400,f'Could not parse IntelInvest export: {exc}')

@router.get('/intelinvest')
def list_holdings(db:Session=Depends(get_db), user:User=Depends(get_current_user)):
    latest=db.scalar(select(InvestmentImport.id).where(InvestmentImport.user_id==user.id).order_by(InvestmentImport.created_at.desc(),InvestmentImport.id.desc()).limit(1))
    rows=db.scalars(select(InvestmentHolding).where(InvestmentHolding.user_id==user.id, InvestmentHolding.import_id==latest).order_by(InvestmentHolding.name)).all() if latest else []
    return [{'id':h.id,'name':h.name,'ticker':h.ticker,'quantity':float(h.quantity) if h.quantity is not None else None,'price':float(h.price) if h.price is not None else None,'market_value':float(h.market_value) if h.market_value is not None else None,'currency':h.currency} for h in rows]
