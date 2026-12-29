/* =========================================================
   Family Finance
   Investments page
   ========================================================= */

const CHART_RANGES = { "6M": 6, "1Y": 12, All: null };
const CHART_METRICS = { value: { label: "Value", column: 1 }, profit: { label: "Profit", column: 2 } };

function createChoiceButtons(name, choices, selected) {
    return `
        <div class="chart-choice" role="group" aria-label="${name}">
            ${choices.map(([value, label]) => `
                <button type="button" data-${name}="${value}" aria-pressed="${value === selected}">${label}</button>
            `).join("")}
        </div>
    `;
}

function portfolioHistory(portfolio, state) {
    const { column } = CHART_METRICS[state.metric];
    const months = CHART_RANGES[state.range];
    let history = portfolio.history;

    if (months && history.length) {
        const start = new Date(`${history[history.length - 1][0]}T00:00:00Z`);
        start.setUTCMonth(start.getUTCMonth() - months);
        const startDate = start.toISOString().slice(0, 10);
        history = history.filter(point => point[0] >= startDate);
    }

    return history.map(point => [point[0], point[column]]);
}

function monthlyHistoryRows(portfolio) {
    const lastOfMonth = new Map();
    portfolio.history.forEach(point => lastOfMonth.set(point[0].slice(0, 7), point));

    return [...lastOfMonth.values()].reverse().map(([date, value, profit]) => `
        <tr>
            <td>${escapeHtml(chartDate(date, { month: "short", year: "numeric" }))}</td>
            <td>${formatPortfolioMoney(value, portfolio.currency)}</td>
            <td>${formatPortfolioMoney(profit, portfolio.currency, { signed: true })}</td>
        </tr>
    `).join("");
}

function holdingMarkup(holding, currency) {
    const quantity = new Intl.NumberFormat(undefined, { maximumFractionDigits: 8 }).format(holding.quantity);

    return `
        <li class="holding">
            <div class="holding-main">
                <strong>${escapeHtml(holding.ticker || holding.name)}</strong>
                <small>${holding.ticker ? escapeHtml(holding.name) : ""}</small>
                <small>${quantity} × ${formatPortfolioMoney(holding.price, holding.price_currency)}</small>
            </div>
            <div class="holding-values">
                <strong>${formatPortfolioMoney(holding.value, currency)}</strong>
                <small class="${portfolioChangeClass(holding.profit)}">${portfolioChange(holding.profit, holding.profit_percent, currency)}</small>
                <small>${formatPortfolioPercent(holding.share_percent)} of portfolio</small>
            </div>
        </li>
    `;
}

function createPortfolioElement(portfolio, { refreshing = false, error = "", state } = {}) {
    const element = document.createElement("section");
    const view = state ?? { range: "1Y", metric: "value" };
    const { currency } = portfolio;

    element.className = "portfolio";
    element.view = view;
    element.innerHTML = `
        <div class="portfolio-heading">
            <h2>${escapeHtml(portfolio.name)}</h2>
            <button class="button secondary" type="button" data-refresh ${refreshing ? "disabled" : ""}>
                ${refreshing ? "Updating…" : "Refresh"}
            </button>
        </div>
        ${error ? `<p class="form-status error" role="alert">${escapeHtml(error)} Showing the last saved data.</p>` : ""}

        <div class="portfolio-total">${formatPortfolioMoney(portfolio.value, currency)}</div>
        <dl class="portfolio-stats">
            <div><dt>Today</dt><dd class="${portfolioChangeClass(portfolio.day_change)}">${portfolioChange(portfolio.day_change, portfolio.day_change_percent, currency)}</dd></div>
            <div><dt>Total profit</dt><dd class="${portfolioChangeClass(portfolio.profit)}">${portfolioChange(portfolio.profit, portfolio.profit_percent, currency)}</dd></div>
            <div><dt>Return per year</dt><dd class="${portfolioChangeClass(portfolio.year_yield_percent)}">${formatPortfolioPercent(portfolio.year_yield_percent, { signed: true })}</dd></div>
        </dl>

        <div class="chart-controls">
            ${createChoiceButtons("range", Object.keys(CHART_RANGES).map(range => [range, range]), view.range)}
            ${createChoiceButtons("metric", Object.entries(CHART_METRICS).map(([key, metric]) => [key, metric.label]), view.metric)}
        </div>
        <div class="chart"></div>
        <details class="chart-table">
            <summary>Show history as a table</summary>
            <table>
                <thead><tr><th>Month end</th><th>Value</th><th>Profit</th></tr></thead>
                <tbody>${monthlyHistoryRows(portfolio)}</tbody>
            </table>
        </details>

        <h3>Holdings</h3>
        <ul class="holdings">${portfolio.holdings.map(holding => holdingMarkup(holding, currency)).join("")
            || '<li class="holding">No open positions.</li>'}</ul>

        <p class="portfolio-source">
            Updated ${escapeHtml(new Date(portfolio.fetched_at).toLocaleString())} ·
            <a href="${escapeHtml(portfolio.url)}" target="_blank" rel="noopener">Open in IntelInvest</a> ·
            <button type="button" class="text-button" data-disconnect>Disconnect</button>
        </p>
    `;

    element.drawChart = () => drawLineChart(
        element.querySelector(".chart"),
        portfolioHistory(portfolio, view),
        { label: `${portfolio.name}: ${CHART_METRICS[view.metric].label}`, currency }
    );

    element.querySelector(".chart-controls").addEventListener("click", event => {
        const button = event.target.closest("button");
        if (!button) {
            return;
        }

        Object.assign(view, button.dataset);
        button.parentElement.querySelectorAll("button").forEach(option => {
            option.setAttribute("aria-pressed", String(option === button));
        });
        element.drawChart();
    });

    element.querySelector("[data-refresh]").addEventListener("click", () => {
        refreshPortfolioElement(element, portfolio);
    });
    element.querySelector("[data-disconnect]").addEventListener("click", () => disconnectPortfolio(portfolio));

    return element;
}

