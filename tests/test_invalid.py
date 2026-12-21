"""Missing or invalid input and wrong access: the server refuses with a clear message."""
from conftest import case


@case("TC-13", "Borrow request without a book id", "400 and a message, no record created", "Missing or invalid input")
def test_borrow_missing_book(mona, query, note):
    before = query("SELECT COUNT(*) FROM borrowing")[0][0]
    r = mona.post("/api/borrow", json={})
    after = query("SELECT COUNT(*) FROM borrowing")[0][0]
    note(f"{r.status_code}, '{r.get_json()['error']}', rows {before} -> {after}")
    assert r.status_code == 400 and before == after


@case("TC-14", "Login with a wrong password", "401 Wrong email or password", "Missing or invalid input")
def test_wrong_password(client, note):
    r = client.post("/api/login", json={"role": "member", "email": "mona@example.com", "password": "nope"})
    note(f"{r.status_code}, '{r.get_json()['error']}'")
    assert r.status_code == 401


@case("TC-15", "Register with a bad email", "400 Email format is not valid", "Missing or invalid input")
def test_bad_email(client, query, note):
    r = client.post("/api/register", json={"full_name": "X Y", "email": "not-an-email", "password": "secret1"})
    note(f"{r.status_code}, '{r.get_json()['error']}'")
    assert r.status_code == 400 and "Email" in r.get_json()["error"]


@case("TC-16", "Register with a short password", "400 and a message about 6 characters", "Missing or invalid input")
def test_short_password(client, note):
    r = client.post("/api/register", json={"full_name": "X Y", "email": "x@y.com", "password": "123"})
    note(f"{r.status_code}, '{r.get_json()['error']}'")
    assert r.status_code == 400 and "6" in r.get_json()["error"]


@case("TC-17", "Add a book with an invalid ISBN", "400 and no book added", "Missing or invalid input")
def test_bad_isbn(librarian, query, note):
    before = query("SELECT COUNT(*) FROM books")[0][0]
    r = librarian.post("/api/books", json={"title": "T", "author": "A", "isbn": "12AB", "category_id": 1, "total_copies": 2})
    after = query("SELECT COUNT(*) FROM books")[0][0]
    note(f"{r.status_code}, '{r.get_json()['error']}', books {before} -> {after}")
    assert r.status_code == 400 and before == after


@case("TC-18", "Add a book with negative copies", "400 and no book added", "Missing or invalid input")
def test_negative_copies(librarian, note):
    r = librarian.post("/api/books", json={"title": "T", "author": "A", "isbn": "9781234567897", "category_id": 1, "total_copies": -3})
    note(f"{r.status_code}, '{r.get_json()['error']}'")
    assert r.status_code == 400


@case("TC-19", "Request without logging in", "401 Please log in first", "Missing or invalid input")
def test_not_logged_in(client, note):
    r = client.post("/api/borrow", json={"book_id": 1})
    note(f"{r.status_code}, '{r.get_json()['error']}'")
    assert r.status_code == 401


@case("TC-20", "Member tries a librarian action", "403 and nothing changes", "Missing or invalid input")
def test_member_forbidden(mona, query, note):
    r = mona.post("/api/borrowings/4/approve")
    status = query("SELECT status FROM borrowing WHERE borrow_id = 4")[0][0]
    note(f"{r.status_code}, record 4 is still {status}")
    assert r.status_code == 403 and status == "Pending"


@case("TC-21", "Search text with SQL characters", "200 and no error (parameters are used)", "Missing or invalid input")
def test_sql_text(mona, query, note):
    before = query("SELECT COUNT(*) FROM books")[0][0]
    r = mona.get("/api/books?q=' OR 1=1 --")
    books = query("SELECT COUNT(*) FROM books")[0][0]
    note(f"{r.status_code}, {len(r.get_json())} results, books table still has {books} rows")
    assert r.status_code == 200 and r.get_json() == [] and books == before


@case("TC-40", "Login with a number as password", "400 Password must be text, not 500", "Missing or invalid input")
def test_number_password_login(client, note):
    r = client.post("/api/login", json={"role": "member", "email": "mona@example.com", "password": 123456})
    note(f"{r.status_code}, '{r.get_json()['error']}'")
    assert r.status_code == 400 and r.get_json()["error"] == "Password must be text"


@case("TC-41", "Register with a number as password", "400 and no member added", "Missing or invalid input")
def test_number_password_register(client, query, note):
    before = query("SELECT COUNT(*) FROM members")[0][0]
    r = client.post("/api/register", json={"full_name": "Num Pass", "email": "num.pass@example.com", "password": 123456})
    after = query("SELECT COUNT(*) FROM members")[0][0]
    note(f"{r.status_code}, '{r.get_json()['error']}', members {before} -> {after}")
    assert r.status_code == 400 and before == after


@case("TC-42", "Wrong types: number as a name, decimal copies, decimal book id",
      "400 for all three and nothing saved", "Missing or invalid input")
def test_wrong_types(client, mona, librarian, query, note):
    members_before = query("SELECT COUNT(*) FROM members")[0][0]
    books_before = query("SELECT COUNT(*) FROM books")[0][0]
    reg = client.post("/api/register", json={"full_name": 12345, "email": "num.name@example.com", "password": "secret1"})
    book = librarian.post("/api/books", json={"title": "T", "author": "A", "isbn": "9780000000001", "category_id": 1, "total_copies": 2.9})
    borrow = mona.post("/api/borrow", json={"book_id": 1.9})
    members = query("SELECT COUNT(*) FROM members")[0][0]
    books = query("SELECT COUNT(*) FROM books")[0][0]
    note(f"register {reg.status_code}, add book {book.status_code}, borrow {borrow.status_code}; members {members}, books {books}")
    assert (reg.status_code, book.status_code, borrow.status_code) == (400, 400, 400)
    assert members == members_before and books == books_before
