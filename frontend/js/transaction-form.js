/* =========================================================
   Family Finance
   New-transaction dialog

   Shared by every page: the dialog is created here, so pages only
   need to load this script. Open it with openTransactionDialog().
   ========================================================= */

const TRANSACTION_KINDS = {
    shared_payment: { label: "Split", hint: "One person paid, everyone selected shares the cost." },
    direct_transfer: { label: "For someone", hint: "You paid for, or gave money to, one other person." },
    expense: { label: "Just me", hint: "Your own expense. It doesn't create any debt." }
};

const transactionFormState = {
    kind: "shared_payment",
    customShares: false,
    membersRequest: 0,
};

function transactionFormElement(id) {
    return document.getElementById(id);
}

function transactionStorageKey(name) {
    return `family-finance:${CURRENT_USER_ID}:${name}`;
}

function rememberTransactionChoice(name, value) {
    try {
        localStorage.setItem(transactionStorageKey(name), String(value));
    } catch (error) {
        // Storage can be unavailable in private mode; defaults still work.
    }
}

function recallTransactionChoice(name) {
    try {
        return localStorage.getItem(transactionStorageKey(name));
    } catch (error) {
        return null;
    }
}

// Accepts both "12.50" and "12,50", as phone keyboards differ by language.
function parseAmountInput(value) {
    const normalized = String(value).replace(/\s/g, "").replace(",", ".");
    return /^(\d+\.?\d*|\.\d+)$/.test(normalized) ? Number(normalized) : NaN;
}

// Splits whole cents by weight, so the parts always add up to the total.
function splitCents(totalCents, weights) {
    const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
    const exact = weights.map(weight => totalCents * weight / weightSum);
    const parts = exact.map(value => Math.floor(value + 1e-9));
    const remaining = totalCents - parts.reduce((sum, part) => sum + part, 0);

    exact
        .map((value, index) => ({ index, fraction: value - parts[index] }))
        .sort((a, b) => b.fraction - a.fraction || a.index - b.index)
        .slice(0, remaining)
        .forEach(item => { parts[item.index] += 1; });

    return parts;
}

function setSelectOptions(select, options, emptyLabel) {
    select.replaceChildren();

    if (emptyLabel) {
        select.add(new Option(emptyLabel, ""));
    }

    options.forEach(option => select.add(new Option(option.label, option.value)));
}

function createTransactionDialog() {
    if (transactionFormElement("new-transaction-form")) {
        return;
    }

    const kindButtons = Object.entries(TRANSACTION_KINDS).map(([kind, config]) => `
        <button type="button" class="kind-button" data-kind="${kind}" aria-pressed="false">
            ${config.label}
        </button>
    `).join("");

    document.body.insertAdjacentHTML("beforeend", `
        <dialog class="modal-dialog transaction-dialog" id="new-transaction-form" aria-labelledby="new-transaction-title">
            <form id="transaction-form" novalidate>
                <div class="modal-header">
                    <h2 id="new-transaction-title">New transaction</h2>
                    <button class="modal-close-button" type="button" data-close-transaction aria-label="Close dialog">×</button>
                </div>

                <div class="modal-body transaction-form-body">
                    <div class="amount-row">
                        <div class="modal-field">
                            <label for="new-transaction-amount">Amount</label>
                            <input id="new-transaction-amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00">
                        </div>
                        <div class="modal-field">
                            <label for="new-transaction-currency">Currency</label>
                            <select id="new-transaction-currency">
                                <option value="EUR">EUR</option>
                                <option value="USD">USD</option>
                                <option value="RUB">RUB</option>
                            </select>
                        </div>
                    </div>

                    <div class="modal-field">
                        <label for="new-transaction-description">What was it?</label>
                        <input id="new-transaction-description" type="text" maxlength="255" autocomplete="off" placeholder="e.g. Dinner">
                    </div>

                    <div class="modal-field">
                        <div class="kind-switch" role="group" aria-label="Who is it for?">${kindButtons}</div>
                        <p class="field-hint" id="transaction-kind-hint"></p>
                    </div>

                    <div class="modal-field" id="transaction-recipient-field">
                        <label for="new-transaction-recipient-member">Who for</label>
                        <select id="new-transaction-recipient-member"></select>
                    </div>

                    <div class="modal-field" id="transaction-split-field">
                        <div class="split-heading">
                            <span class="field-label">Split between</span>
                            <button type="button" class="text-button" id="toggle-custom-shares"></button>
                        </div>
                        <div class="split-members" id="new-transaction-recipient-members"></div>
                    </div>

                    <div class="modal-field">
                        <label for="new-transaction-workspace">Workspace</label>
                        <select id="new-transaction-workspace"></select>
                    </div>

                    <details class="more-options">
                        <summary id="transaction-options-summary">Paid by you</summary>
                        <div class="modal-field">
                            <label for="new-transaction-payer-member">Paid by</label>
                            <select id="new-transaction-payer-member"></select>
                        </div>
                        <div class="modal-field" id="transaction-account-field">
                            <label for="new-transaction-source-account">From account</label>
                            <select id="new-transaction-source-account"></select>
                        </div>
                    </details>

                    <p class="modal-form-error" id="transaction-form-error" role="alert" hidden></p>
                </div>

                <div class="modal-footer">
                    <button class="button secondary" type="button" data-close-transaction>Cancel</button>
                    <button class="button primary" type="submit" id="create-transaction-button">Add transaction</button>
                </div>
            </form>
        </dialog>
    `);
}