function replacePortfolioElement(current, portfolio, options) {
    const replacement = createPortfolioElement(portfolio, { ...options, state: current.view });
    current.replaceWith(replacement);
    replacement.drawChart();
    return replacement;
}

async function refreshPortfolioElement(element, portfolio) {
    const loading = replacePortfolioElement(element, portfolio, { refreshing: true });

    try {
        const updated = await requestPortfolios(`/${portfolio.id}/refresh`, { method: "POST" });
        replacePortfolioElement(loading, updated);
    } catch (error) {
        console.error(error);
        replacePortfolioElement(loading, portfolio, { error: error.message });
    }
}

async function disconnectPortfolio(portfolio) {
    const confirmed = await showConfirmationDialog({
        title: "Disconnect portfolio?",
        message: `“${portfolio.name}” will be removed from this app. Nothing changes in IntelInvest.`,
        confirmText: "Disconnect"
    });

    if (!confirmed) {
        return;
    }

    try {
        await requestPortfolios(`/${portfolio.id}`, { method: "DELETE" });
        await loadPortfolios();
    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}

async function loadPortfolios() {
    const list = document.getElementById("portfolio-list");

    try {
        const portfolios = await requestPortfolios();
        document.getElementById("connect-portfolio").open = portfolios.length === 0;
        list.replaceChildren();

        portfolios.forEach(portfolio => {
            const element = createPortfolioElement(portfolio);
            list.append(element);
            element.drawChart();

            if (portfolio.stale) {
                refreshPortfolioElement(element, portfolio);
            }
        });
    } catch (error) {
        console.error(error);
        list.textContent = error.message;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("connect-portfolio-form");
    const errorElement = document.getElementById("connect-portfolio-error");

    form.addEventListener("submit", async event => {
        event.preventDefault();
        const button = form.querySelector("button");
        errorElement.hidden = true;
        button.disabled = true;
        button.textContent = "Connecting…";

        try {
            await requestPortfolios("", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ link: document.getElementById("portfolio-link").value })
            });
            form.reset();
            await loadPortfolios();
        } catch (error) {
            console.error(error);
            errorElement.textContent = error.message;
            errorElement.hidden = false;
        } finally {
            button.disabled = false;
            button.textContent = "Connect";
        }
    });

    let resizeTimer;
    let lastWidth = window.innerWidth;
    window.addEventListener("resize", () => {
        // Phones also fire this when the address bar hides; only width matters.
        if (window.innerWidth === lastWidth) {
            return;
        }
        lastWidth = window.innerWidth;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            document.querySelectorAll(".portfolio").forEach(element => element.drawChart());
        }, 150);
    });

    loadPortfolios();
});
