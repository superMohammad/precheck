"""The single database connector class.

One shared connection, serialized by a lock (FastAPI runs sync endpoints in a
threadpool; demo-scale traffic does not justify a pool). All repository
functions take an explicit `Db` argument and run inside `db.tx()`.
"""

import sqlite3
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from importlib.resources import files
from pathlib import Path


class Db:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._depth = 0
        self._conn = sqlite3.connect(path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA foreign_keys = ON")
        self._conn.execute("PRAGMA journal_mode = WAL")

    @contextmanager
    def tx(self) -> Iterator[sqlite3.Connection]:
        """Serialized, reentrant transaction: only the outermost `tx()` commits or
        rolls back, so callers can wrap several self-committing repo helpers in one
        `with db.tx():` block and have them commit or roll back together."""
        with self._lock:
            self._depth += 1
            try:
                yield self._conn
            except BaseException:
                if self._depth == 1:
                    self._conn.rollback()
                raise
            else:
                if self._depth == 1:
                    self._conn.commit()
            finally:
                self._depth -= 1

    def create_schema(self) -> None:
        schema_sql = files("loan_server.db").joinpath("schema.sql").read_text(encoding="utf-8")
        with self.tx() as conn:
            conn.executescript(schema_sql)

    def close(self) -> None:
        with self._lock:
            self._conn.close()
