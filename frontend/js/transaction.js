/* =========================================================
   Family Finance
   Transaction page controller
   ========================================================= */

function getTransactionContext() {
    const params = new URLSearchParams(window.location.search);

    if (params.has("workspace_id")) {
        return { type: "workspace", id: Number(params.get("workspace_id")) };
    }

    if (params.has("account_id")) {
        return { type: "account", id: Number(params.get("account_id")) };
    }

    return { type: "user", id: null };
}

// Loads and draws the list. Safe to call again after a change: it adds no
// event listeners and keeps the current search, sorting and filter.
async function initializeTransactionPage() {
    const transactionTable = document.getElementById("transactions-table");

    if (!transactionTable) {
        return;
    }

    const deletedCheckbox = document.querySelector(".deleted-toggle input");

    try {
        transactions = await fetchTransactions(
            getTransactionContext(),
            deletedCheckbox?.checked ?? false
        );
        renderTransactions(transactionTable, getVisibleTransactions());
    } catch (error) {
        console.error(error);
        showTransactionError(transactionTable);
    }
}

function setupTransactionPage() {
    const transactionTable = document.getElementById("transactions-table");

    if (!transactionTable) {
        return;
    }

    document.querySelector(".deleted-toggle input")
        ?.addEventListener("change", initializeTransactionPage);

    document.getElementById("transaction-search")
        ?.addEventListener("input", () => {
            renderTransactions(transactionTable, getVisibleTransactions());
        });

    setupTransactionSorting(transactionTable);
}

/* =========================================================
   Transaction page initialization
   ========================================================= */

document.addEventListener("DOMContentLoaded", async () => {
    setupTransactionPage();
    await initializeTransactionPage();

    const url = new URL(window.location.href);

    if (url.searchParams.get("new_transaction") === "true") {
        // Drop the parameter so a reload does not reopen the dialog.
        url.searchParams.delete("new_transaction");
        window.history.replaceState(null, "", url);
        openTransactionDialog();
    }
});
