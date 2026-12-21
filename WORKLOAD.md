# Workload — Team 2, Library Management System

IT 205 Enterprise Systems Architecture, Team 2. Submitted to TA Khaled Akrab.

The work is divided by layer. Each member continued on the same layer in Phase 1, Phase 2 and Phase 3, so every person can explain their own part in the discussion.

| Member | Student ID | Phase 1 | Phase 2 | Phase 3 |
|---|---|---|---|---|
| Fadya Ebrahem Saad | 202505939 | Requirements and scope: problem, users, FR-01 to FR-12, scope and out-of-scope | Client / presentation tier: `templates/`, `static/`; login, hall, My books and librarian pages; `fetch` calls and messages | Manual UI checks and screenshots for the final report; verified member and librarian flows and the error messages |
| Ahmed Zeyada (Team Leader) | 202507440 | Database design (ERD): six tables, keys, relationships, Chen diagram | Database and integration: `database/`, `app/db.py`, `app/data_access.py`; PostgreSQL connection, SQL, transactions; submission upload | Test database `library_test` and `conftest.py`; database constraint tests (TC-26, TC-27, TC-39); PostgreSQL 18+ `RestrictViolation` -> 409 fix; environment, final report and ZIP |
| Zeyad Fouad | 202505153 | Context and architecture: context diagram, three-tier architecture, component responsibilities | Server and rules: `app/__init__.py`, `app/services.py`; validation, roles, status codes; borrow, approve, reject, return, renew and reserve flows | API, validation and business-rule tests (TC-01 to TC-34 and TC-40 to TC-42); fixed wrong-type 500s in `login`, `register`, text fields, whole numbers and ISBN; status codes and demo explanation |
| Fatma Reda Elbaz | 202402632 | Deployment, sequence and technology plan: deployment diagram, Borrow Book sequence, stack and plan | Running, demo and documentation: `README.md`, `docs/`, Phase 2 screenshots report, ZIP; setup-from-scratch checks | QA and documentation: ran the full 42-test suite, regenerated `docs/test_results.json`, updated README/discussion notes/demo script, reviewed report and ZIP, coordinated the demo |

## What each member should be ready to explain

- **Fadya:** the pages, how each page sends a request with `fetch` to `/api/...`, and how success and error messages are shown.
- **Ahmed:** the six tables and their constraints, the Flask-PostgreSQL connection (port 5432), the transaction and rollback, and the release/submission.
- **Zeyad:** validation, roles and status codes (201, 400, 401, 403, 409, 503), and the borrow/approve/return/renew/reserve flows, including the row lock.
- **Fatma:** how to run the project from scratch, the 42 tests, what changed from Phase 1, deployment and the known limitations.

## Demo order (about 3 minutes)

1. Fatma starts the application.
2. Fadya requests a book as a member.
3. Zeyad explains how the request reached the server.
4. Ahmed shows the new row in the database with psql.
5. Zeyad or Fatma sends the same request again to show the "Book not available" error, and the database is unchanged.

The table lists parts and files, not percentages: the work was shared, and every member reviewed the others' part before submission.
