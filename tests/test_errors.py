"""Server and database errors: clear message and no wrong or duplicate records."""
import psycopg2
from conftest import case

from app import db, data_access as da


@case("TC-35", "Database is down", "503 with a short message, no crash", "Server / database error")
def test_db_down(mona, monkeypatch, note):
    monkeypatch.setattr(db, "DATABASE_URL", "postgresql://postgres:postgres@localhost:5999/library_test")
    r = mona.get("/api/books")
    note(f"{r.status_code} '{r.get_json()['error']}'")
    assert r.status_code == 503 and "database" in r.get_json()["error"].lower()


@case("TC-36", "Failure in the middle of a borrow (after the insert)",
      "500 message, transaction rolled back: no borrowing row, copies unchanged", "Server / database error")
def test_rollback(mona, query, monkeypatch, note):
    def boom(cur, book_id, delta):
        raise psycopg2.Error("simulated failure")
    monkeypatch.setattr(da, "change_copies", boom)
    rows = query("SELECT COUNT(*) FROM borrowing")[0][0]
    copies = query("SELECT available_copies FROM books WHERE book_id = 5")[0][0]
    r = mona.post("/api/borrow", json={"book_id": 5})
    rows2 = query("SELECT COUNT(*) FROM borrowing")[0][0]
    copies2 = query("SELECT available_copies FROM books WHERE book_id = 5")[0][0]
    note(f"{r.status_code} '{r.get_json()['error']}', rows {rows} -> {rows2}, copies {copies} -> {copies2}")
    assert r.status_code == 500 and rows == rows2 and copies == copies2


@case("TC-37", "Double click: the same request sent twice", "One 201, one 409, one record only", "Server / database error")
def test_double_submit(mona, query, note):
    a = mona.post("/api/borrow", json={"book_id": 2})
    b = mona.post("/api/borrow", json={"book_id": 2})
    n = query("SELECT COUNT(*) FROM borrowing WHERE book_id = 2 AND member_id = 1 AND status = 'Pending'")[0][0]
    note(f"{a.status_code} then {b.status_code}, pending rows {n}")
    assert (a.status_code, b.status_code) == (201, 409) and n == 1


@case("TC-38", "Request body is not JSON", "400 and a message", "Server / database error")
def test_not_json(mona, note):
    r = mona.post("/api/borrow", data="book_id=1", content_type="text/plain")
    note(f"{r.status_code} '{r.get_json()['error']}'")
    assert r.status_code == 400


@case("TC-39", "Database CHECK blocks negative available copies", "Database refuses the update", "Server / database error")
def test_db_check(query, note):
    try:
        query("UPDATE books SET available_copies = -1 WHERE book_id = 1")
        refused = False
    except psycopg2.errors.CheckViolation:
        refused = True
    note("CHECK constraint chk_available refused the update" if refused else "update was accepted")
    assert refused
