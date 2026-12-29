from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from api.main import app
from database import Session
from models.investments import InvestmentPortfolio
from models.user import Role, User
from services import intelinvest_service as intelinvest

LINK = "https://intelinvest.ru/public/portfolio/42/"


def row(ticker, quantity, cost):
    return {
        "assetType": "STOCK", "share": {"ticker": ticker, "shortname": f"{ticker} fund"},
        "quantity": quantity, "currPrice": "USD 10.00", "currCost": cost,
        "profit": "USD -5.004", "rateProfitPercent": "-2.50",
    }


INFO = {"name": "Test"}
OVERVIEW = {
    "dashboardData": {
        "currentCost": "USD 400.00", "profit": "USD 100.00", "percentProfit": "33.33",
        "yearYield": "9.97", "dailyChanges": "USD -1.20", "dailyChangesPercent": "-0.30",
    },
    "rows": [row("SMALL", "10", "USD 100.00"), row("SOLD", "0", "USD 0"), row("BIG", "30.5", "USD 300.00")],
}
CHART = {"lineChartData": [{"date": "2026-12-29", "amount": "USD 399.999", "totalProfit": "USD 99.5"}]}


@pytest.mark.parametrize("link", [LINK, "intelinvest.ru/public/portfolio/42", "42", f" {LINK}?tab=1 "])
def test_accepts_portfolio_links(link):
    assert intelinvest.parse_portfolio_id(link) == 42


@pytest.mark.parametrize("link", ["https://example.com/public/portfolio/42/", "https://intelinvest.ru/", "42/../1",
                                  "https://intelinvest.ru.example.com/public/portfolio/42/"])
def test_rejects_other_links(link):
    with pytest.raises(ValueError):
        intelinvest.parse_portfolio_id(link)


def test_snapshot_keeps_open_positions_largest_first():
    snapshot = intelinvest.build_snapshot(INFO, OVERVIEW, CHART)
    assert (snapshot["value"], snapshot["currency"], snapshot["day_change"]) == (400, "USD", -1.2)
    assert [(h["ticker"], h["share_percent"]) for h in snapshot["holdings"]] == [("BIG", 75), ("SMALL", 25)]
    assert snapshot["holdings"][0]["profit"] == -5
    assert snapshot["history"] == [["2026-12-29", 400, 99.5]]


def test_hidden_or_changed_data_gives_a_clear_error():
    with pytest.raises(intelinvest.IntelinvestError):
        intelinvest.build_snapshot(INFO, {"dashboardData": {"currentCost": None}, "rows": []}, CHART)


@pytest.fixture
def clients():
    with Session() as db:
        db.query(InvestmentPortfolio).delete()
        db.query(User).delete()
        for name in ("a", "b"):
            db.add(User(name=name, login=name, password_hash="password", created_at=datetime.now(), role=Role.USER))
        db.commit()
    result = []
    for name in ("a", "b"):
        client = TestClient(app)
        assert client.post("/auth/login", json={"login": name, "password": "password"}).status_code == 200
        result.append(client)
    return result


def test_portfolio_lifecycle(clients, monkeypatch):
    calls = []

    def fetch(external_id):
        calls.append(external_id)
        return intelinvest.build_snapshot(INFO, OVERVIEW, CHART)

    monkeypatch.setattr(intelinvest, "fetch_portfolio", fetch)
    owner, other = clients
    url = "/investments/portfolios"
    added = owner.post(url, json={"link": LINK})
    item = f"{url}/{added.json()['id']}"
    assert added.status_code == 200 and added.json()["value"] == 400 and not added.json()["stale"]
    assert owner.post(url, json={"link": LINK}).status_code == 400

    # Private to the user who connected it.
    assert other.get(url).json() == []
    assert other.post(f"{item}/refresh").status_code == other.delete(item).status_code == 404

    # A repeated refresh does not reach IntelInvest again.
    assert owner.post(f"{item}/refresh").status_code == 200
    assert calls == [42]

    # If IntelInvest fails, the last data stays available and is marked stale.
    with Session() as db:
        db.query(InvestmentPortfolio).update({"fetched_at": datetime.now() - timedelta(hours=2)})
        db.commit()

    def fail(_):
        raise intelinvest.IntelinvestError("down")

    monkeypatch.setattr(intelinvest, "fetch_portfolio", fail)
    assert owner.post(f"{item}/refresh").json() == {"detail": "down"}
    stored = owner.get(url).json()[0]
    assert stored["stale"] and stored["value"] == 400

    assert owner.delete(item).status_code == 200
    assert owner.get(url).json() == []
