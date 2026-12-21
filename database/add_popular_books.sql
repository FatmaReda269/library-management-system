INSERT INTO books (title, author, isbn, category_id, total_copies, available_copies)
VALUES
    ('The Hobbit', 'J.R.R. Tolkien', '9780547928227',
     (SELECT category_id FROM categories WHERE name = 'Fiction'), 3, 3),
    ('Harry Potter and the Sorcerer''s Stone', 'J.K. Rowling', '9780590353427',
     (SELECT category_id FROM categories WHERE name = 'Fiction'), 3, 3),
    ('To Kill a Mockingbird', 'Harper Lee', '9780061120084',
     (SELECT category_id FROM categories WHERE name = 'Fiction'), 2, 2),
    ('A Game of Thrones', 'George R.R. Martin', '9780553593716',
     (SELECT category_id FROM categories WHERE name = 'Fiction'), 2, 2),
    ('The Catcher in the Rye', 'J.D. Salinger', '9780316769488',
     (SELECT category_id FROM categories WHERE name = 'Fiction'), 2, 2),
    ('The Design of Everyday Things', 'Don Norman', '9780465050659',
     (SELECT category_id FROM categories WHERE name = 'Self Development'), 2, 2),
    ('Start with Why', 'Simon Sinek', '9781591842804',
     (SELECT category_id FROM categories WHERE name = 'Self Development'), 2, 2),
    ('The Lean Startup', 'Eric Ries', '9780307887894',
     (SELECT category_id FROM categories WHERE name = 'Self Development'), 3, 3)
ON CONFLICT (isbn) DO NOTHING;
