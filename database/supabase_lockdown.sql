-- Supabase only: close the automatic public REST API on our tables.
--
-- Supabase publishes every table in the "public" schema through its REST API,
-- and the "anon" key is meant to be public. Without this file anyone with the
-- project URL could read the members table (including password hashes).
-- The Flask app connects as the "postgres" role, which owns the tables and is
-- not affected, so the app keeps working exactly as before.

ALTER TABLE categories   ENABLE ROW LEVEL SECURITY;
ALTER TABLE books        ENABLE ROW LEVEL SECURITY;
ALTER TABLE members      ENABLE ROW LEVEL SECURITY;
ALTER TABLE librarians   ENABLE ROW LEVEL SECURITY;
ALTER TABLE borrowing    ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON categories, books, members, librarians, borrowing, reservations FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
