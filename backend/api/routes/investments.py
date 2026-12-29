import json
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.auth_utils import get_current_user
from database import get_db
from models.investments import InvestmentPortfolio
from models.user import User
from services import intelinvest_service as intelinvest

router = APIRouter(prefix="/investments", tags=["investments"])

STALE_AFTER = timedelta(hours=1)
MIN_REFRESH_INTERVAL = timedelta(minutes=1)


class PortfolioLink(BaseModel):
    link: str = Field(min_length=1, max_length=300)


def portfolio_to_response(portfolio: InvestmentPortfolio) -> dict:
    return {
        **json.loads(portfolio.snapshot),
        "id": portfolio.id,
        "url": f"https://intelinvest.ru/public/portfolio/{portfolio.external_id}/",
        "fetched_at": portfolio.fetched_at,
        "stale": datetime.now() - portfolio.fetched_at > STALE_AFTER,
    }


def get_own_portfolio(portfolio_id: int, db: Session, user: User) -> InvestmentPortfolio:
    portfolio = db.get(InvestmentPortfolio, portfolio_id)
    if portfolio is None or portfolio.user_id != user.id:
        raise HTTPException(status_code=404, detail="Portfolio not found.")
    return portfolio


def update_from_source(portfolio: InvestmentPortfolio) -> None:
    try:
        snapshot = intelinvest.fetch_portfolio(portfolio.external_id)
    except intelinvest.IntelinvestError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    portfolio.name = snapshot["name"][:255]
    portfolio.snapshot = json.dumps(snapshot, ensure_ascii=False)
    portfolio.fetched_at = datetime.now()


@router.get("/portfolios")
def list_portfolios(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Return the stored data immediately; clients refresh what is stale."""
    portfolios = db.scalars(
        select(InvestmentPortfolio)
        .where(InvestmentPortfolio.user_id == user.id)
        .order_by(InvestmentPortfolio.id)
    )
    return [portfolio_to_response(portfolio) for portfolio in portfolios]


@router.post("/portfolios")
def add_portfolio(data: PortfolioLink, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    try:
        external_id = intelinvest.parse_portfolio_id(data.link)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    existing = db.scalar(select(InvestmentPortfolio).where(
        InvestmentPortfolio.user_id == user.id,
        InvestmentPortfolio.external_id == external_id,
    ))
    if existing:
        raise HTTPException(status_code=400, detail="This portfolio is already connected.")

    portfolio = InvestmentPortfolio(user_id=user.id, external_id=external_id)
    update_from_source(portfolio)
    db.add(portfolio)
    db.commit()
    return portfolio_to_response(portfolio)


@router.post("/portfolios/{portfolio_id}/refresh")
def refresh_portfolio(portfolio_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    portfolio = get_own_portfolio(portfolio_id, db, user)
    if datetime.now() - portfolio.fetched_at > MIN_REFRESH_INTERVAL:
        update_from_source(portfolio)
        db.commit()
    return portfolio_to_response(portfolio)


@router.delete("/portfolios/{portfolio_id}")
def remove_portfolio(portfolio_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.delete(get_own_portfolio(portfolio_id, db, user))
    db.commit()
    return {"message": "Portfolio removed."}
