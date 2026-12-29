/* =========================================================
   Family Finance
   Portfolio history: a single-series line chart

   points: [["2026-12-29", 123.45], ...], oldest first
   ========================================================= */

function chartDate(date, options) {
    // Dates have no time; format in UTC so they never shift by a day.
    return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", ...options })
        .format(new Date(`${date}T00:00:00Z`));
}

function chartTicks(low, high, count) {
    const rough = (high - low) / count;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map(factor => factor * magnitude).find(value => value >= rough);
    const ticks = [];

    for (let index = Math.floor(low / step); index <= Math.ceil(high / step); index += 1) {
        ticks.push(index * step);
    }

    return ticks;
}

function drawLineChart(container, points, { label, currency }) {
    if (points.length < 2) {
        container.textContent = "Not enough history for this period yet.";
        return;
    }

    const width = Math.max(container.clientWidth, 260);
    const height = 230;
    const margin = { top: 12, right: 12, bottom: 26, left: 58 };
    const values = points.map(point => point[1]);
    const times = points.map(point => Date.parse(point[0]));
    let low = Math.min(...values);
    let high = Math.max(...values);

    if (low === high) {
        low -= 1;
        high += 1;
    }

    const ticks = chartTicks(low, high, 4);
    const [bottom, top] = [ticks[0], ticks[ticks.length - 1]];
    const right = width - margin.right;
    const base = height - margin.bottom;
    const x = time => margin.left + (time - times[0]) / (times[times.length - 1] - times[0]) * (right - margin.left);
    const y = value => base - (value - bottom) / (top - bottom) * (base - margin.top);
    const digits = ticks[1] - ticks[0] < 1 ? 2 : 0;

    const grid = ticks.map(tick => `
        <line class="${tick === 0 ? "chart-baseline" : "chart-grid"}" x1="${margin.left}" x2="${right}" y1="${y(tick)}" y2="${y(tick)}"/>
        <text x="${margin.left - 8}" y="${y(tick) + 4}" text-anchor="end">${escapeHtml(formatPortfolioMoney(tick, currency, { digits }))}</text>
    `).join("");

    const longRange = times[times.length - 1] - times[0] > 300 * 86400000;
    const labelCount = Math.max(2, Math.min(6, Math.floor((right - margin.left) / 80)));
    const dates = Array.from({ length: labelCount }, (_, index) => {
        const point = points[Math.round(index * (points.length - 1) / (labelCount - 1))];
        const anchor = index === 0 ? "start" : index === labelCount - 1 ? "end" : "middle";
        const text = chartDate(point[0], longRange
            ? { month: "short", year: "numeric" }
            : { day: "numeric", month: "short" });
        return `<text x="${x(Date.parse(point[0]))}" y="${height - 6}" text-anchor="${anchor}">${escapeHtml(text)}</text>`;
    }).join("");

    const path = points
        .map((point, index) => `${index ? "L" : "M"}${x(times[index]).toFixed(1)} ${y(point[1]).toFixed(1)}`)
        .join("");

    container.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" tabindex="0" role="img"
            aria-label="${escapeHtml(label)} from ${escapeHtml(chartDate(points[0][0], { dateStyle: "medium" }))} to ${escapeHtml(chartDate(points[points.length - 1][0], { dateStyle: "medium" }))}. Use the arrow keys to read values.">
            ${grid}${dates}
            <path class="chart-line" d="${path}"/>
            <g class="chart-cursor" visibility="hidden">
                <line class="chart-crosshair" y1="${margin.top}" y2="${base}"/>
                <circle r="4.5"/>
            </g>
        </svg>
        <div class="chart-tooltip" role="status" hidden><strong></strong><span></span></div>
    `;

    const svg = container.querySelector("svg");
    const cursor = container.querySelector(".chart-cursor");
    const tooltip = container.querySelector(".chart-tooltip");
    let selected = points.length - 1;

    const select = index => {
        selected = Math.max(0, Math.min(points.length - 1, index));
        const [date, value] = points[selected];
        const left = x(times[selected]);

        cursor.setAttribute("visibility", "visible");
        cursor.querySelector("line").setAttribute("x1", left);
        cursor.querySelector("line").setAttribute("x2", left);
        cursor.querySelector("circle").setAttribute("cx", left);
        cursor.querySelector("circle").setAttribute("cy", y(value));

        tooltip.querySelector("strong").textContent = formatPortfolioMoney(value, currency);
        tooltip.querySelector("span").textContent = chartDate(date, { dateStyle: "medium" });
        tooltip.hidden = false;
        const half = tooltip.offsetWidth / 2;
        tooltip.style.left = `${Math.max(half, Math.min(width - half, left))}px`;
    };

    const clear = () => {
        cursor.setAttribute("visibility", "hidden");
        tooltip.hidden = true;
    };

    const selectNearest = event => {
        const position = event.clientX - svg.getBoundingClientRect().left;
        const time = times[0] + (position - margin.left) / (right - margin.left) * (times[times.length - 1] - times[0]);
        let nearest = 0;
        times.forEach((candidate, index) => {
            if (Math.abs(candidate - time) < Math.abs(times[nearest] - time)) {
                nearest = index;
            }
        });
        select(nearest);
    };

    svg.addEventListener("pointerdown", selectNearest);
    svg.addEventListener("pointermove", selectNearest);
    svg.addEventListener("pointerleave", clear);
    svg.addEventListener("blur", clear);
    svg.addEventListener("keydown", event => {
        const step = { ArrowLeft: -1, ArrowRight: 1, Home: -points.length, End: points.length }[event.key];
        if (step) {
            event.preventDefault();
            select(selected + step);
        }
    });
}
