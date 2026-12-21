"""Creates the database (if needed), the tables and the sample data.

Usage:  python database/setup_db.py
It reads DATABASE_URL from the environment, same as the app.

Works with a local PostgreSQL and with Supabase. On Supabase the database
("postgres") already exists, so only the tables and sample data are created,
and the public REST API is closed on our tables (supabase_lockdown.sql).
You can also skip this script and paste database/supabase_setup.sql into the
Supabase SQL Editor instead.
"""
import os
import sys
from urllib.parse import urlparse

import psycopg2
from psycopg2 import sql

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

from app.db import database_url  # noqa: E402

URL = database_url()


def is_supabase(url):
    return "supabase" in (urlparse(url).hostname or "")


def create_database_if_missing():
    parsed = urlparse(URL)
    db_name = parsed.path.lstrip("/")
    if is_supabase(URL) or db_name == "postgres":
        return  # hosted database already exists
    admin_url = parsed._replace(path="/postgres").geturl()
    conn = psycopg2.connect(admin_url)
    conn.autocommit = True
    cur = conn.cursor()
    cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (db_name,))
    if cur.fetchone() is None:
        cur.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(db_name)))
        print("created database", db_name)
    conn.close()


def run_file(cur, name):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        cur.execute(f.read())
    print("ran", name)


def main():
    try:
        create_database_if_missing()
        conn = psycopg2.connect(URL)
        cur = conn.cursor()
        run_file(cur, "schema.sql")
        run_file(cur, "seed.sql")
        run_file(cur, "productive_books.sql")
        if is_supabase(URL):
            run_file(cur, "supabase_lockdown.sql")
        conn.commit()
        conn.close()
    except psycopg2.OperationalError as e:
        print("Could not connect to PostgreSQL:", str(e).strip())
        print("Check that PostgreSQL is running and DATABASE_URL is correct.")
        sys.exit(1)
    print("Database is ready.")


if __name__ == "__main__":
    main()
