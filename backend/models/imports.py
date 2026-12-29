from datetime import datetime
from sqlalchemy import String, ForeignKey, DateTime, Numeric, Boolean, Text
from sqlalchemy.orm import Mapped, mapped_column
from models.base import Base

class BankImport(Base):
    __tablename__ = 'bank_imports'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), nullable=False)
    account_name: Mapped[str] = mapped_column(String(120), nullable=False)
    account_iban: Mapped[str | None] = mapped_column(String(34), nullable=True)
    statement_period: Mapped[str | None] = mapped_column(String(20), nullable=True)
    opening_balance: Mapped[float | None] = mapped_column(Numeric(14,2), nullable=True)
    closing_balance: Mapped[float | None] = mapped_column(Numeric(14,2), nullable=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    confirmed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

class BankRecord(Base):
    __tablename__ = 'bank_records'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), nullable=False)
    import_id: Mapped[int] = mapped_column(ForeignKey('bank_imports.id'), nullable=False)
    account_name: Mapped[str] = mapped_column(String(120), nullable=False)
    account_iban: Mapped[str | None] = mapped_column(String(34), nullable=True)
    booking_date: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    value_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(14,2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default='EUR', nullable=False)
    original_amount: Mapped[float | None] = mapped_column(Numeric(14,2), nullable=True)
    original_currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    category: Mapped[str] = mapped_column(String(80), default='Uncategorized', nullable=False)
    transfer_group: Mapped[str | None] = mapped_column(String(64), nullable=True)
    fingerprint: Mapped[str] = mapped_column(String(64), nullable=False)
    duplicate: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

class InvestmentImport(Base):
    __tablename__ = 'investment_imports'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), nullable=False)
    source: Mapped[str] = mapped_column(String(50), default='Intelinvest', nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

class InvestmentHolding(Base):
    __tablename__ = 'investment_holdings'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), nullable=False)
    import_id: Mapped[int] = mapped_column(ForeignKey('investment_imports.id'), nullable=False)
    ticker: Mapped[str | None] = mapped_column(String(40), nullable=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity: Mapped[float | None] = mapped_column(Numeric(20,8), nullable=True)
    price: Mapped[float | None] = mapped_column(Numeric(18,6), nullable=True)
    market_value: Mapped[float | None] = mapped_column(Numeric(18,2), nullable=True)
    currency: Mapped[str] = mapped_column(String(3), default='EUR', nullable=False)
    asset_type: Mapped[str | None] = mapped_column(String(80), nullable=True)
