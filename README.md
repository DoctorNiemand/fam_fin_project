# Family Finance

A personal family finance management application for tracking shared finances,
transactions, accounts, workspaces, and debts between family members.

The project is currently under active development.

## Features

### Workspaces
- Create and manage family/group workspaces
- Add and manage workspace members
- Separate financial activity by workspace

### Accounts
- Bank accounts
- Cash accounts
- Crypto accounts
- Multiple currencies

### Transactions
- Expenses
- Direct transfers
- Shared payments
- Operation-based transaction grouping
- Soft deletion and restoration
- Transaction history

### Debts
- Overall personal debt position
- Debt breakdown by person
- Debt breakdown by workspace
- Multi-currency debt tracking
- Debt compensation through direct transfers
- Simplified debt settlements
- Settlement snapshots

## Tech Stack

### Backend
- Python
- FastAPI
- SQLAlchemy
- SQLite
- Pydantic

### Frontend
- HTML
- CSS
- Vanilla JavaScript

No frontend framework is currently used.

## Project Structure

```text
fam_fin_project/
│
├── backend/
│   ├── api/
│   │   └── routes/
│   │       ├── accounts.py
│   │       ├── transactions.py
│   │       ├── users.py
│   │       └── workspaces.py
│   │
│   ├── models/
│   │   ├── account.py
│   │   ├── base.py
│   │   ├── notification.py
│   │   ├── settlement.py
│   │   ├── transaction.py
│   │   ├── user.py
│   │   ├── workspace.py
│   │   └── workspace_member.py
│   │
│   ├── services/
│   │   ├── account_services.py
│   │   ├── db_services.py
│   │   ├── transaction_services.py
│   │   ├── user_services.py
│   │   ├── workspace_member_services.py
│   │   └── workspace_services.py
│   │
│   ├── shared/
│   │   ├── currency.py
│   │   └── helpers.py
│   │
│   ├── database.py
│   ├── main.py
│   ├── seed.py
│   └── test.py
│
├── frontend/
│   ├── css/
│   │   └── style.css
│   │
│   ├── html/
│   │   ├── account.html
│   │   ├── debts.html
│   │   ├── index.html
│   │   ├── members.html
│   │   ├── settings.html
│   │   ├── transactions.html
│   │   └── workspace.html
│   │
│   └── js/
│       ├── account.js
│       ├── accounts.js
│       ├── app-shell.js
│       ├── config.js
│       ├── debt.js
│       ├── index.js
│       ├── members.js
│       ├── transaction-api.js
│       ├── transaction-form.js
│       ├── transaction-render.js
│       ├── transaction-state.js
│       ├── transaction.js
│       └── workspace.js
│
├── docs/
│   ├── ideas/
│   │   ├── features.md
│   │   ├── roadmap.md
│   │   └── vision.md
│   │
│   └── structure/
│       ├── databases.md
│       └── entities.md
│
├── docker/
│
├── .vscode/
├── .gitignore
└── README.md
## Bank and investment imports

- Bank statements: `POST /imports/bank/preview` accepts C24 PDF statements and supported CSV exports. Parsing is local using `pypdf`; no statement contents are sent to external recognition services.
- Imports are initially unconfirmed. Review the detected transactions and categories, then confirm with `POST /imports/bank/{import_id}/confirm`.
- Duplicate detection uses account identifier, booking date, amount, description and occurrence order. Identical same-day purchases are therefore retained as separate records.
- Internal C24 pocket transfers are categorized separately from income and expenses. Foreign-currency original amounts are retained alongside the EUR settlement amount.
- IntelInvest link: paste the link of a public portfolio on the Investments page. The server stores its value, holdings and daily history, and refreshes them when someone opens the page or dashboard and the data is over an hour old. It reads the JSON behind IntelInvest's public page, which is not a documented API; if their format changes, adjust `backend/services/intelinvest_service.py`.
- IntelInvest file: `POST /imports/intelinvest/preview` accepts CSV and XLSX exports as a fallback. Column detection supports common English/Russian labels and should be validated against a real export before relying on it.
- Import data is stored separately from family transactions. Bank imports do not create or alter workspace transactions or debts.

New tables are created by the existing SQLAlchemy `create_all` startup path. Existing tables and records are not dropped or reseeded.

## PWA

The frontend includes a web app manifest, SVG app icon and a service worker that caches static assets only. API/auth/import requests remain network-only. Offline financial mutations are intentionally not queued.

## Backups

While the server runs, it copies the database to `backend/backups/` once a day
(and on startup if the last copy is over 24 hours old), and keeps the newest 30.
Set the environment variable `FAMILY_FINANCE_BACKUP_DIR` to store them somewhere
else, ideally on another disk or in a synced folder. Backups contain all financial
data and password hashes, so keep that folder private.

To restore: stop the server, keep a copy of the current `backend/finance.db`, then
copy the chosen backup over it as `finance.db` and start the server again.

## Tests

Run `python -m pytest tests` in `backend/`. The tests use a temporary database.