function showTransactionFormError(message) {
    const error = transactionFormElement("transaction-form-error");
    error.textContent = message;
    error.hidden = !message;

    if (message) {
        error.scrollIntoView({ block: "nearest" });
    }
}

function selectedTransactionMember(selectId) {
    const memberId = Number(transactionFormElement(selectId).value);
    return transactionMembers.find(member => member.id === memberId);
}

function currentTransactionMember() {
    return transactionMembers.find(member => member.user_id === CURRENT_USER_ID);
}

function updateRecipientOptions() {
    const select = transactionFormElement("new-transaction-recipient-member");
    const payerId = Number(transactionFormElement("new-transaction-payer-member").value);
    const previous = select.value;
    const candidates = transactionMembers.filter(member => member.id !== payerId);

    setSelectOptions(
        select,
        candidates.map(member => ({ value: member.id, label: member.name })),
        candidates.length === 1 ? null : "Select person..."
    );

    if (candidates.some(member => String(member.id) === previous)) {
        select.value = previous;
    }
}

function updatePayerDetails() {
    const payer = selectedTransactionMember("new-transaction-payer-member");
    const paidByMe = payer?.user_id === CURRENT_USER_ID;

    transactionFormElement("transaction-options-summary").textContent =
        `Paid by ${paidByMe ? "you" : payer?.name ?? "..."}`;

    // Shared payments have no account in the API, and other people's
    // accounts are private.
    transactionFormElement("transaction-account-field").hidden =
        transactionFormState.kind === "shared_payment" || !paidByMe;

    updateRecipientOptions();
}

function renderSplitMembers() {
    const container = transactionFormElement("new-transaction-recipient-members");
    container.replaceChildren();

    transactionMembers.forEach(member => {
        const row = document.createElement("div");
        row.className = "split-member";

        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "transaction-recipients";
        checkbox.value = member.id;
        checkbox.checked = true;

        const name = document.createElement("span");
        name.textContent = member.name;
        label.append(checkbox, name);

        const percent = document.createElement("input");
        percent.type = "text";
        percent.inputMode = "decimal";
        percent.className = "split-percent";
        percent.setAttribute("aria-label", `${member.name}'s share in percent`);

        const amount = document.createElement("span");
        amount.className = "split-amount";

        row.append(label, percent, amount);
        container.append(row);
    });

    fillEqualPercentages();
    updateSplitPreview();
}

function getSplitRows() {
    return Array.from(document.querySelectorAll(".split-member")).map(row => ({
        row,
        checkbox: row.querySelector('input[type="checkbox"]'),
        percent: row.querySelector(".split-percent"),
        amount: row.querySelector(".split-amount")
    }));
}

function fillEqualPercentages() {
    const selected = getSplitRows().filter(item => item.checkbox.checked);

    if (selected.length) {
        // Work in hundredths of a percent so the shown values total 100.
        const parts = splitCents(10000, selected.map(() => 1));
        selected.forEach((item, index) => {
            item.percent.value = String(parts[index] / 100);
        });
    }
}

// Returns { memberIds, parts } in cents, or { error }.
function calculateSplit(amount) {
    const selected = getSplitRows().filter(item => item.checkbox.checked);

    if (!selected.length) {
        return { error: "Select at least one person to split with." };
    }

    let weights = selected.map(() => 1);

    if (transactionFormState.customShares) {
        weights = selected.map(item => parseAmountInput(item.percent.value));

        if (weights.some(weight => !(weight > 0))) {
            return { error: "Every selected person needs a share above 0%." };
        }

        const total = weights.reduce((sum, weight) => sum + weight, 0);
        if (Math.abs(total - 100) > 0.011) {
            return { error: `Shares must add up to 100%. They add up to ${Number(total.toFixed(2))}%.` };
        }
    }

    const parts = splitCents(Math.round(amount * 100), weights);

    if (parts.some(part => part === 0)) {
        return { error: "This amount is too small to split between everyone selected." };
    }

    return {
        memberIds: selected.map(item => Number(item.checkbox.value)),
        parts
    };
}

