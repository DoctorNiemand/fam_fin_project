"""Point the app at a temporary database before anything imports it."""
import os
import sys
import tempfile
from pathlib import Path

_directory = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["FAMILY_FINANCE_DB"] = str(Path(_directory.name) / "test.db")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
