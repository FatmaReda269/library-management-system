"""Business logic tier: validation and the borrowing rules.
Every function opens its own database transaction and raises LMSError when
a request is not valid, so the route can send a clear error back."""
import re

import psycopg2
from psycopg2 import errors
from werkzeug.security import check_password_hash, generate_password_hash

from . import data_access as da
from .db import get_cursor

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# PostgreSQL 18+ reports an ON DELETE RESTRICT block as RestrictViolation (23001);
# older versions reported ForeignKeyViolation (23503). Handle both.
RESTRICT_ERRORS = (errors.ForeignKeyViolation, errors.RestrictViolation)


class LMSError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


# ---------- small validation helpers ----------

def clean_text(value, field, max_len, required=True):
    if value is None:
        value = ""
    elif isinstance(value, str):
        value = value.strip()
    else:
        raise LMSError(f"{field} must be text")
    if required and not value:
        raise LMSError(f"{field} is required")
    if len(value) > max_len:
        raise LMSError(f"{field} must be at most {max_len} characters")
    return value


def to_int(value, field, minimum=None):
    # Accept JSON integers and whole-number strings only. Booleans and decimals
    # like 2.9 are refused instead of being silently truncated.
    if isinstance(value, bool):
        raise LMSError(f"{field} must be a whole number")
    if isinstance(value, int):
        number = value
    elif isinstance(value, str) and re.fullmatch(r"[+-]?\d+", value.strip()):
        number = int(value)
    else:
        raise LMSError(f"{field} must be a whole number")
    if minimum is not None and number < minimum:
        raise LMSError(f"{field} must be at least {minimum}")
    return number


def check_email(email):
    email = clean_text(email, "Email", 120).lower()
    if not EMAIL_RE.match(email):
        raise LMSError("Email format is not valid")
    return email


# ---------- login and registration ----------

def login(role, email, password):
    if role not in ("member", "librarian"):
        raise LMSError("Choose Member or Librarian")
    email = check_email(email)
    if not password:
        raise LMSError("Password is required")
    if not isinstance(password, str):
        raise LMSError("Password must be text")
    with get_cursor() as cur:
        user = da.find_user_by_email(cur, role, email)
    # same message for wrong email and wrong password
    if user is None or not check_password_hash(user["password_hash"], password):
        raise LMSError("Wrong email or password", 401)
    return {"id": user["id"], "name": user["full_name"], "role": role}


def register_member(full_name, email, password, phone):
    full_name = clean_text(full_name, "Full name", 100)
    email = check_email(email)
    phone = clean_text(phone, "Phone", 20, required=False) or None
    # check the type before len(), otherwise a JSON number for password crashes with 500
    if not isinstance(password, str) or len(password) < 6:
        raise LMSError("Password must be at least 6 characters")
    try:
        with get_cursor() as cur:
            m = da.insert_member(cur, full_name, email, generate_password_hash(password), phone)
    except errors.UniqueViolation:
        raise LMSError("This email is already registered", 409)
    return {"id": m["id"], "name": m["full_name"], "role": "member"}


# ---------- catalogue ----------

def search_books(q, category_id):
    q = (q or "").strip()[:100]
    cat = to_int(category_id, "Category") if category_id not in (None, "") else None
    with get_cursor() as cur:
        return da.search_books(cur, q, cat)


def get_book(book_id):
    with get_cursor() as cur:
        book = da.get_book(cur, book_id)
    if not book:
        raise LMSError("Book not found", 404)
    return book


def _book_fields(data):
    title = clean_text(data.get("title"), "Title", 150)
    author = clean_text(data.get("author"), "Author", 100)
    isbn = clean_text(data.get("isbn"), "ISBN", 20).replace("-", "").replace(" ", "")
    # ISBN-10 is 9 digits and a digit or X; ISBN-13 is 13 digits
    if not (re.fullmatch(r"\d{13}", isbn) or re.fullmatch(r"\d{9}[\dXx]", isbn)):
        raise LMSError("ISBN must be 10 characters (last may be X) or 13 digits")
    category_id = to_int(data.get("category_id"), "Category")
    total = to_int(data.get("total_copies"), "Total copies", 0)
    return title, author, isbn, category_id, total


def _book_extras(data):
    """Optional cover link and description. A key that is not sent at all is
    returned as None, which means "keep what is stored" when editing."""
    extras = {}
    if "cover_url" in data:
        url = clean_text(data.get("cover_url"), "Cover URL", 300, required=False)
        if url and not re.fullmatch(r"https?://\S+", url):
            raise LMSError("Cover URL must start with http:// or https://")
        extras["cover_url"] = url or None
    if "description" in data:
        text = clean_text(data.get("description"), "Description", 600, required=False)
        extras["description"] = text or None
    return extras


