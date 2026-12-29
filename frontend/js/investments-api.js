/* =========================================================
   Family Finance
   Investment portfolios: API and formatting
   ========================================================= */

async function requestPortfolios(path = "", options = {}) {
    const response = await apiFetch(`${API_BASE_URL}/investments/portfolios${path}`, options);
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(getApiErrorMessage(payload, "Could not load the portfolio."));
    }

    return payload;
}

function formatPortfolioMoney(value, currency, { signed = false, digits = 2 } = {}) {
    return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        signDisplay: signed ? "exceptZero" : "auto"
    }).format(value);
}

function formatPortfolioPercent(value, { signed = false } = {}) {
    return `${new Intl.NumberFormat(undefined, {
        maximumFractionDigits: 2,
        signDisplay: signed ? "exceptZero" : "auto"
    }).format(value)}%`;
}

function portfolioChangeClass(value) {
    return value > 0 ? "positive" : value < 0 ? "negative" : "";
}

function portfolioChange(value, percent, currency) {
    return `${formatPortfolioMoney(value, currency, { signed: true })} ` +
        `(${formatPortfolioPercent(percent, { signed: true })})`;
}

/* Dashboard summary: only shown once a portfolio is connected. */

async function loadInvestmentSummary() {
    const section = document.getElementById("investment-summary");

    if (!section) {
        return;
    }

    const render = portfolios => {
        section.hidden = portfolios.length === 0;
        document.getElementById("investment-summary-list").innerHTML = portfolios.map(portfolio => `
            <a class="investment-summary-row" href="investments.html">
                <span>${escapeHtml(portfolio.name)}</span>
                <span class="investment-summary-values">
                    <strong>${formatPortfolioMoney(portfolio.value, portfolio.currency)}</strong>
                    <small class="${portfolioChangeClass(portfolio.day_change)}">
                        ${portfolioChange(portfolio.day_change, portfolio.day_change_percent, portfolio.currency)} today
                    </small>
                </span>
            </a>
        `).join("");
    };

    try {
        const portfolios = await requestPortfolios();
        render(portfolios);

        if (portfolios.some(portfolio => portfolio.stale)) {
            render(await Promise.all(portfolios.map(portfolio => portfolio.stale
                ? requestPortfolios(`/${portfolio.id}/refresh`, { method: "POST" }).catch(() => portfolio)
                : portfolio
            )));
        }
    } catch (error) {
        console.error(error);
    }
}

document.addEventListener("DOMContentLoaded", loadInvestmentSummary);
