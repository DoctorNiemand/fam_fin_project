/* =========================================================
   Family Finance
   Transaction rendering
   ========================================================= */

function sortTransactions(transactions) {
    return [...transactions].sort((a, b) => {
        let valueA;
        let valueB;

        switch (currentSort.column) {
            case "created_at":
                valueA = new Date(a.created_at);
                valueB = new Date(b.created_at);
                break;

            case "description":
                valueA = a.description ?? "";
                valueB = b.description ?? "";
                break;

            case "workspace":
                valueA = a.workspace_name ?? "";
                valueB = b.workspace_name ?? "";
                break;

            case "type":
                valueA = a.type ?? "";
                valueB = b.type ?? "";
                break;

            case "paid_by":
                valueA = a.paid_by?.name ?? "";
                valueB = b.paid_by?.name ?? "";
                break;

            case "amount":
                valueA = Number(a.amount);
                valueB = Number(b.amount);
                break;

            default:
                return 0;
        }

        let result;

        if (
            typeof valueA === "number" &&
            typeof valueB === "number"
        ) {
            result = valueA - valueB;
        } else if (
            valueA instanceof Date &&
            valueB instanceof Date
        ) {
            result = valueA - valueB;
        } else {
            result = String(valueA).localeCompare(
                String(valueB)
            );
        }

        return currentSort.direction === "asc"
            ? result
            : -result;
    });
}

function setupTransactionSorting(transactionTable) {
    const sortButtons = document.querySelectorAll(".sort-button");

    sortButtons.forEach(button => {
        button.addEventListener("click", () => {
            const column = button.dataset.column;

            if (!column) {
                return;
            }

            if (currentSort.column === column) {
                currentSort.direction =
                    currentSort.direction === "asc"
                        ? "desc"
                        : "asc";
            } else {
                currentSort.column = column;
                currentSort.direction = "asc";
            }


            if (transactionTable) {
                renderTransactions(
                    transactionTable,
                    getVisibleTransactions()
                );
                updateSortIndicators();
            }
        });
    });
    updateSortIndicators();
}

function updateSortIndicators() {
    const sortButtons = document.querySelectorAll(".sort-button");

    sortButtons.forEach(button => {
        const arrow = button.querySelector("span");

        if (!arrow) {
            return;
        }

        if (button.dataset.column === currentSort.column) {
            arrow.textContent =
                currentSort.direction === "asc"
                    ? "↑"
                    : "↓";
        } else {
            arrow.textContent = "";
        }
    });
}

function toggleTransaction(transactionElement) {
    transactionElement.classList.toggle("expanded");
}

function groupTransactionsByOperation(transactions) {
    const groups = new Map();

    transactions.forEach(transaction => {
        const key = transaction.operation_id ?? `transaction-${transaction.id}`;

        if (!groups.has(key)) {
            groups.set(key, []);
        }

        groups.get(key).push(transaction);
    });

    return Array.from(groups.values());
}

function sortTransactionGroups(groups) {
    return [...groups].sort((groupA, groupB) => {

        const a = groupA[0];
        const b = groupB[0];

        let valueA;
        let valueB;

        switch (currentSort.column) {

            case "created_at":
                valueA = new Date(a.created_at);
                valueB = new Date(b.created_at);
                break;

            case "description":
                valueA = a.description ?? "";
                valueB = b.description ?? "";
                break;

            case "workspace":
                valueA = a.workspace_name ?? "";
                valueB = b.workspace_name ?? "";
                break;

            case "type":
                valueA = a.type ?? "";
                valueB = b.type ?? "";
                break;

            case "paid_by":
                valueA = a.paid_by?.name ?? "";
                valueB = b.paid_by?.name ?? "";
                break;

            case "amount":
                valueA = groupA.reduce(
                    (sum, transaction) =>
                        sum + Number(transaction.amount),
                    0
                );

                valueB = groupB.reduce(
                    (sum, transaction) =>
                        sum + Number(transaction.amount),
                    0
                );
                break;

            default:
                return 0;
        }

        let result;

        if (
            typeof valueA === "number" &&
            typeof valueB === "number"
        ) {
            result = valueA - valueB;
        } else if (
            valueA instanceof Date &&
            valueB instanceof Date
        ) {
            result = valueA - valueB;
        } else {
            result = String(valueA).localeCompare(
                String(valueB)
            );
        }

        return currentSort.direction === "asc"
            ? result
            : -result;
    });
}