def add_book(data):
    title, author, isbn, category_id, total = _book_fields(data)
    extras = _book_extras(data)
    try:
        with get_cursor() as cur:
            book_id = da.insert_book(cur, title, author, isbn, category_id, total,
                                     extras.get("cover_url"), extras.get("description"))
            return da.get_book(cur, book_id)
    except errors.UniqueViolation:
        raise LMSError("A book with this ISBN already exists", 409)
    except errors.ForeignKeyViolation:
        raise LMSError("Category does not exist", 400)


def edit_book(book_id, data):
    title, author, isbn, category_id, total = _book_fields(data)
    extras = _book_extras(data)
    try:
        with get_cursor() as cur:
            book = da.lock_book(cur, book_id)
            if not book:
                raise LMSError("Book not found", 404)
            out = book["total_copies"] - book["available_copies"]  # copies that are out
            if total < out:
                raise LMSError(f"{out} {'copy is' if out == 1 else 'copies are'} currently borrowed, total cannot be less than that", 409)
            da.update_book(cur, book_id, title, author, isbn, category_id, total, total - out, extras)
            _offer_copies(cur, book_id)
            return da.get_book(cur, book_id)
    except errors.UniqueViolation:
        raise LMSError("A book with this ISBN already exists", 409)
    except errors.ForeignKeyViolation:
        raise LMSError("Category does not exist", 400)


def remove_book(book_id):
    try:
        with get_cursor() as cur:
            if da.delete_book(cur, book_id) == 0:
                raise LMSError("Book not found", 404)
    except RESTRICT_ERRORS:
        raise LMSError("This book has borrowing records or reservations, so it cannot be deleted", 409)


def list_categories():
    with get_cursor() as cur:
        return da.list_categories(cur)


def add_category(name):
    name = clean_text(name, "Category name", 60)
    try:
        with get_cursor() as cur:
            return da.insert_category(cur, name)
    except errors.UniqueViolation:
        raise LMSError("This category already exists", 409)


def edit_category(category_id, name):
    name = clean_text(name, "Category name", 60)
    try:
        with get_cursor() as cur:
            row = da.update_category(cur, category_id, name)
    except errors.UniqueViolation:
        raise LMSError("This category already exists", 409)
    if not row:
        raise LMSError("Category not found", 404)
    return row


def remove_category(category_id):
    try:
        with get_cursor() as cur:
            if da.delete_category(cur, category_id) == 0:
                raise LMSError("Category not found", 404)
    except RESTRICT_ERRORS:
        raise LMSError("This category still has books, move or delete them first", 409)


# ---------- borrowing workflow ----------

def _offer_copies(cur, book_id):
    """Give free copies to the members in the queue, first come first served.
    The member gets a Pending borrow record, so the copy stays taken until the librarian hands it over."""
    names = []
    while True:
        book = da.lock_book(cur, book_id)
        if book["available_copies"] <= 0:
            break
        waiting = da.first_waiting(cur, book_id)
        if not waiting:
            break
        if da.active_borrow_exists(cur, book_id, waiting["member_id"]):
            da.set_reservation_status(cur, waiting["reservation_id"], "Cancelled")
            continue
        da.set_reservation_status(cur, waiting["reservation_id"], "Fulfilled")
        da.insert_borrow(cur, book_id, waiting["member_id"], None, "Pending")
        da.change_copies(cur, book_id, -1)
        names.append(da.get_member(cur, waiting["member_id"])["full_name"])
    return names


def _create_borrow(book_id, member_id, librarian_id, status):
    """Insert the borrowing row and lower available_copies in ONE transaction."""
    book_id = to_int(book_id, "Book")
    try:
        with get_cursor() as cur:
            book = da.lock_book(cur, book_id)           # row lock
            if not book:
                raise LMSError("Book not found", 404)
            if not da.get_member(cur, member_id):
                raise LMSError("Member not found", 404)
            if book["available_copies"] <= 0:
                raise LMSError("Book not available", 409)
            if da.active_borrow_exists(cur, book_id, member_id):
                raise LMSError("This member already has this book", 409)
            borrow_id = da.insert_borrow(cur, book_id, member_id, librarian_id, status)
            da.change_copies(cur, book_id, -1)
            return da.get_borrow(cur, borrow_id)
    except errors.UniqueViolation:
        # two identical requests at the same time (double click, retry)
        raise LMSError("This member already has this book", 409)


def request_borrow(member_id, book_id):
    return _create_borrow(book_id, member_id, None, "Pending")


