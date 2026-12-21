"""Business rules: unavailable book, duplicates, renewals, reservations, deleting used records."""
import threading

from conftest import case

BOOK_OS = 5


def copies(query, book_id):
    return query("SELECT available_copies FROM books WHERE book_id = %s", (book_id,))[0][0]


@case("TC-22", "Borrow a book with no copies left (Phase 1 error case)",
      "409 Book not available, no record, copies stay 0", "Business rule")
def test_unavailable(mona, omar, query, note):
    assert omar.post("/api/borrow", json={"book_id": BOOK_OS}).status_code == 201
    rows_before = query("SELECT COUNT(*) FROM borrowing")[0][0]
    r = mona.post("/api/borrow", json={"book_id": BOOK_OS})
    rows_after = query("SELECT COUNT(*) FROM borrowing")[0][0]
    note(f"{r.status_code} '{r.get_json()['error']}', rows {rows_before} -> {rows_after}, copies {copies(query, BOOK_OS)}")
    assert r.status_code == 409 and r.get_json()["error"] == "Book not available"
    assert rows_before == rows_after and copies(query, BOOK_OS) == 0


@case("TC-23", "Borrow a book the member already holds", "409 and copies not reduced twice", "Business rule")
def test_duplicate_borrow(omar, query, note):
    before = copies(query, 15)
    r = omar.post("/api/borrow", json={"book_id": 15})   # Omar already borrows 1984
    note(f"{r.status_code} '{r.get_json()['error']}', copies {before} -> {copies(query, 15)}")
    assert r.status_code == 409 and copies(query, 15) == before


@case("TC-24", "Register with an email that already exists", "409 already registered", "Business rule")
def test_duplicate_email(client, note):
    r = client.post("/api/register", json={"full_name": "Mona Two", "email": "mona@example.com", "password": "secret1"})
    note(f"{r.status_code} '{r.get_json()['error']}'")
    assert r.status_code == 409


@case("TC-25", "Add a book with a duplicate ISBN", "409 and no second row", "Business rule")
def test_duplicate_isbn(librarian, query, note):
    r = librarian.post("/api/books", json={"title": "Copy", "author": "A", "isbn": "9780132350884", "category_id": 1, "total_copies": 1})
    n = query("SELECT COUNT(*) FROM books WHERE isbn = '9780132350884'")[0][0]
    note(f"{r.status_code} '{r.get_json()['error']}', rows with this ISBN: {n}")
    assert r.status_code == 409 and n == 1


@case("TC-26", "Delete a book that has borrowing records", "409 and the book stays", "Business rule")
def test_delete_used_book(librarian, query, note):
    r = librarian.delete("/api/books/1")
    n = query("SELECT COUNT(*) FROM books WHERE book_id = 1")[0][0]
    note(f"{r.status_code} '{r.get_json()['error']}', book still exists: {n == 1}")
    assert r.status_code == 409 and n == 1


@case("TC-27", "Delete a category that still has books", "409 and the category stays", "Business rule")
def test_delete_used_category(librarian, note):
    r = librarian.delete("/api/categories/1")
    note(f"{r.status_code} '{r.get_json()['error']}'")
    assert r.status_code == 409


@case("TC-28", "Renew the same book twice", "Second renewal 409", "Business rule")
def test_renew_twice(omar, query, note):
    first = omar.post("/api/borrowings/2/renew")
    second = omar.post("/api/borrowings/2/renew")
    count = query("SELECT renewal_count FROM borrowing WHERE borrow_id = 2")[0][0]
    note(f"first {first.status_code}, second {second.status_code} '{second.get_json()['error']}', renewal_count {count}")
    assert first.status_code == 200 and second.status_code == 409 and count == 1


@case("TC-29", "Renew an overdue book", "409 return it instead", "Business rule")
def test_renew_overdue(mona, note):
    r = mona.post("/api/borrowings/1/renew")
    note(f"{r.status_code} '{r.get_json()['error']}'")
    assert r.status_code == 409


@case("TC-30", "Renew a book while another member is waiting", "409 Cannot renew", "Business rule")
def test_renew_with_waiting(omar, laila, librarian, query, note):
    # book 9 has one copy: the librarian lends it to Omar, then Laila joins the queue
    librarian.post("/api/borrow/direct", json={"member_id": 2, "book_id": 9})
    reserve = laila.post("/api/reserve", json={"book_id": 9})
    bid = query("SELECT borrow_id FROM borrowing WHERE book_id = 9 AND member_id = 2")[0][0]
    r = omar.post(f"/api/borrowings/{bid}/renew")
    note(f"reserve {reserve.status_code}, renew {r.status_code} '{r.get_json()['error']}'")
    assert reserve.status_code == 201 and r.status_code == 409


@case("TC-31", "Reserve a book that has free copies", "409 request it instead", "Business rule")
def test_reserve_free_book(mona, note):
    r = mona.post("/api/reserve", json={"book_id": 2})
    note(f"{r.status_code} '{r.get_json()['error']}'")
    assert r.status_code == 409


@case("TC-32", "Reserve the same book twice", "Second reservation 409, one Waiting row", "Business rule")
def test_double_reserve(mona, omar, query, note):
    assert omar.post("/api/borrow", json={"book_id": BOOK_OS}).status_code == 201
    first = mona.post("/api/reserve", json={"book_id": BOOK_OS})
    second = mona.post("/api/reserve", json={"book_id": BOOK_OS})
    n = query("SELECT COUNT(*) FROM reservations WHERE book_id = %s AND member_id = 1 AND status = 'Waiting'", (BOOK_OS,))[0][0]
    note(f"first {first.status_code}, second {second.status_code}, waiting rows {n}")
    assert first.status_code == 201 and second.status_code == 409 and n == 1


@case("TC-33", "Approve a record that is not Pending", "409 and status unchanged", "Business rule")
def test_approve_wrong_state(librarian, query, note):
    r = librarian.post("/api/borrowings/2/approve")    # already Borrowed
    status = query("SELECT status FROM borrowing WHERE borrow_id = 2")[0][0]
    note(f"{r.status_code} '{r.get_json()['error']}', status {status}")
    assert r.status_code == 409 and status == "Borrowed"


@case("TC-34", "Two members request the last copy at the same moment",
      "Exactly one 201 and one 409, available copies 0 (never negative)", "Business rule")
def test_last_copy_race(app, query, note):
    codes = []

    def go(email):
        c = app.test_client()
        c.post("/api/login", json={"role": "member", "email": email, "password": "member123"})
        codes.append(c.post("/api/borrow", json={"book_id": BOOK_OS}).status_code)

    threads = [threading.Thread(target=go, args=(e,)) for e in ("mona@example.com", "omar@example.com")]
    for t in threads: t.start()
    for t in threads: t.join()
    note(f"status codes {sorted(codes)}, copies left {copies(query, BOOK_OS)}")
    assert sorted(codes) == [201, 409] and copies(query, BOOK_OS) == 0