function updateSplitPreview() {
    const amount = parseAmountInput(transactionFormElement("new-transaction-amount").value);
    const split = amount > 0 ? calculateSplit(amount) : { error: "" };

    getSplitRows().forEach(item => {
        item.percent.hidden = !transactionFormState.customShares || !item.checkbox.checked;
        const index = split.memberIds?.indexOf(Number(item.checkbox.value)) ?? -1;
        item.amount.textContent = index >= 0 ? (split.parts[index] / 100).toFixed(2) : "";
    });

    transactionFormElement("toggle-custom-shares").textContent =
        transactionFormState.customShares ? "Split equally" : "Custom shares";
}

function setTransactionKind(kind) {
    transactionFormState.kind = kind;

    document.querySelectorAll(".kind-button").forEach(button => {
        button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
    });

    transactionFormElement("transaction-kind-hint").textContent = TRANSACTION_KINDS[kind].hint;
    transactionFormElement("transaction-recipient-field").hidden = kind !== "direct_transfer";
    transactionFormElement("transaction-split-field").hidden = kind !== "shared_payment";
    updatePayerDetails();
}

async function loadTransactionMembers(workspaceId) {
    const request = ++transactionFormState.membersRequest;
    const submitButton = transactionFormElement("create-transaction-button");
    let members = [];

    submitButton.disabled = true;

    try {
        if (workspaceId) {
            const response = await apiFetch(
                `${API_BASE_URL}/workspaces/${workspaceId}/members?user_id=${CURRENT_USER_ID}`
            );

            if (!response.ok) {
                throw new Error("Could not load the workspace members.");
            }

            members = (await response.json()).filter(member => member.active);
        }
    } catch (error) {
        console.error(error);
        if (request === transactionFormState.membersRequest) {
            showTransactionFormError(error.message);
        }
    }

    // A newer workspace choice has replaced this one.
    if (request !== transactionFormState.membersRequest) {
        return;
    }

    transactionMembers = members;
    submitButton.disabled = false;

    const payerSelect = transactionFormElement("new-transaction-payer-member");
    const me = currentTransactionMember();

    setSelectOptions(payerSelect, members.map(member => ({
        value: member.id,
        label: member.user_id === CURRENT_USER_ID ? `${member.name} (you)` : member.name
    })));

    if (me) {
        payerSelect.value = me.id;
    }

    // The API only lets workspace admins record payments made by others.
    payerSelect.disabled = me?.permission !== "admin";

    renderSplitMembers();

    if (members.length === 1) {
        setTransactionKind("expense");
    } else {
        setTransactionKind(transactionFormState.kind);
    }
}

async function loadTransactionFormChoices() {
    const [workspaces, accounts] = await Promise.all([
        loadUserWorkspaces(),
        loadUserAccounts()
    ]);
    const workspaceSelect = transactionFormElement("new-transaction-workspace");
    const preferred = [
        new URLSearchParams(window.location.search).get("workspace_id"),
        workspaceSelect.value,
        recallTransactionChoice("workspace")
    ];

    setSelectOptions(
        workspaceSelect,
        workspaces.map(workspace => ({ value: workspace.id, label: workspace.name }))
    );

    const initial = preferred.find(id =>
        workspaces.some(workspace => String(workspace.id) === id)
    );
    if (initial) {
        workspaceSelect.value = initial;
    }

    setSelectOptions(
        transactionFormElement("new-transaction-source-account"),
        accounts
            .filter(account => account.active)
            .map(account => ({ value: account.id, label: `${account.name} (${account.currency})` })),
        "No account"
    );

    if (!workspaces.length) {
        showTransactionFormError("Create a workspace first, then add transactions to it.");
    }

    await loadTransactionMembers(workspaceSelect.value);
}

