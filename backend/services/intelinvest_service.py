"""Reads public IntelInvest portfolios.

This uses the same JSON addresses as IntelInvest's public portfolio page. They
are not a documented API and may change, so everything that depends on their
format is kept in this file.
"""

import json
import re
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal, InvalidOperation

API_URL = "https://intelinvest.ru/api/public"
TIMEOUT_SECONDS = 20
MAX_RESPONSE_BYTES = 30 * 1024 * 1024

_LINK_PATTERN = re.compile(
    r"(?:(?:https?://)?(?:www\.)?intelinvest\.ru/public/portfolio/)?(\d{1,12})/?(?:[?#].*)?",
    re.IGNORECASE,
)


class IntelinvestError(Exception):
    """The portfolio could not be read. The message is meant for the user."""


def parse_portfolio_id(link: str) -> int:
    match = _LINK_PATTERN.fullmatch(link.strip())
    if not match:
        raise ValueError(
            "Paste the link of a public IntelInvest portfolio, for example "
            "https://intelinvest.ru/public/portfolio/123456/"
        )
    return int(match.group(1))


def _get_json(path: str):
    request = urllib.request.Request(
        f"{API_URL}/{path}",
        headers={"User-Agent": "family-finance/0.1", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            body = response.read(MAX_RESPONSE_BYTES + 1)
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403, 404):
            raise IntelinvestError("IntelInvest has no public portfolio at this link.") from exc
        raise IntelinvestError(f"IntelInvest answered with an error ({exc.code}). Try again later.") from exc
    except OSError as exc:  # includes URLError and timeouts
        raise IntelinvestError("IntelInvest could not be reached. Try again later.") from exc

    if len(body) > MAX_RESPONSE_BYTES:
        raise IntelinvestError("IntelInvest returned more data than expected.")
    try:
        return json.loads(body)
    except ValueError as exc:
        raise IntelinvestError("IntelInvest returned data in an unexpected format.") from exc


def _money(value: str) -> float:
    """'USD 5201.46' -> 5201.46"""
    return float(round(Decimal(value.split(" ", 1)[1]), 2))


def _holding(row: dict, total: float) -> dict:
    share = row.get("share") or {}
    asset = row.get("asset") or {}
    value = _money(row["currCost"])
    return {
        "ticker": share.get("ticker"),
        "name": share.get("shortname") or share.get("name") or asset.get("name") or row["assetType"].title(),
        "quantity": float(row["quantity"]),
        "price": _money(row["currPrice"]),
        "price_currency": row["currPrice"].split(" ", 1)[0],
        "value": value,
        "share_percent": round(value / total * 100, 1) if total else 0,
        "profit": _money(row["profit"]),
        "profit_percent": float(row["rateProfitPercent"]),
    }


def build_snapshot(info: dict, overview: dict, chart: dict) -> dict:
    """Reduce IntelInvest's responses to the values this application shows."""
    try:
        summary = overview["dashboardData"]
        total = _money(summary["currentCost"])
        holdings = [
            _holding(row, total)
            for row in overview["rows"]
            if row.get("quantity") and Decimal(row["quantity"]) != 0
        ]
        return {
            "name": info["name"],
            "currency": summary["currentCost"].split(" ", 1)[0],
            "value": total,
            "profit": _money(summary["profit"]),
            "profit_percent": float(summary["percentProfit"]),
            "year_yield_percent": float(summary["yearYield"]),
            "day_change": _money(summary["dailyChanges"]),
            "day_change_percent": float(summary["dailyChangesPercent"]),
            "holdings": sorted(holdings, key=lambda item: item["value"], reverse=True),
            # [date, value, profit] per day, oldest first
            "history": [
                [point["date"], _money(point["amount"]), _money(point["totalProfit"])]
                for point in chart.get("lineChartData") or []
            ],
        }
    except (KeyError, TypeError, AttributeError, IndexError, ValueError, InvalidOperation) as exc:
        raise IntelinvestError(
            "This portfolio's data could not be read. Its owner may be hiding the "
            "values, or IntelInvest may have changed its format."
        ) from exc


def fetch_portfolio(external_id: int) -> dict:
    paths = (
        f"portfolio-info/{external_id}",
        f"portfolios/{external_id}/overview",
        f"portfolios/{external_id}/cost-chart",
    )
    with ThreadPoolExecutor(max_workers=len(paths)) as pool:
        return build_snapshot(*pool.map(_get_json, paths))
