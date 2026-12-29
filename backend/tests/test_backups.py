import sqlite3
from contextlib import closing
from datetime import datetime, timedelta

import pytest

from services import backup_service as backups

NOW = datetime(2026, 12, 29, 12)


@pytest.fixture
def database(tmp_path):
    path = tmp_path / "live.db"
    with closing(sqlite3.connect(path)) as connection:
        connection.execute("CREATE TABLE t (value TEXT)")
        connection.execute("INSERT INTO t VALUES ('kept')")
        connection.commit()
    return path


def test_backup_is_a_usable_copy(database, tmp_path):
    copy = backups.create_backup(database, tmp_path / "b", NOW)
    with closing(sqlite3.connect(copy)) as connection:
        assert connection.execute("SELECT value FROM t").fetchall() == [("kept",)]
    assert [p.name for p in (tmp_path / "b").iterdir()] == ["finance-20261229-120000.db"]


def test_only_backs_up_when_a_day_has_passed(database, tmp_path):
    folder = tmp_path / "b"
    assert backups.backup_if_due(database, folder, NOW)
    assert backups.backup_if_due(database, folder, NOW + timedelta(hours=23)) is None
    assert backups.backup_if_due(database, folder, NOW + timedelta(hours=24))


def test_keeps_newest_backups_and_other_files(database, tmp_path):
    folder = tmp_path / "b"
    folder.mkdir()
    (folder / "my-own-copy.db").write_text("mine")
    for day in range(backups.BACKUPS_TO_KEEP + 3):
        backups.backup_if_due(database, folder, NOW + timedelta(days=day))
    kept = backups.list_backups(folder)
    assert len(kept) == backups.BACKUPS_TO_KEEP
    assert kept[0].name == "finance-20270101-120000.db"
    assert (folder / "my-own-copy.db").exists()


def test_missing_database_leaves_nothing_behind(tmp_path):
    with pytest.raises(sqlite3.OperationalError):
        backups.create_backup(tmp_path / "missing.db", tmp_path / "b", NOW)
    assert list((tmp_path / "b").iterdir()) == []
