"""Valid input: the normal workflows work and the database changes as expected."""
from conftest import case

BOOK_OS = 5      # Operating System Concepts, 1 copy
BOOK_CLEAN = 1   # Clean Code


def copies(query, book_id):
    return query("SELECT available_copies FROM books WHERE book_id = %s", (book_id,))[0][0]


@case("TC-01", "Librarian login", "200 and role librarian", "Valid input")
def test_librarian_login(app, note):
    r = app.test_client().post("/api/login", json={
        "role": "librarian", "email": "librarian@example.com", "password": "librarian123"})
    note(f"{r.status_code}, role {r.get_json()['role']}")
    assert r.status_code == 200 and r.get_json()["role"] == "librarian"


@case("TC-02", "Member login", "200 and role member", "Valid input")
def test_member_login(app, note):
    r = app.test_client().post("/api/login", json={
        "role": "member", "email": "mona@example.com", "password": "member123"})
    note(f"{r.status_code}, role {r.get_json()['role']}")
    assert r.status_code == 200 and r.get_json()["role"] == "member"


@case("TC-03", "Register a new member", "201 and a new row in members", "Valid input")
def test_register(client, query, note):
    r = client.post("/api/register", json={
        "full_name": "Test Student", "email": "Test.Student@Example.com", "password": "secret1"})
    rows = query("SELECT email FROM members WHERE email = 'test.student@example.com'")
    note(f"{r.status_code}, {len(rows)} row saved (email stored in lower case)")
    assert r.status_code == 201 and len(rows) == 1


@case("TC-04", "Search by title", "200 and Clean Code is in the result", "Valid input")
def test_search(mona, note):
    r = mona.get("/api/books?q=clean")
    titles = [b["title"] for b in r.get_json()]
    note(f"{r.status_code}, results: {titles}")
    assert r.status_code == 200 and "Clean Code" in titles


@case("TC-05", "Request an available book (Borrow Book workflow)",
      "201, record Pending, available copies 1 -> 0", "Valid input")
def test_request_borrow(mona, query, note):
    before = copies(query, BOOK_OS)
    r = mona.post("/api/borrow", json={"book_id": BOOK_OS})
    after = copies(query, BOOK_OS)
    status = query("SELECT status FROM borrowing WHERE book_id = %s AND member_id = 1 ORDER BY borrow_id DESC LIMIT 1", (BOOK_OS,))[0][0]
    note(f"{r.status_code}, status {status}, copies {before} -> {after}")
    assert r.status_code == 201 and status == "Pending" and (before, after) == (1, 0)


@case("TC-06", "Librarian approves a pending request", "200 and status Borrowed", "Valid input")
def test_approve(librarian, query, note):
    r = librarian.post("/api/borrowings/4/approve")
    status = query("SELECT status FROM borrowing WHERE borrow_id = 4")[0][0]
    note(f"{r.status_code}, status {status}")
    assert r.status_code == 200 and status == "Borrowed"


@case("TC-07", "Librarian records a return",
      "200, status Returned, return_date set, copies +1", "Valid input")
def test_return(librarian, query, note):
    before = copies(query, 15)
    r = librarian.post("/api/borrowings/2/return")
    status, ret = query("SELECT status, return_date FROM borrowing WHERE borrow_id = 2")[0]
    after = copies(query, 15)
    note(f"{r.status_code}, status {status}, return_date set: {ret is not None}, copies {before} -> {after}")
    assert r.status_code == 200 and status == "Returned" and ret is not None and after == before + 1


@case("TC-08", "Librarian records a direct borrow", "201, status Borrowed, copies -1", "Valid input")
def test_direct_borrow(librarian, query, note):
    before = copies(query, BOOK_OS)
    r = librarian.post("/api/borrow/direct", json={"member_id": 3, "book_id": BOOK_OS})
    after = copies(query, BOOK_OS)
    status = query("SELECT status FROM borrowing WHERE book_id = %s AND member_id = 3 AND status <> 'Returned'", (BOOK_OS,))[0][0]
    note(f"{r.status_code}, status {status}, copies {before} -> {after}")
    assert r.status_code == 201 and status == "Borrowed" and after == before - 1


@case("TC-09", "Member renews a borrowed book once", "200, renewal_count 1, due date +7 days", "Valid input")
def test_renew(omar, query, note):
    due_before = query("SELECT due_date FROM borrowing WHERE borrow_id = 2")[0][0]
    r = omar.post("/api/borrowings/2/renew")
    due_after, count = query("SELECT due_date, renewal_count FROM borrowing WHERE borrow_id = 2")[0]
    note(f"{r.status_code}, renewal_count {count}, due date moved {(due_after - due_before).days} days")
    assert r.status_code == 200 and count == 1 and (due_after - due_before).days == 7


@case("TC-10", "Reservation queue: returned copy goes to the first waiting member",
      "Laila gets a Pending record and her reservation becomes Fulfilled", "Valid input")
def test_queue(mona, laila, librarian, query, note):
    assert mona.post("/api/borrow", json={"book_id": BOOK_OS}).status_code == 201
    rr = laila.post("/api/reserve", json={"book_id": BOOK_OS})
    borrow_id = query("SELECT borrow_id FROM borrowing WHERE book_id = %s AND member_id = 1 AND status = 'Pending'", (BOOK_OS,))[0][0]
    rej = librarian.post(f"/api/borrowings/{borrow_id}/reject")
    rec = query("SELECT status FROM borrowing WHERE book_id = %s AND member_id = 3", (BOOK_OS,))
    res = query("SELECT status FROM reservations WHERE book_id = %s AND member_id = 3", (BOOK_OS,))[0][0]
    note(f"reserve {rr.status_code}, reject {rej.status_code}, Laila record {rec[0][0]}, reservation {res}")
    assert rr.status_code == 201 and rec == [("Pending",)] and res == "Fulfilled"


@case("TC-11", "Librarian dashboard", "200 and totals match the database", "Valid input")
def test_dashboard(librarian, query, note):
    d = librarian.get("/api/dashboard").get_json()
    books = query("SELECT COUNT(*) FROM books")[0][0]
    members = query("SELECT COUNT(*) FROM members")[0][0]
    note(f"books {d['books']}/{books}, members {d['members']}/{members}, borrowed {d['borrowed']}, overdue {d['overdue']}")
    assert d["books"] == books and d["members"] == members and d["overdue"] == 1


@case("TC-12", "Member sees only their own borrowing history", "Only Mona's records", "Valid input")
def test_history(mona, note):
    rows = mona.get("/api/borrowings").get_json()
    names = {r["member_name"] for r in rows}
    note(f"{len(rows)} records, members: {sorted(names)}")
    assert names == {"Mona Adel"} and len(rows) == 2