async function openTransactionEditor(element, transaction) {
    const details =
        element.querySelector(".transaction-details");

    details.innerHTML = `
        <div class="transaction-detail">
            <span>Type</span>
            <span>${formatTransactionType(transaction)}</span>
        </div>

        <div class="transaction-detail">
            <span>Workspace</span>
            <span>${escapeHtml(transaction.workspace_name)}</span>
        </div>

        <div class="transaction-detail">
            <span>Paid by</span>
            <span>${escapeHtml(transaction.paid_by.name)}</span>
        </div>

        <div class="transaction-detail">
            <span>Paid to</span>
            <span>${escapeHtml(transaction.paid_to.name)}</span>
        </div>

        <div class="transaction-detail">
            <span>Source account</span>

            <select data-edit="source-account">
                <option value="">No account</option>
            </select>
        </div>

        <div class="transaction-detail">
            <span>Beneficiary account</span>

            <select data-edit="beneficiary-account">
                <option value="">No account</option>
            </select>
        </div>

        <div class="transaction-detail">
            <span>Amount</span>

            <input
                type="number"
                step="0.01"
                value="${transaction.amount}"
                data-edit="amount"
            >
        </div>

        <div class="transaction-detail">
            <span>Currency</span>

            <select data-edit="currency">
                <option value="EUR" ${transaction.currency === "EUR" ? "selected" : ""}>
                    EUR
                </option>

                <option value="USD" ${transaction.currency === "USD" ? "selected" : ""}>
                    USD
                </option>

                <option value="RUB" ${transaction.currency === "RUB" ? "selected" : ""}>
                    RUB
                </option>
            </select>
        </div>

        <div class="transaction-detail">
            <span>Description</span>

            <input
                type="text"
                value="${escapeHtml(transaction.description ?? "")}"
                data-edit="description"
            >
        </div>

        <div class="transaction-actions">
            <button
                class="button primary"
                type="button"
                data-action="save"
                data-transaction-id="${transaction.id}"
            >
                Save
            </button>

            <button
                class="button secondary"
                type="button"
                data-action="cancel-edit"
                data-transaction-id="${transaction.id}"
            >
                Cancel
            </button>
        </div>
    `;

    element.classList.add("editing");

    const sourceAccountSelect =
        details.querySelector(
            '[data-edit="source-account"]'
        );

    if (sourceAccountSelect && transaction.paid_by?.user_id) {
        try {
            const response = await apiFetch(
                `${API_BASE_URL}/accounts/user/${transaction.paid_by.user_id}`
            );

            if (!response.ok) {
                throw new Error(
                    `Failed to load source accounts: ${response.status}`
                );
            }

            const accounts = await response.json();

            accounts.forEach(account => {
                sourceAccountSelect.innerHTML += `
                    <option
                        value="${account.id}"
                        ${transaction.source_account?.id === account.id
                        ? "selected"
                        : ""}
                    >
                        ${escapeHtml(account.name)} (${account.currency})
                    </option>
                `;
            });
        } catch (error) {
            console.error(error);
        }
    }

    const beneficiaryAccountSelect =
        details.querySelector(
            '[data-edit="beneficiary-account"]'
        );

    if (
        beneficiaryAccountSelect &&
        transaction.paid_to?.user_id
    ) {
        try {
            const response = await apiFetch(
                `${API_BASE_URL}/accounts/user/${transaction.paid_to.user_id}`
            );

            if (!response.ok) {
                throw new Error(
                    `Failed to load beneficiary accounts: ${response.status}`
                );
            }

            const accounts = await response.json();

            accounts.forEach(account => {
                beneficiaryAccountSelect.innerHTML += `
                    <option
                        value="${account.id}"
                        ${transaction.beneficiary_account?.id === account.id
                        ? "selected"
                        : ""}
                    >
                        ${escapeHtml(account.name)} (${account.currency})
                    </option>
                `;
            });
        } catch (error) {
            console.error(error);
        }
    }
}

