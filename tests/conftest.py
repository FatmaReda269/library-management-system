"""Test setup. The tests run on a separate database (library_test) that is
reset from schema.sql and seed.sql before every test, so the real library
database is never touched."""
import json
import os
import sys

import psycopg2
import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

TEST_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/library_test"
)
# the app reads DATABASE_URL when app.db is imported, so set it first
os.environ["DATABASE_URL"] = TEST_URL

if not TEST_URL.rsplit("/", 1)[-1].endswith("_test"):
    raise SystemExit("Refusing to run: the test database name must end with _test")

from app import create_app  # noqa: E402

RESULTS = []


def _run_sql_file(cur, name):
    with open(os.path.join(ROOT, "database", name), encoding="utf-8") as f:
        cur.execute(f.read())


@pytest.fixture(autouse=True)
def fresh_db():
    conn = psycopg2.connect(TEST_URL)
    cur = conn.cursor()
    _run_sql_file(cur, "schema.sql")
    _run_sql_file(cur, "seed.sql")
    conn.commit()
    conn.close()
    yield


@pytest.fixture
def app():
    return create_app()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def query():
    """Run a SELECT on the test database and return rows as tuples."""
    def run(sql, params=()):
        conn = psycopg2.connect(TEST_URL)
        cur = conn.cursor()
        cur.execute(sql, params)
        rows = cur.fetchall()
        conn.close()
        return rows
    return run


def _login(app, role, email, password):
    c = app.test_client()
    r = c.post("/api/login", json={"role": role, "email": email, "password": password})
    assert r.status_code == 200, r.get_json()
    return c


@pytest.fixture
def librarian(app):
    return _login(app, "librarian", "librarian@example.com", "librarian123")


@pytest.fixture
def mona(app):
    return _login(app, "member", "mona@example.com", "member123")


@pytest.fixture
def omar(app):
    return _login(app, "member", "omar@example.com", "member123")


@pytest.fixture
def laila(app):
    return _login(app, "member", "laila@example.com", "member123")


@pytest.fixture
def note(request):
    """Tests call note("what really happened") so the report shows the actual result."""
    def write(text):
        request.node.actual_note = text
    return write


def case(case_id, title, expected, kind):
    """Marks a test with its case id, title, expected result and kind."""
    def deco(fn):
        fn.case_info = dict(id=case_id, title=title, expected=expected, kind=kind)
        return fn
    return deco


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    rep = outcome.get_result()
    if rep.when != "call" and not (rep.when == "setup" and rep.failed):
        return
    info = getattr(item.function, "case_info", None)
    if not info:
        return
    RESULTS.append(dict(
        **info,
        actual=getattr(item, "actual_note", ""),
        status="PASS" if rep.passed else "FAIL",
        detail="" if rep.passed else str(rep.longrepr)[-400:],
    ))


def pytest_sessionfinish(session, exitstatus):
    out = os.path.join(ROOT, "docs", "test_results.json")
    RESULTS.sort(key=lambda r: r["id"])
    with open(out, "w", encoding="utf-8") as f:
        json.dump(RESULTS, f, indent=2, ensure_ascii=False)
