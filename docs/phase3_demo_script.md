# Phase 3 demo script (about 4 minutes)

Before the discussion: run `python database/setup_db.py` so the sample data is fresh, then `python run.py`.

1. Start the application and open http://localhost:5000.
2. Log in as a member (mona@example.com / member123). Open a section in the hall and select "Operating System Concepts" (1 copy).
3. Press "Request to borrow". The message says the request was sent.
4. Show the stored result in psql:
   `SELECT borrow_id, book_id, member_id, status FROM borrowing ORDER BY borrow_id DESC LIMIT 1;`
   `SELECT available_copies FROM books WHERE book_id = 5;` (now 0)
5. Log in as the librarian (librarian@example.com / librarian123), Requests tab, approve the request.
6. Log in as another member (omar@example.com / member123) and request the same book. The error "Book not available" appears. Run the two queries again to show nothing changed.
7. Show the tests: `python -m pytest tests -q` (42 passed). Mention TC-34 (two members, last copy) and TC-36 (failure in the middle of a borrow rolls back).

Questions to be ready for: why the row lock is needed, why 409 and not 400, what the database CHECK adds on top of the server check, what happens when PostgreSQL is stopped (503).
