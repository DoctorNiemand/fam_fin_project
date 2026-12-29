"""Automatic backups of the SQLite database.

Backups are complete, verified copies made with SQLite's online backup API,
so they are consistent even while the application is being used.
"""

import asyncio
import logging
import os
import re
import sqlite3
from contextlib import closing
from datetime import datetime, timedelta
from pathlib import Path

logger = logging.getLogger("uvicorn.error")

DEFAULT_BACKUP_DIR = Path(__file__).resolve().parents[1] / "backups"
BACKUP_DIR = Path(os.environ.get("FAMILY_FINANCE_BACKUP_DIR") or DEFAULT_BACKUP_DIR)
BACKUP_INTERVAL = timedelta(hours=24)
BACKUPS_TO_KEEP = 30
CHECK_INTERVAL_SECONDS = 60 * 60

_NAME_FORMAT = "finance-%Y%m%d-%H%M%S.db"
_NAME_PATTERN = re.compile(r"finance-\d{8}-\d{6}\.db")


def list_backups(backup_dir: Path) -> list[Path]:
    """Return this module's backups, oldest first. Other files are ignored."""
    if not backup_dir.is_dir():
        return []
    return sorted(p for p in backup_dir.iterdir() if _NAME_PATTERN.fullmatch(p.name))


def create_backup(database_path: Path, backup_dir: Path, now: datetime | None = None) -> Path:
    backup_dir.mkdir(parents=True, exist_ok=True)
    target = backup_dir / (now or datetime.now()).strftime(_NAME_FORMAT)
    # Only a finished and verified copy gets the final name.
    partial = target.with_suffix(".partial")

    try:
        source_uri = f"{database_path.resolve().as_uri()}?mode=ro"
        with closing(sqlite3.connect(source_uri, uri=True)) as source, \
                closing(sqlite3.connect(partial)) as copy:
            source.backup(copy)
            result = copy.execute("PRAGMA integrity_check").fetchone()[0]
        if result != "ok":
            raise RuntimeError(f"Backup failed its integrity check: {result}")
        os.replace(partial, target)
    finally:
        partial.unlink(missing_ok=True)

    return target


def backup_if_due(database_path: Path, backup_dir: Path, now: datetime | None = None) -> Path | None:
    """Back up when the newest backup is a day old, then drop the oldest ones."""
    now = now or datetime.now()
    backups = list_backups(backup_dir)

    if backups:
        latest = datetime.strptime(backups[-1].name, _NAME_FORMAT)
        # A date in the future means the clock changed; do not wait for it.
        if timedelta(0) <= now - latest < BACKUP_INTERVAL:
            return None

    created = create_backup(database_path, backup_dir, now)
    for old in list_backups(backup_dir)[:-BACKUPS_TO_KEEP]:
        old.unlink()
    return created


async def run_backup_schedule(database_path: Path, backup_dir: Path = BACKUP_DIR):
    """Check on startup and then hourly whether a backup is due."""
    while True:
        try:
            created = await asyncio.to_thread(backup_if_due, database_path, backup_dir)
            if created:
                logger.info("Database backup created: %s", created)
        except Exception:
            logger.exception("Database backup failed")
        await asyncio.sleep(CHECK_INTERVAL_SECONDS)
