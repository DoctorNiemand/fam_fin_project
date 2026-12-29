from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from models.base import Base


class InvestmentPortfolio(Base):
    """A public IntelInvest portfolio that a user follows, with its latest data."""
    __tablename__ = "investment_portfolios"
    __table_args__ = (UniqueConstraint("user_id", "external_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    external_id: Mapped[int] = mapped_column(nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    snapshot: Mapped[str] = mapped_column(Text, nullable=False)  # JSON, see intelinvest_service
    fetched_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
