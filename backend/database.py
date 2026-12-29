from sqlalchemy import create_engine
from models.base import Base
from sqlalchemy.orm import sessionmaker, Session as SQLAlchemySession


from models.user import User
from models.account import Account
from models.workspace import Workspace
from models.workspace_member import WorkspaceMember
from models.transaction import Transaction
from models.settlement import Settlement, SettlementItem
from models.imports import BankImport, BankRecord, InvestmentImport, InvestmentHolding
from models.investments import InvestmentPortfolio
from pathlib import Path
import os

# FAMILY_FINANCE_DB lets tests use a separate database.
DATABASE_PATH = Path(
    os.environ.get("FAMILY_FINANCE_DB")
    or Path(__file__).resolve().parent / "finance.db"
)

engine = create_engine(
    f"sqlite:///{DATABASE_PATH.as_posix()}",
    connect_args={"check_same_thread": False}
)

Base.metadata.create_all(engine)
Session = sessionmaker(bind=engine)


def get_db():
    db = Session()
    try:
        yield db
    finally:
        db.close()
