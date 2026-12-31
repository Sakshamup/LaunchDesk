"""Database connection management and schema initialization (SQLite & PostgreSQL)."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from backend.app.core.exceptions import DatabaseError


def _is_postgres_url(raw: str) -> bool:
    return raw.startswith(("postgresql://", "postgres://", "postgresql+psycopg://"))


def _normalize_postgres_url(raw: str) -> str:
    if raw.startswith("postgresql+psycopg://"):
        return "postgresql://" + raw[len("postgresql+psycopg://") :]
    if raw.startswith("postgres://"):
        return "postgresql://" + raw[len("postgres://") :]
    return raw


def _resolve_sqlite_path(database_url: str | None = None) -> str:
    """Extract a filesystem path (or ':memory:') from a database URL or env var."""
    raw = database_url or os.getenv("DATABASE_URL", "launchdesk.db")
    for prefix in ("sqlite+aiosqlite:///", "sqlite:///"):
        if raw.startswith(prefix):
            return raw[len(prefix) :]
    return raw


class DatabaseManager:
    """Manages SQLite or PostgreSQL connections, transactions, and schema initialization."""

    def __init__(self, database_url: str | None = None) -> None:
        raw = database_url or os.getenv("DATABASE_URL", "launchdesk.db")
        self.is_postgres = _is_postgres_url(raw)
        self.placeholder = "%s" if self.is_postgres else "?"

        if self.is_postgres:
            self.postgres_url = _normalize_postgres_url(raw)
            self.db_path = self.postgres_url
            self._is_memory = False
            self._memory_conn = None
        else:
            self.postgres_url = ""
            self.db_path = _resolve_sqlite_path(raw)
            self._is_memory = self.db_path == ":memory:"
            self._memory_conn: sqlite3.Connection | None = None
            if not self._is_memory:
                parent = Path(self.db_path).parent
                if str(parent) not in ("", "."):
                    parent.mkdir(parents=True, exist_ok=True)

    def _create_sqlite_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=30.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        if not self._is_memory:
            conn.execute("PRAGMA journal_mode = WAL;")
        return conn

    def _create_postgres_connection(self) -> Any:
        try:
            import psycopg
            from psycopg.rows import dict_row
        except ImportError as exc:
            raise DatabaseError(
                "PostgreSQL driver 'psycopg' is not installed. Install psycopg[binary]."
            ) from exc
        return psycopg.connect(self.postgres_url, row_factory=dict_row, connect_timeout=10)

    @contextmanager
    def get_connection(self) -> Iterator[Any]:
        """Yield a managed database connection with automatic commit/rollback."""
        if self.is_postgres:
            conn: Any = None
            try:
                conn = self._create_postgres_connection()
                yield conn
                conn.commit()
            except Exception as exc:
                if conn is not None:
                    conn.rollback()
                if isinstance(exc, DatabaseError):
                    raise
                raise DatabaseError(f"Database operation failed: {exc}") from exc
            finally:
                if conn is not None:
                    conn.close()
            return

        if self._is_memory:
            if self._memory_conn is None:
                self._memory_conn = self._create_sqlite_connection()
            conn = self._memory_conn
            try:
                yield conn
                conn.commit()
            except sqlite3.Error as exc:
                conn.rollback()
                raise DatabaseError(f"Database operation failed: {exc}") from exc
            except Exception:
                conn.rollback()
                raise
            return

        sqlite_conn: sqlite3.Connection | None = None
        try:
            sqlite_conn = self._create_sqlite_connection()
            yield sqlite_conn
            sqlite_conn.commit()
        except sqlite3.Error as exc:
            if sqlite_conn is not None:
                sqlite_conn.rollback()
            raise DatabaseError(f"Database operation failed: {exc}") from exc
        except Exception:
            if sqlite_conn is not None:
                sqlite_conn.rollback()
            raise
        finally:
            if sqlite_conn is not None:
                sqlite_conn.close()

    def close(self) -> None:
        """Close persistent in-memory connection if open."""
        if self._memory_conn is not None:
            self._memory_conn.close()
            self._memory_conn = None

    def initialize(self) -> None:
        """Create required database tables and indexes if they do not exist."""
        statements = (
            """
            CREATE TABLE IF NOT EXISTS campaigns (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                business_name TEXT NOT NULL,
                campaign_type TEXT NOT NULL,
                description TEXT NOT NULL,
                offer_details TEXT NOT NULL,
                call_to_action TEXT NOT NULL,
                start_date TEXT,
                end_date TEXT,
                status TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'published', 'archived')),
                public_slug TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns (status)",
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_campaigns_public_slug ON campaigns (public_slug)",
        )
        with self.get_connection() as conn:
            for stmt in statements:
                conn.execute(stmt)
            self._migrate_cover_image_column(conn)

    def _migrate_cover_image_column(self, conn: Any) -> None:
        """Safely add cover_image column to existing campaigns tables without losing data."""
        if self.is_postgres:
            conn.execute("ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS cover_image TEXT")
            return
        rows = conn.execute("PRAGMA table_info(campaigns)").fetchall()
        columns = {row["name"] for row in rows}
        if "cover_image" not in columns:
            conn.execute("ALTER TABLE campaigns ADD COLUMN cover_image TEXT")