function createOperationElement(transactions) {
    const first = transactions[0];

    const totalAmount = transactions.reduce(
        (sum, transaction) =>
            sum + Number(transaction.amount),
        0
    );

    const element = document.createElement("div");

    element.className = "transaction operation";

    element.addEventListener("click", event => {
        if (event.target.closest(
            "input, select, textarea, button"
        )) {
            return;
        }

        toggleTransaction(element);
    });

    element.innerHTML = `
        <div class="transaction-date">
            ${formatTransactionDate(first.created_at)}
        </div>

        <div class="transaction-main">
            <div class="transaction-description">
                ${escapeHtml(first.description || "—")}
            </div>

            <div class="transaction-meta">
                ${formatTransactionDateTime(first.created_at)}
                <span class="transaction-meta-mobile">
                    · ${escapeHtml(first.workspace_name)} · ${formatTransactionType(first)} · ${escapeHtml(first.paid_by.name)}
                </span>
            </div>
        </div>

        <div class="transaction-workspace">
            ${escapeHtml(first.workspace_name)}
        </div>

        <div class="transaction-type">
            ${formatTransactionType(first)}
        </div>

        <div class="transaction-paid-by">
            ${escapeHtml(first.paid_by.name)}
        </div>

        <div class="transaction-amount">
            ${formatAmount(
        totalAmount,
        first.currency
    )}
        </div>

        <div class="transaction-expand">
            ›
        </div>

        <div class="transaction-details">

            ${transactions.map(transaction => `
                <div class="operation-transaction">

                    <div class="transaction-details">

                        <div class="transaction-detail">
                            <span>Paid to</span>
                            <span>${escapeHtml(transaction.paid_to.name)}</span>
                        </div>

                        <div class="transaction-detail">
                            <span>Amount</span>
                            <span>
                                ${formatAmount(
        transaction.amount,
        transaction.currency
    )}
                            </span>
                        </div>

                        <div class="transaction-actions">
                            ${transaction.deleted
            ? `
                                    <button
                                        class="button secondary"
                                        type="button"
                                        data-operation-action="restore"
                                        data-transaction-id="${transaction.id}"
                                    >
                                        Restore
                                    </button>
                                `
            : `
                                    <button
                                        class="button secondary"
                                        type="button"
                                        data-operation-action="edit"
                                        data-transaction-id="${transaction.id}"
                                    >
                                        Edit
                                    </button>

                                    <button
                                        class="button secondary"
                                        type="button"
                                        data-operation-action="delete"
                                        data-transaction-id="${transaction.id}"
                                    >
                                        Delete
                                    </button>
                                `
        }
                        </div>

                    </div>

                </div>
            `).join("")}

            <div class="transaction-actions operation-actions">
                ${transactions.every(transaction => transaction.deleted)
            ? `
                    <button class="button"
                            type="button"
                            data-operation-action="restore-operation"
                            data-operation-id="${first.operation_id}">
                        Restore operation
                    </button>
                `
            : `
                    <button class="button danger"
                            type="button"
                            data-operation-action="delete-operation"
                            data-operation-id="${first.operation_id}">
                        Delete operation
                    </button>
                `
        }
            </div>

        </div>
    `;

    element.addEventListener("click", async event => {

        const button = event.target.closest(
            "[data-operation-action], [data-action]"
        );

        if (!button) {
            return;
        }

        event.stopPropagation();

        const action =
            button.dataset.operationAction ||
            button.dataset.action;

        if (action === "delete-operation") {
            const confirmed = await showConfirmationDialog({
                title: "Delete transaction operation?",
                message: "All transactions belonging to this operation will be deleted. This action cannot be undone.",
                confirmText: "Delete transactions"
            });

            if (!confirmed) {
                return;
            }

            const operationId =
                Number(button.dataset.operationId);

            try {
                await deleteOperation(operationId);
                await refreshCurrentPage();
            } catch (error) {
                console.error(error);

                alert(
                    error.message ||
                    "Failed to delete operation."
                );
            }

            return;
        }
        if (action === "restore-operation") {
            const operationId =
                Number(button.dataset.operationId);

            try {
                await restoreOperation(operationId);
                await refreshCurrentPage();
            } catch (error) {
                console.error(error);

                alert(
                    error.message ||
                    "Failed to restore operation."
                );
            }

            return;
        }

        const transactionId =
            Number(button.dataset.transactionId);

        const transaction =
            transactions.find(
                item => item.id === transactionId
            );

        if (!transaction) {
            return;
        }

        const operationTransaction =
            button.closest(".operation-transaction");

        try {
            await handleTransactionAction(
                operationTransaction,
                transaction,
                action,
                { refreshPage: true }
            );
        } catch (error) {
            console.error(error);

            alert(
                error.message ||
                "Failed to modify transaction."
            );
        }
    });

    return element;
}

