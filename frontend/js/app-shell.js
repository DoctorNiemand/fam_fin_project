/* =========================================================
   Family Finance
   Global application shell
   ========================================================= */

let userWorkspaces = [];
let userWorkspacesPromise = null;
let userAccounts = [];
let userAccountsPromise = null;


function getWorkspaceId() {
    const params = new URLSearchParams(
        window.location.search
    );

    const workspaceId =
        Number(params.get("workspace_id"));

    if (!workspaceId) {
        return null;
    }

    return workspaceId;
}


function createAppShell() {

    const existingShell =
        document.querySelector(".app");

    if (existingShell) {
        return;
    }

    const shell =
        document.createElement("div");

    shell.className = "app";

    shell.innerHTML = `
        <button class="mobile-menu-toggle" type="button" aria-label="Open navigation" aria-controls="app-sidebar" aria-expanded="false">
            <span></span><span></span><span></span>
        </button>

        <div class="mobile-sidebar-backdrop" data-mobile-sidebar-close></div>

        <aside class="sidebar" id="app-sidebar">

            <div class="sidebar-header">
                <div class="logo">
                    Family Finance
                </div>
            </div>

            <nav class="navigation">

                <a href="index.html" class="nav-item" id="dashboard-link">
                    <span class="nav-icon">⌂</span>
                    <span>Dashboard</span>
                </a>

                <div class="nav-section">
                    <div class="nav-section-title">
                        Workspaces
                    </div>

                    <div
                        id="workspace-list"
                        class="nav-section-workspaces"
                    ></div>

                    <a
                        href="#"
                        class="nav-item nav-add-item"
                        id="add-workspace-link"
                    >
                        <span class="nav-icon">+</span>
                        <span>Add workspace</span>
                    </a>
                </div>

                <div class="nav-section">
                    <div class="nav-section-title">
                        Accounts
                    </div>

                    <div id="account-list" class="nav-section-accounts"></div>

                    <a href="#" class="nav-item nav-add-item" id="add-account-link">
                        <span class="nav-icon">+</span>
                        <span>Add account</span>
                    </a>
                </div>

                 <div class="nav-section">
                    <div class="nav-section-title">
                        Transactions
                    </div>

                    <a href="#" class="nav-item" id="transactions-link-sidebar">
                        <span class="nav-icon">☷</span>
                        <span>Recent transactions</span>
                    </a>

                    <a href="#" class="nav-item nav-add-item" id="add-transaction-link">
                        <span class="nav-icon">+</span>
                        <span>New transaction</span>
                    </a>
                </div>

                <div class="nav-section">
                    <div class="nav-section-title">
                        Imports & investments
                    </div>
                    <a href="bank-import.html" class="nav-item" id="bank-import-link"><span class="nav-icon">⇩</span><span>Bank import</span></a>
                    <a href="investments.html" class="nav-item" id="investments-link"><span class="nav-icon">◈</span><span>Investments</span></a>
                </div>

                <div class="nav-section">
                    <div class="nav-section-title">
                        Debts
                    </div>

                    <a href="#" class="nav-item" id="debts-link-sidebar">
                        <span class="nav-icon">⇄</span>
                        <span>Current debts</span>
                    </a>
                </div>

            </nav>

            <div class="sidebar-bottom">

                <a href="#" class="nav-item" id="settings-link">
                    <span class="nav-icon">⚙</span>
                    <span>Settings</span>
                </a>

            </div>

        </aside>


        <div class="main">

            <header class="topbar">

                <div
                    class="topbar-title"
                    id="workspace-name"
                >
                    Family
                </div>

                <div class="user-menu-wrap">
                    <button class="topbar-user" id="topbar-user-link" type="button" aria-haspopup="true" aria-expanded="false">
                        <span id="current-user-name">User</span><span class="user-arrow" aria-hidden="true">▾</span>
                    </button>
                    <div class="user-dropdown" id="user-dropdown" hidden>
                        <button type="button" id="logout-button">Log out</button>
                    </div>
                </div>

            </header>


            <nav class="workspace-nav">

                <a
                    href="#"
                    id="overview-link"
                    class="workspace-nav-item"
                >
                    Overview
                </a>

                <a
                    href="#"
                    id="transactions-link"
                    class="workspace-nav-item"
                >
                    Transactions
                </a>

                <a
                    href="#"
                    id="debts-link"
                    class="workspace-nav-item"
                >
                    Debts
                </a>

                <a
                    href="#"
                    id="members-link"
                    class="workspace-nav-item"
                >
                    Members
                </a>

            </nav>

            <div id="app-content"></div>

        </div>

        <nav class="mobile-tabbar" aria-label="Main navigation">
            <a href="index.html" data-page="index.html"><span aria-hidden="true">⌂</span>Home</a>
            <a href="transactions.html" data-page="transactions.html"><span aria-hidden="true">☷</span>Activity</a>
            <button type="button" class="mobile-tabbar-add" id="mobile-add-transaction" aria-label="New transaction">+</button>
            <a href="debts.html" data-page="debts.html"><span aria-hidden="true">⇄</span>Debts</a>
            <button type="button" id="mobile-more-button" aria-controls="app-sidebar"><span aria-hidden="true">☰</span>More</button>
        </nav>
    `;

    const pageContent =
        document.getElementById("page-content");

    if (pageContent) {
        const main =
            shell.querySelector(".main");

        main.appendChild(pageContent);
    }

    document.body.appendChild(shell);
}