def direct_borrow(librarian_id, member_id, book_id):
    member_id = to_int(member_id, "Member")
    return _create_borrow(book_id, member_id, librarian_id, "Borrowed")


def approve(borrow_id, librarian_id):
    with get_cursor() as cur:
        row = da.lock_borrow(cur, borrow_id)
        if not row:
            raise LMSError("Borrow record not found", 404)
        if row["status"] != "Pending":
            raise LMSError(f"Only pending requests can be approved (this one is {row['status']})", 409)
        da.set_borrow_status(cur, borrow_id, "Borrowed", librarian_id)
        return da.get_borrow(cur, borrow_id)


def reject(borrow_id, librarian_id):
    with get_cursor() as cur:
        row = da.lock_borrow(cur, borrow_id)
        if not row:
            raise LMSError("Borrow record not found", 404)
        if row["status"] != "Pending":
            raise LMSError(f"Only pending requests can be rejected (this one is {row['status']})", 409)
        da.lock_book(cur, row["book_id"])
        da.set_borrow_status(cur, borrow_id, "Rejected", librarian_id)
        da.change_copies(cur, row["book_id"], +1)        # the copy goes back
        names = _offer_copies(cur, row["book_id"])
        record = da.get_borrow(cur, borrow_id)
        record["offered_to"] = names[0] if names else None
        return record


def return_book(borrow_id, librarian_id):
    with get_cursor() as cur:
        row = da.lock_borrow(cur, borrow_id)
        if not row:
            raise LMSError("Borrow record not found", 404)
        if row["status"] != "Borrowed":
            raise LMSError(f"Only borrowed books can be returned (this one is {row['status']})", 409)
        da.lock_book(cur, row["book_id"])
        da.set_borrow_status(cur, borrow_id, "Returned", librarian_id, set_return_date=True)
        da.change_copies(cur, row["book_id"], +1)
        names = _offer_copies(cur, row["book_id"])
        record = da.get_borrow(cur, borrow_id)
        record["offered_to"] = names[0] if names else None
        return record


def renew(borrow_id, member_id):
    with get_cursor() as cur:
        row = da.lock_borrow(cur, borrow_id)
        if not row or row["member_id"] != member_id:
            raise LMSError("Borrow record not found", 404)
        if row["status"] != "Borrowed":
            raise LMSError("Only borrowed books can be renewed", 409)
        if row["renewal_count"] >= 1:
            raise LMSError("This book was already renewed once", 409)
        if da.get_borrow(cur, borrow_id)["is_overdue"]:
            raise LMSError("This book is overdue, please return it instead of renewing", 409)
        da.lock_book(cur, row["book_id"])
        if da.has_waiting(cur, row["book_id"]):
            raise LMSError("Cannot renew, another member is waiting for this book", 409)
        da.renew_borrow(cur, borrow_id)
        return da.get_borrow(cur, borrow_id)


def reserve(member_id, book_id):
    book_id = to_int(book_id, "Book")
    with get_cursor() as cur:
        book = da.lock_book(cur, book_id)
        if not book:
            raise LMSError("Book not found", 404)
        if book["available_copies"] > 0:
            raise LMSError("This book has free copies, request it instead of reserving", 409)
        if da.active_borrow_exists(cur, book_id, member_id):
            raise LMSError("You already have this book", 409)
        if da.waiting_reservation_exists(cur, book_id, member_id):
            raise LMSError("You are already in the queue for this book", 409)
        reservation_id = da.insert_reservation(cur, book_id, member_id)
        return da.get_reservation(cur, reservation_id)


def cancel_reservation(reservation_id, member_id):
    with get_cursor() as cur:
        row = da.lock_reservation(cur, reservation_id)
        if not row or row["member_id"] != member_id:
            raise LMSError("Reservation not found", 404)
        if row["status"] != "Waiting":
            raise LMSError(f"Only waiting reservations can be cancelled (this one is {row['status']})", 409)
        da.set_reservation_status(cur, reservation_id, "Cancelled")
        return da.get_reservation(cur, reservation_id)


def reservations_for(role, user_id):
    with get_cursor() as cur:
        if role == "member":
            return da.list_reservations(cur, user_id, only_waiting=False)
        return da.list_reservations(cur, None, only_waiting=True)


def borrowings_for(role, user_id, status=None):
    if status not in (None, "", "Pending", "Borrowed", "Returned", "Rejected"):
        raise LMSError("Unknown status filter")
    with get_cursor() as cur:
        member = user_id if role == "member" else None
        return da.list_borrowings(cur, member, status or None)


# ---------- librarian views ----------

def members():
    with get_cursor() as cur:
        return da.list_members(cur)


def dashboard():
    with get_cursor() as cur:
        return da.dashboard_numbers(cur)
