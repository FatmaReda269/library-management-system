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


def database_url():
    for name in ("DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL"):
        value = os.environ.get(name)
        if value:
            return normalize_url(value)
    return DEFAULT_URL


DATABASE_URL = database_url()


@contextmanager
def get_cursor():
    """One connection per request. Commit if everything worked, roll back if not,
    so a borrow never leaves half of its changes in the database."""
    conn = psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor, connect_timeout=10)
    try:
        cur = conn.cursor()
        yield cur
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