// Reload the data shown after a transaction was added or changed.
async function refreshCurrentPage() {
    if (typeof initializeTransactionPage === "function") {
        await initializeTransactionPage();
    } else {
        window.location.reload();
    }
}

function setupMobileTabbar() {
    const currentPage = window.location.pathname.split("/").pop() || "index.html";

    // Workspace pages have their own tabs, so only mark the global pages.
    if (!getWorkspaceId()) {
        document.querySelector(`.mobile-tabbar [data-page="${CSS.escape(currentPage)}"]`)
            ?.setAttribute("aria-current", "page");
    }

    document.getElementById("mobile-more-button")?.addEventListener("click", () => {
        document.querySelector(".mobile-menu-toggle")?.click();
    });
}

function setupMobileNavigation() {
    const app = document.querySelector(".app");
    const menuButton = document.querySelector(".mobile-menu-toggle");
    const backdrop = document.querySelector(".mobile-sidebar-backdrop");
    const sidebar = document.querySelector(".sidebar");

    if (!app || !menuButton || !backdrop || !sidebar) return;

    function openMenu() {
        app.classList.add("mobile-sidebar-open");
        menuButton.setAttribute("aria-expanded", "true");
    }

    function closeMenu() {
        app.classList.remove("mobile-sidebar-open");
        menuButton.setAttribute("aria-expanded", "false");
    }

    menuButton.addEventListener("click", () => {
        if (app.classList.contains("mobile-sidebar-open")) {
            closeMenu();
        } else {
            openMenu();
        }
    });

    backdrop.addEventListener("click", closeMenu);

    sidebar.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeMenu);
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeMenu();
        }
    });
}