function renderTransactions(transactionTable, visibleTransactions) {
    const header = transactionTable.querySelector(
        ".transaction-table-header"
    );

    transactionTable.innerHTML = "";

    if (header) {
        transactionTable.appendChild(header);
    }

    const groups = groupTransactionsByOperation(visibleTransactions);
    const sortedGroups = sortTransactionGroups(groups);

    if (sortedGroups.length === 0) {
        const emptyState = document.createElement("div");
        emptyState.className = "transaction-empty-state";

        const hasTransactions = transactions.length > 0;

        emptyState.innerHTML = hasTransactions
            ? `
                <h3>No matching transactions</h3>
                <p>Try changing your search or filters.</p>
              `
            : `
                <h3>No transactions yet</h3>
                <p>Transactions will appear here once you add them.</p>
              `;

        transactionTable.appendChild(emptyState);
        return;
    }

    sortedGroups.forEach(group => {
        if (group.length === 1) {
            transactionTable.appendChild(
                createTransactionElement(group[0])
            );
        } else {
            transactionTable.appendChild(
                createOperationElement(group)
            );
        }
    });
}

function searchTransactions(transactions, searchTerm) {
    const term = searchTerm.trim().toLowerCase();

    if (!term) {
        return transactions;
    }

    return transactions.filter(transaction => {
        return [
            transaction.description,
            transaction.workspace_name,
            transaction.type,
            transaction.paid_by?.name,
            transaction.paid_to?.name,
            transaction.currency
        ].some(value =>
            String(value ?? "").toLowerCase().includes(term)
        );
    });
}

function getVisibleTransactions() {
    const searchInput =
        document.getElementById("transaction-search");

    if (!searchInput) {
        return transactions;
    }

    return searchTransactions(
        transactions,
        searchInput.value
    );
}

function formatTransactionDate(createdAt) {
    return new Date(createdAt).toLocaleDateString(
        undefined,
        {
            day: "2-digit",
            month: "short"
        }
    );
}

function formatTransactionDateTime(createdAt) {
    return new Date(createdAt).toLocaleString(
        undefined,
        {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
        }
    );
}

function formatTransactionType(transaction) {
    // Expenses are stored as a transfer from a member to themselves.
    if (transaction.type === "direct_transfer") {
        return transaction.paid_by.user_id === transaction.paid_to.user_id
            ? "Expense"
            : "Transfer";
    }

    return { shared_payment: "Split", expense: "Expense" }[transaction.type]
        ?? transaction.type;
}

function formatAmount(amount, currency) {
    return `${Number(amount).toFixed(2)} ${currency}`;
}

function getAmountClass(transaction) {
    const currentUserId = CURRENT_USER_ID;

    if (transaction.paid_by.user_id === currentUserId) {
        return "negative";
    }

    if (transaction.paid_to.user_id === currentUserId) {
        return "positive";
    }

    return "";
}

function showTransactionError(transactionTable) {
    transactionTable.innerHTML = `
        <div class="transaction-error">
            Failed to load transactions.
        </div>
    `;
}

async function handleTransactionAction(
    element,
    transaction,
    action,
    options = {}
) {
    const { refreshPage = false } = options;

    if (action === "delete") {
        const confirmed = await showConfirmationDialog({
            title: "Delete transaction?",
            message: `“${transaction.description || `transaction_${transaction.id}`}” will be deleted. This action cannot be undone.`,
            confirmText: "Delete transaction"
        });

        if (!confirmed) {
            return;
        }

        await deleteTransaction(transaction.id);
        await refreshCurrentPage();
        return;
    }

    if (action === "restore") {
        await restoreTransaction(transaction.id);
        await refreshCurrentPage();
        return;
    }

    if (action === "edit") {
        await openTransactionEditor(
            element,
            transaction
        );
        return;
    }

    if (action === "cancel-edit") {
        if (refreshPage) {
            await refreshCurrentPage();
            return;
        }

        element.classList.remove("editing");

        const refreshedElement =
            createTransactionElement(transaction);

        element.replaceWith(refreshedElement);
        return;
    }

    if (action === "save") {
        const amount =
            element.querySelector(
                '[data-edit="amount"]'
            ).value;

        const currency =
            element.querySelector(
                '[data-edit="currency"]'
            ).value;

        const description =
            element.querySelector(
                '[data-edit="description"]'
            ).value;

        const sourceAccount =
            element.querySelector(
                '[data-edit="source-account"]'
            ).value;

        const beneficiaryAccount =
            element.querySelector(
                '[data-edit="beneficiary-account"]'
            ).value;

        await updateTransaction(
            transaction.id,
            {
                amount: Number(amount),
                currency: currency,
                description: description || null,
                source_acc_id: sourceAccount
                    ? Number(sourceAccount)
                    : null,
                beneficiary_acc_id: beneficiaryAccount
                    ? Number(beneficiaryAccount)
                    : null
            }
        );

        await refreshCurrentPage();
    }
}

