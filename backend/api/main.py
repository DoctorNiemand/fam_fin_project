import asyncio
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from pathlib import Path
import secrets

from api.routes import users, workspaces, transactions, accounts, auth, imports, investments

from database import DATABASE_PATH
from services.backup_service import run_backup_schedule


@asynccontextmanager
async def lifespan(_app: FastAPI):
    backups = asyncio.create_task(run_backup_schedule(DATABASE_PATH))
    yield
    backups.cancel()
    with suppress(asyncio.CancelledError):
        await backups


app = FastAPI(
    title="Family Finance API",
    version="0.1.0",
    lifespan=lifespan
)

# Keep a stable signing key across restarts. This file must remain private and
# should never be committed to source control.
_secret_file = Path(__file__).resolve().parents[1] / ".session_secret"
if not _secret_file.exists():
    _secret_file.write_text(secrets.token_urlsafe(48), encoding="utf-8")
_session_secret = _secret_file.read_text(encoding="utf-8").strip()

app.add_middleware(
    SessionMiddleware,
    secret_key=_session_secret,
    session_cookie="family_finance_session",
    max_age=60 * 60 * 24 * 14,
    same_site="lax",
    https_only=False,  # Local LAN testing uses HTTP; enable HTTPS-only in production.
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://192.168.2.103:5500"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(workspaces.router)
app.include_router(transactions.router)
app.include_router(accounts.router)
app.include_router(imports.router)
app.include_router(investments.router)


@app.get("/")
def root():
    return {"message": "Family Finance API"}