function setupUserDropdown() {
    const trigger=document.getElementById('topbar-user-link');
    const menu=document.getElementById('user-dropdown');
    const logout=document.getElementById('logout-button');
    if(!trigger||!menu)return;
    const close=()=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false');};
    trigger.addEventListener('click',()=>{menu.hidden=!menu.hidden;trigger.setAttribute('aria-expanded',String(!menu.hidden));});
    document.addEventListener('click',e=>{if(!e.target.closest('.user-menu-wrap'))close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    logout?.addEventListener('click',async()=>{logout.disabled=true;try{await apiFetch(`${API_BASE_URL}/auth/logout`,{method:'POST'});}finally{window.location.replace('login.html');}});
}

async function loadCurrentUser() {

    const userNameElement =
        document.getElementById("current-user-name");

    if (!userNameElement) {
        return;
    }

    try {

        const response = await apiFetch(
            `${API_BASE_URL}/users/${CURRENT_USER_ID}`
        );

        if (!response.ok) {
            throw new Error(
                `Failed to load current user: ${response.status}`
            );
        }

        const user =
            await response.json();

        userNameElement.textContent =
            user.name;

    } catch (error) {

        console.error(error);
    }
}


async function loadWorkspace() {

    const workspaceId =
        getWorkspaceId();

    if (!workspaceId) {
        return null;
    }

    try {

        const response = await apiFetch(
            `${API_BASE_URL}/workspaces/${workspaceId}?user_id=${CURRENT_USER_ID}`
        );

        if (!response.ok) {
            throw new Error(
                `Failed to load workspace: ${response.status}`
            );
        }

        const workspace =
            await response.json();

        const workspaceNameElements =
            document.querySelectorAll(
                "#workspace-name, #page-workspace-name"
            );

        workspaceNameElements.forEach(element => {
            element.textContent =
                workspace.name;
        });

        return workspace;

    } catch (error) {

        console.error(error);

        return null;
    }
}


function loadUserWorkspaces() {

    if (userWorkspacesPromise) {
        return userWorkspacesPromise;
    }

    userWorkspacesPromise =
        (async () => {

            try {

                const response =
                    await apiFetch(
                        `${API_BASE_URL}/users/${CURRENT_USER_ID}/workspaces`
                    );

                if (!response.ok) {
                    throw new Error(
                        `Failed to load workspaces: ${response.status}`
                    );
                }

                const workspaces =
                    await response.json();

                userWorkspaces =
                    workspaces;

                const workspaceList =
                    document.getElementById(
                        "workspace-list"
                    );

                if (workspaceList) {

                    workspaceList.innerHTML =
                        "";

                    const currentWorkspaceId =
                        getWorkspaceId();

                    workspaces.forEach(
                        workspace => {

                            const link =
                                document.createElement("a");

                            link.className =
                                "nav-item";

                            if (
                                currentWorkspaceId &&
                                workspace.id ===
                                currentWorkspaceId
                            ) {
                                link.classList.add(
                                    "active"
                                );
                            }

                            link.href =
                                `workspace.html?workspace_id=${workspace.id}`;

                            link.innerHTML = `
                                <span class="nav-icon">▣</span>
                                <span>${escapeHtml(workspace.name)}</span>
                            `;

                            workspaceList.appendChild(
                                link
                            );
                        }
                    );
                }

                return workspaces;

            } catch (error) {

                console.error(error);

                userWorkspaces = [];

                return [];
            }

        })();

    return userWorkspacesPromise;
}

function loadUserAccounts() {

    if (userAccountsPromise) {
        return userAccountsPromise;
    }

    userAccountsPromise = (async () => {

        try {

            const response = await apiFetch(
                `${API_BASE_URL}/accounts/user/${CURRENT_USER_ID}`
            );

            if (!response.ok) {
                throw new Error(
                    `Failed to load accounts: ${response.status}`
                );
            }

            const accounts = await response.json();

            userAccounts = accounts;

            const accountList =
                document.getElementById("account-list");

            if (accountList) {

                accountList.innerHTML = "";

                accounts
                .filter(account => account.active)
                .forEach(account => {

                    const link =
                        document.createElement("a");

                    link.className = "nav-item";

                    link.href =
                        `account.html?account_id=${account.id}`;

                    link.innerHTML = `
                        <span class="nav-icon">▣</span>
                        <span>${escapeHtml(account.name)}</span>
                    `;

                    accountList.appendChild(link);
                });

                const currentAccountId = new URLSearchParams(window.location.search).get("account_id");
                if (window.location.pathname.endsWith("/account.html") && currentAccountId) {
                    const activeAccountLink = accountList.querySelector(
                        `a[href="account.html?account_id=${CSS.escape(currentAccountId)}"]`
                    );
                    activeAccountLink?.classList.add("active");
                }
            }

            return accounts;

        } catch (error) {

            console.error(error);

            userAccounts = [];

            return [];
        }

    })();

    return userAccountsPromise;
}

function setupWorkspaceNavigation() {

    const addTransactionLink =
        document.getElementById("add-transaction-link");

    if (addTransactionLink) {
        const workspaceId = getWorkspaceId();

        if (workspaceId) {
            addTransactionLink.href =
                `transactions.html?workspace_id=${workspaceId}&new_transaction=true`;
        } else {
            addTransactionLink.href =
                "transactions.html?new_transaction=true";
        }
    }

    const currentPage =
        window.location.pathname.split("/").pop();

    const dashboardLink =
        document.getElementById("dashboard-link");

    if (
        currentPage === "index.html" ||
        currentPage === ""
    ) {
        if (dashboardLink) {
            dashboardLink.classList.add("active");
        }
    }

    const debtsSidebarLink =
        document.getElementById("debts-link-sidebar");

    if (debtsSidebarLink) {
        debtsSidebarLink.href = "debts.html";

        if (
            currentPage === "debts.html" &&
            !getWorkspaceId()
        ) {
            debtsSidebarLink.classList.add("active");
        }
    }

    const transactionsSidebarLink =
        document.getElementById("transactions-link-sidebar");

    if (transactionsSidebarLink) {
        transactionsSidebarLink.href = "transactions.html";

        if (
            currentPage === "transactions.html" &&
            !getWorkspaceId()
        ) {
            transactionsSidebarLink.classList.add("active");
        }
    }

    const workspaceId =
        getWorkspaceId();

    if (!workspaceId) {
        const workspaceNav =
            document.querySelector(".workspace-nav");

        if (workspaceNav) {
            workspaceNav.style.display = "none";
        }

        return;
    }

    const content =
        document.querySelector("#page-content .content");

    if (content) {
        const breadcrumb =
            document.createElement("div");

        breadcrumb.className = "breadcrumb";
        breadcrumb.id = "workspace-breadcrumb";

        const currentPage =
            window.location.pathname.split("/").pop();

        const pageNames = {
            "workspace.html": "Overview",
            "transactions.html": "Transactions",
            "debts.html": "Debts",
            "members.html": "Members"
        };

        breadcrumb.innerHTML = `
            <a href="workspace.html?workspace_id=${workspaceId}">
                ${escapeHtml(document.getElementById("workspace-name").textContent)}
            </a>
            <span>/</span>
            <span>${pageNames[currentPage] || ""}</span>
        `;

        content.prepend(breadcrumb);
    }


    const overviewLink =
        document.getElementById(
            "overview-link"
        );

    const transactionsLink =
        document.getElementById(
            "transactions-link"
        );

    const debtsLink =
        document.getElementById(
            "debts-link"
        );

    const membersLink =
        document.getElementById(
            "members-link"
        );




    if (overviewLink) {
        overviewLink.href =
            `workspace.html?workspace_id=${workspaceId}`;
    }

    if (transactionsLink) {
        transactionsLink.href =
            `transactions.html?workspace_id=${workspaceId}`;
    }

    if (debtsLink) {
        debtsLink.href =
            `debts.html?workspace_id=${workspaceId}`;
    }

    if (membersLink) {
        membersLink.href =
            `members.html?workspace_id=${workspaceId}`;
    }

    if (currentPage === "workspace.html" && overviewLink) {
        overviewLink.classList.add("active");
    }

    if (currentPage === "transactions.html" && transactionsLink) {
        transactionsLink.classList.add("active");
    }

    if (currentPage === "debts.html" && debtsLink) {
        debtsLink.classList.add("active");
    }

    if (currentPage === "members.html" && membersLink) {
        membersLink.classList.add("active");
    }
}




function ensureConfirmationDialog() {
    if (document.getElementById("confirmation-dialog")) return;

    document.body.insertAdjacentHTML("beforeend", `
        <dialog class="modal-dialog confirmation-modal" id="confirmation-dialog" aria-labelledby="confirmation-title">
            <div class="confirmation-content">
                <div class="confirmation-icon" aria-hidden="true">!</div>
                <div class="confirmation-copy">
                    <p class="modal-eyebrow">PLEASE CONFIRM</p>
                    <h2 id="confirmation-title">Are you sure?</h2>
                    <p id="confirmation-message"></p>
                </div>
            </div>
            <div class="modal-footer">
                <button class="button secondary" type="button" id="confirmation-cancel">Cancel</button>
                <button class="button danger" type="button" id="confirmation-accept">Delete</button>
            </div>
        </dialog>
    `);
}

function showConfirmationDialog({
    title = "Are you sure?",
    message = "This action cannot be undone.",
    confirmText = "Delete",
    cancelText = "Cancel"
} = {}) {
    ensureConfirmationDialog();

    const dialog = document.getElementById("confirmation-dialog");
    const titleElement = document.getElementById("confirmation-title");
    const messageElement = document.getElementById("confirmation-message");
    const acceptButton = document.getElementById("confirmation-accept");
    const cancelButton = document.getElementById("confirmation-cancel");

    titleElement.textContent = title;
    messageElement.textContent = message;
    acceptButton.textContent = confirmText;
    cancelButton.textContent = cancelText;

    return new Promise(resolve => {
        let settled = false;
        const finish = result => {
            if (settled) return;
            settled = true;
            dialog.close();
            acceptButton.removeEventListener("click", onAccept);
            cancelButton.removeEventListener("click", onCancel);
            dialog.removeEventListener("cancel", onEscape);
            resolve(result);
        };
        const onAccept = () => finish(true);
        const onCancel = () => finish(false);
        const onEscape = event => {
            event.preventDefault();
            finish(false);
        };

        acceptButton.addEventListener("click", onAccept);
        cancelButton.addEventListener("click", onCancel);
        dialog.addEventListener("cancel", onEscape);
        dialog.showModal();
        cancelButton.focus();
    });
}

function ensureCreationDialogs() {
    if (document.getElementById("create-workspace-dialog")) return;

    document.body.insertAdjacentHTML("beforeend", `
        <dialog class="modal-dialog compact-modal" id="create-workspace-dialog" aria-labelledby="create-workspace-title">
            <form id="create-workspace-form">
                <div class="modal-header">
                    <div><p class="modal-eyebrow">WORKSPACES</p><h2 id="create-workspace-title">Create workspace</h2></div>
                    <button class="modal-close-button" type="button" data-close-dialog aria-label="Close">&times;</button>
                </div>
                <div class="modal-body compact-modal-body">
                    <div class="modal-field">
                        <label for="workspace-create-name">Workspace name</label>
                        <input id="workspace-create-name" name="name" type="text" maxlength="100" placeholder="e.g. Summer holiday" required>
                    </div>
                    <div class="modal-field">
                        <label for="workspace-create-description">Description <span class="field-optional">(optional)</span></label>
                        <input id="workspace-create-description" name="description" type="text" maxlength="255" placeholder="What is this workspace for?">
                    </div>
                    <p class="modal-form-error" id="workspace-create-error" role="alert" hidden></p>
                </div>
                <div class="modal-footer">
                    <button class="button secondary" type="button" data-close-dialog>Cancel</button>
                    <button class="button primary" type="submit">Create workspace</button>
                </div>
            </form>
        </dialog>

        <dialog class="modal-dialog compact-modal" id="create-account-dialog" aria-labelledby="create-account-title">
            <form id="create-account-form">
                <div class="modal-header">
                    <div><p class="modal-eyebrow">ACCOUNTS</p><h2 id="create-account-title">Add account</h2></div>
                    <button class="modal-close-button" type="button" data-close-dialog aria-label="Close">&times;</button>
                </div>
                <div class="modal-body compact-modal-body">
                    <div class="modal-field">
                        <label for="account-create-name">Account name</label>
                        <input id="account-create-name" name="name" type="text" maxlength="100" placeholder="e.g. Main bank account" required>
                    </div>
                    <div class="modal-field">
                        <label for="account-create-type">Account type</label>
                        <select id="account-create-type" name="acc_type" required>
                            <option value="bank">Bank</option><option value="cash">Cash</option><option value="crypto">Crypto</option>
                        </select>
                    </div>
                    <div class="modal-field">
                        <label for="account-create-currency">Currency</label>
                        <select id="account-create-currency" name="currency" required>
                            <option value="EUR">EUR</option><option value="USD">USD</option><option value="RUB">RUB</option>
                        </select>
                    </div>
                    <p class="modal-form-error" id="account-create-error" role="alert" hidden></p>
                </div>
                <div class="modal-footer">
                    <button class="button secondary" type="button" data-close-dialog>Cancel</button>
                    <button class="button primary" type="submit">Create account</button>
                </div>
            </form>
        </dialog>
    `);

    document.querySelectorAll("[data-close-dialog]").forEach(button => {
        button.addEventListener("click", () => button.closest("dialog")?.close());
    });

    document.querySelectorAll(".modal-dialog").forEach(dialog => {
        dialog.addEventListener("click", event => {
            if (event.target === dialog) dialog.close();
        });
    });
}

function openCreationDialog(dialogId) {
    const dialog = document.getElementById(dialogId);
    if (!dialog) return;

    const form = dialog.querySelector("form");
    const error = dialog.querySelector(".modal-form-error");
    form?.reset();
    if (error) {
        error.textContent = "";
        error.hidden = true;
    }

    dialog.showModal();
    dialog.querySelector("input, select")?.focus();
}

function setCreationError(elementId, message) {
    const element = document.getElementById(elementId);
    if (!element) return;
    element.textContent = message;
    element.hidden = false;
}

function getApiErrorMessage(payload, fallback) {
    const detail = payload?.detail;
    if (Array.isArray(detail)) return detail.map(item => item.msg).join("; ");
    return detail || fallback;
}

function setupAddWorkspace() {
    const link = document.getElementById("add-workspace-link");
    const form = document.getElementById("create-workspace-form");

    link?.addEventListener("click", event => {
        event.preventDefault();
        openCreationDialog("create-workspace-dialog");
    });

    form?.addEventListener("submit", async event => {
        event.preventDefault();
        const submitButton = form.querySelector('button[type="submit"]');
        const errorId = "workspace-create-error";
        const name = form.elements.name.value.trim();
        const description = form.elements.description.value.trim();

        if (!name) {
            setCreationError(errorId, "Please enter a workspace name.");
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Creating...";
        try {
            const response = await apiFetch(`${API_BASE_URL}/workspaces/?user_id=${CURRENT_USER_ID}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, description })
            });
            const payload = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(getApiErrorMessage(payload, `Failed to create workspace (${response.status}).`));
            }

            document.getElementById("create-workspace-dialog").close();
            userWorkspacesPromise = null;
            await loadUserWorkspaces();
        } catch (error) {
            console.error(error);
            setCreationError(errorId, error.message || "Something went wrong. Please try again.");
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Create workspace";
        }
    });
}

function setupAddAccount() {
    const link = document.getElementById("add-account-link");
    const form = document.getElementById("create-account-form");

    link?.addEventListener("click", event => {
        event.preventDefault();
        openCreationDialog("create-account-dialog");
    });

    form?.addEventListener("submit", async event => {
        event.preventDefault();
        const submitButton = form.querySelector('button[type="submit"]');
        const errorId = "account-create-error";
        const name = form.elements.name.value.trim();
        const accType = form.elements.acc_type.value;
        const currency = form.elements.currency.value;

        if (!name) {
            setCreationError(errorId, "Please enter an account name.");
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Creating...";
        try {
            const response = await apiFetch(`${API_BASE_URL}/accounts/`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ user_id: CURRENT_USER_ID, name, acc_type: accType, currency })
            });
            const payload = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(getApiErrorMessage(payload, `Failed to create account (${response.status}).`));
            }

            document.getElementById("create-account-dialog").close();
            userAccountsPromise = null;
            await loadUserAccounts();
        } catch (error) {
            console.error(error);
            setCreationError(errorId, error.message || "Something went wrong. Please try again.");
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Create account";
        }
    });
}


document.addEventListener(
    "DOMContentLoaded",
    async () => {

        createAppShell();
        setupMobileNavigation();
        setupMobileTabbar();
        setupUserDropdown();
        ensureCreationDialogs();
        ensureConfirmationDialog();

        setupAddWorkspace();
        setupAddAccount();

        await loadCurrentUser();
        await loadWorkspace();

        setupWorkspaceNavigation();

        await loadUserWorkspaces();
        await loadUserAccounts();
        const page=window.location.pathname.split('/').pop();
        if(page==='bank-import.html') document.getElementById('bank-import-link')?.classList.add('active');
        if(page==='investments.html') document.getElementById('investments-link')?.classList.add('active');

    }
);