async function openTransactionDialog() {
    const dialog = transactionFormElement("new-transaction-form");

    if (!dialog || dialog.open) {
        return;
    }

    if (!await AUTH_READY) {
        return;
    }

    transactionFormElement("transaction-form").reset();
    showTransactionFormError("");
    transactionFormState.customShares = false;

    const currency = recallTransactionChoice("currency");
    if (["EUR", "USD", "RUB"].includes(currency)) {
        transactionFormElement("new-transaction-currency").value = currency;
    }

    setTransactionKind("shared_payment");
    dialog.showModal();
    transactionFormElement("new-transaction-amount").focus();
    await loadTransactionFormChoices();
}

function buildTransactionRequest() {
    const amount = parseAmountInput(transactionFormElement("new-transaction-amount").value);
    const workspaceId = Number(transactionFormElement("new-transaction-workspace").value);
    const payer = selectedTransactionMember("new-transaction-payer-member");
    const description = transactionFormElement("new-transaction-description").value.trim();
    const accountId = transactionFormElement("transaction-account-field").hidden
        ? null
        : Number(transactionFormElement("new-transaction-source-account").value) || null;

    if (!(amount >= 0.01)) {
        throw new Error("Enter an amount, for example 12.50.");
    }
    if (!workspaceId) {
        throw new Error("Select a workspace.");
    }
    if (!payer) {
        throw new Error("Select who paid.");
    }

    const cents = Math.round(amount * 100);
    const common = {
        workspace_id: workspaceId,
        value: cents / 100,
        currency: transactionFormElement("new-transaction-currency").value
    };

    if (transactionFormState.kind === "shared_payment") {
        const split = calculateSplit(amount);
        if (split.error) {
            throw new Error(split.error);
        }

        return {
            ...common,
            payer_id: payer.id,
            description,
            recipients: split.memberIds,
            shares: split.parts.map(part => part / cents)
        };
    }

    if (transactionFormState.kind === "direct_transfer") {
        const recipient = selectedTransactionMember("new-transaction-recipient-member");
        if (!recipient) {
            throw new Error("Select who it was for.");
        }

        return {
            ...common,
            payer_member_id: payer.id,
            recipient_member_id: recipient.id,
            payer_acc_id: accountId,
            recipient_acc_id: null,
            description: description || null
        };
    }

    return {
        ...common,
        member_id: payer.id,
        payer_acc_id: accountId,
        recipient_acc_id: null,
        description: description || null
    };
}

async function submitTransactionForm(event) {
    event.preventDefault();

    const submitButton = transactionFormElement("create-transaction-button");
    if (submitButton.disabled) {
        return;
    }

    showTransactionFormError("");
    submitButton.disabled = true;

    try {
        const body = buildTransactionRequest();
        await createTransaction(transactionFormState.kind, body);
        rememberTransactionChoice("workspace", body.workspace_id);
        rememberTransactionChoice("currency", body.currency);
    } catch (error) {
        console.error(error);
        showTransactionFormError(error.message || "Failed to create transaction.");
        return;
    } finally {
        submitButton.disabled = false;
    }

    transactionFormElement("new-transaction-form").close();
    await refreshCurrentPage();
}

document.addEventListener("DOMContentLoaded", () => {
    createTransactionDialog();

    const dialog = transactionFormElement("new-transaction-form");

    document.querySelectorAll(
        "#new-transaction-button, #add-transaction-link, #mobile-add-transaction"
    ).forEach(trigger => trigger.addEventListener("click", event => {
        event.preventDefault();
        openTransactionDialog();
    }));

    dialog.querySelectorAll("[data-close-transaction]").forEach(button => {
        button.addEventListener("click", () => dialog.close());
    });
    dialog.addEventListener("click", event => {
        if (event.target === dialog) {
            dialog.close();
        }
    });

    dialog.querySelectorAll(".kind-button").forEach(button => {
        button.addEventListener("click", () => setTransactionKind(button.dataset.kind));
    });

    transactionFormElement("new-transaction-workspace").addEventListener("change", event => {
        showTransactionFormError("");
        loadTransactionMembers(event.target.value);
    });
    transactionFormElement("new-transaction-payer-member").addEventListener("change", updatePayerDetails);
    transactionFormElement("new-transaction-amount").addEventListener("input", updateSplitPreview);

    transactionFormElement("new-transaction-recipient-members").addEventListener("input", event => {
        if (event.target.type === "checkbox") {
            fillEqualPercentages();
        }
        updateSplitPreview();
    });
    transactionFormElement("toggle-custom-shares").addEventListener("click", () => {
        transactionFormState.customShares = !transactionFormState.customShares;
        fillEqualPercentages();
        updateSplitPreview();
    });

    transactionFormElement("transaction-form").addEventListener("submit", submitTransactionForm);
});