function createTransactionElement(transaction) {

    const element = document.createElement("div");

    element.className = "transaction";

    if (transaction.deleted) {
        element.classList.add("deleted-transaction");
    }

    element.addEventListener("click", event => {
        if (event.target.closest("input, select, textarea, button")) {
            return;
        }

        toggleTransaction(element);
    });

    element.innerHTML = `
        <div class="transaction-date">
            ${formatTransactionDate(transaction.created_at)}
        </div>

        <div class="transaction-main">
            <div class="transaction-description">
                ${escapeHtml(transaction.description || "—")}
            </div>

            <div class="transaction-meta">
                ${formatTransactionDateTime(transaction.created_at)}
                <span class="transaction-meta-mobile">
                    · ${escapeHtml(transaction.workspace_name)} · ${formatTransactionType(transaction)} · ${escapeHtml(transaction.paid_by.name)}
                </span>
            </div>
        </div>

        <div class="transaction-workspace">
            ${escapeHtml(transaction.workspace_name)}
        </div>

        <div class="transaction-type">
            ${formatTransactionType(transaction)}
        </div>

        <div class="transaction-paid-by">
            ${escapeHtml(transaction.paid_by.name)}
        </div>

        <div class="transaction-amount ${getAmountClass(transaction)}">
            ${formatAmount(
        transaction.amount,
        transaction.currency
    )}
        </div>

        <div class="transaction-expand">
            ›
        </div>

        <div class="transaction-details">

            <div class="transaction-detail">
                <span>Type</span>
                <span>${formatTransactionType(transaction)}</span>
            </div>

            <div class="transaction-detail">
                <span>Workspace</span>
                <span>${escapeHtml(transaction.workspace_name)}</span>
            </div>

            <div class="transaction-detail">
                <span>Paid by</span>
                <span>${escapeHtml(transaction.paid_by.name)}</span>
            </div>

            <div class="transaction-detail">
                <span>Paid to</span>
                <span>${escapeHtml(transaction.paid_to.name)}</span>
            </div>

            ${transaction.source_account
            ? `
                    <div class="transaction-detail">
                        <span>Source account</span>
                        <span>${escapeHtml(transaction.source_account.name)}</span>
                    </div>
                `
            : ""
        }

            ${transaction.beneficiary_account
            ? `
                    <div class="transaction-detail">
                        <span>Beneficiary account</span>
                        <span>${escapeHtml(transaction.beneficiary_account.name)}</span>
                    </div>
                `
            : ""
        }

            <div class="transaction-detail">
                <span>Amount</span>
                <span>
                    ${formatAmount(
            transaction.amount,
            transaction.currency
        )}
                </span>
            </div>

            <div class="transaction-actions">
                ${transaction.deleted
            ? `
                        <button
                            class="button secondary"
                            type="button"
                            data-action="restore"
                        >
                            Restore
                        </button>
                    `
            : `
                        <button
                            class="button secondary"
                            type="button"
                            data-action="edit"
                        >
                            Edit
                        </button>

                        <button
                            class="button secondary"
                            type="button"
                            data-action="delete"
                        >
                            Delete
                        </button>
                    `
        }
            </div>

        </div>
    `;

    element.addEventListener("click", async event => {

        const button =
            event.target.closest("[data-action]");

        if (!button) {
            return;
        }

        event.stopPropagation();

        const action =
            button.dataset.action;

        try {
            await handleTransactionAction(
                element,
                transaction,
                action
            );
        } catch (error) {
            console.error(error);

            alert(
                error.message ||
                "Failed to modify transaction."
            );
        }
    });

    return element;
}