"""Database connection helper.

Works with a local PostgreSQL and with Supabase (hosted PostgreSQL).
The connection string is read from the first of these environment variables
that is set:

  DATABASE_URL       - set it yourself (recommended)
  POSTGRES_URL       - set automatically by the Vercel <-> Supabase integration
  SUPABASE_DB_URL    - alternative name

On Vercel use the Supabase *Transaction pooler* string (port 6543). Each
serverless call opens one short connection and the pooler shares the real
database connections, so the free plan's connection limit is never hit.
"""
import os
from contextlib import contextmanager
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import psycopg2
from psycopg2.extras import RealDictCursor

DEFAULT_URL = "postgresql://postgres:postgres@localhost:5432/library"

# libpq (psycopg2) refuses unknown URL parameters, but the Supabase / Vercel
# strings sometimes carry extra ones such as "supa=base-pooler.x" or
# "pgbouncer=true". Keep only the ones libpq understands.
_LIBPQ_PARAMS = {
    "sslmode", "sslrootcert", "sslcert", "sslkey", "connect_timeout",
    "application_name", "options", "target_session_attrs", "keepalives",
    "keepalives_idle", "keepalives_interval", "keepalives_count",
}

_LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", ""}


def normalize_url(url):
    """Drop parameters libpq does not know and require SSL for remote hosts."""
    parsed = urlparse(url)
    params = {k: v for k, v in parse_qsl(parsed.query) if k in _LIBPQ_PARAMS}
    if (parsed.hostname or "") not in _LOCAL_HOSTS:
        params.setdefault("sslmode", "require")
    # psycopg2 understands "postgresql://" and "postgres://"
    return urlunparse(parsed._replace(query=urlencode(params)))


def database_url_configured():
    """True when one of the connection variables is set (always needed on Vercel)."""
    return any(os.environ.get(n) for n in ("DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL"))


def database_url():
    for name in ("DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL"):
        value = os.environ.get(name)
        if value:
            return normalize_url(value.strip())
    return DEFAULT_URL


DATABASE_URL = database_url()


_schema_ok = False


def _ensure_schema(conn):
    """Version 2 added two optional columns to books (cover_url, description).
    If the database is still on version 1, add them once, so the app works
    even before database/productive_books.sql has been run. Never fails a request."""
    global _schema_ok
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS n FROM information_schema.columns "
                        "WHERE table_name = 'books' AND column_name IN ('cover_url', 'description')")
            if cur.fetchone()["n"] < 2:
                cur.execute("ALTER TABLE books ADD COLUMN IF NOT EXISTS cover_url VARCHAR(300)")
                cur.execute("ALTER TABLE books ADD COLUMN IF NOT EXISTS description VARCHAR(600)")
        conn.commit()
        _schema_ok = True
    except Exception:
        conn.rollback()


@contextmanager
def get_cursor():
    """One connection per request. Commit if everything worked, roll back if not,
    so a borrow never leaves half of its changes in the database."""
    conn = psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor, connect_timeout=10)
    if not _schema_ok:
        _ensure_schema(conn)
    try:
        cur = conn.cursor()
        yield cur
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
