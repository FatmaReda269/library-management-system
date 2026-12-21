-- =====================================================================
-- Version 2 data: book covers, descriptions and a productivity shelf.
-- SAFE to run on a database that already has data: it only ADDS things
-- (new columns, new categories, new books) and never deletes or resets.
-- Supabase: paste into SQL Editor and press Run (once is enough; running
-- it again changes nothing).
-- =====================================================================

ALTER TABLE books ADD COLUMN IF NOT EXISTS cover_url   VARCHAR(300);
ALTER TABLE books ADD COLUMN IF NOT EXISTS description VARCHAR(600);

INSERT INTO categories (name) VALUES ('Productivity'), ('Business & Money')
ON CONFLICT (name) DO NOTHING;

-- the productivity classics that were already in the library move to the new shelf
UPDATE books SET category_id = (SELECT category_id FROM categories WHERE name = 'Productivity')
WHERE isbn IN ('9780735211292', '9781455586691', '9781982137274');

UPDATE books SET category_id = (SELECT category_id FROM categories WHERE name = 'Business & Money')
WHERE isbn IN ('9780307887894', '9781591842804');

-- new books
INSERT INTO books (title, author, isbn, category_id, total_copies, available_copies)
SELECT v.title, v.author, v.isbn, c.category_id, v.copies, v.copies
FROM (VALUES
    ('Essentialism',                            'Greg McKeown',                    '9780804137386', 'Productivity', 3),
    ('Getting Things Done',                     'David Allen',                     '9780143126560', 'Productivity', 2),
    ('The Power of Habit',                      'Charles Duhigg',                  '9780812981605', 'Productivity', 3),
    ('Tiny Habits',                             'BJ Fogg',                         '9780358003328', 'Productivity', 2),
    ('Make Time',                               'Jake Knapp & John Zeratsky',      '9780525572428', 'Productivity', 2),
    ('Indistractable',                          'Nir Eyal',                        '9781948836531', 'Productivity', 2),
    ('Four Thousand Weeks',                     'Oliver Burkeman',                 '9780374159122', 'Productivity', 3),
    ('The ONE Thing',                           'Gary Keller & Jay Papasan',       '9781885167774', 'Productivity', 2),
    ('Eat That Frog!',                          'Brian Tracy',                     '9781626569416', 'Productivity', 2),
    ('Hyperfocus',                              'Chris Bailey',                    '9780525522232', 'Productivity', 1),
    ('Building a Second Brain',                 'Tiago Forte',                     '9781982167387', 'Productivity', 2),
    ('The 4-Hour Workweek',                     'Timothy Ferriss',                 '9780307465351', 'Productivity', 1),
    ('Thinking, Fast and Slow',                 'Daniel Kahneman',                 '9780374533557', 'Self Development', 3),
    ('Grit',                                    'Angela Duckworth',                '9781501111105', 'Self Development', 2),
    ('Drive',                                   'Daniel H. Pink',                  '9781594484803', 'Self Development', 2),
    ('Range',                                   'David Epstein',                   '9780735214484', 'Self Development', 2),
    ('Can''t Hurt Me',                          'David Goggins',                   '9781544512280', 'Self Development', 2),
    ('Ikigai',                                  'Héctor García & Francesc Miralles','9780143130727', 'Self Development', 3),
    ('Man''s Search for Meaning',               'Viktor E. Frankl',                '9780807014295', 'Self Development', 2),
    ('How to Win Friends and Influence People', 'Dale Carnegie',                   '9780671027032', 'Self Development', 3),
    ('Steal Like an Artist',                    'Austin Kleon',                    '9780761169253', 'Self Development', 2),
    ('The Psychology of Money',                 'Morgan Housel',                   '9780857197689', 'Business & Money', 3),
    ('Rich Dad Poor Dad',                       'Robert T. Kiyosaki',              '9781612680194', 'Business & Money', 3),
    ('Zero to One',                             'Peter Thiel & Blake Masters',     '9780804139298', 'Business & Money', 2)
) AS v(title, author, isbn, cat, copies)
JOIN categories c ON c.name = v.cat
ON CONFLICT (isbn) DO NOTHING;

-- short descriptions (only filled where none is stored yet)
UPDATE books b SET description = v.d
FROM (VALUES
    ('9780735211292', 'Tiny changes, compounded daily, become remarkable results. A practical system for building good habits and breaking bad ones by designing your environment instead of relying on willpower.'),
    ('9781455586691', 'Focus is a superpower in a distracted world. Rules for long, uninterrupted stretches of cognitively demanding work, and for producing better results in less time.'),
    ('9781982137274', 'A principle-centred approach to personal and professional effectiveness, from being proactive and beginning with the end in mind to seeking first to understand.'),
    ('9780345472328', 'Why believing your abilities can grow changes how you learn, work and recover from failure. The research behind fixed and growth mindsets.'),
    ('9780804137386', 'Less, but better. A disciplined way to separate the vital few from the trivial many, and to say no gracefully to everything else.'),
    ('9780143126560', 'Get everything out of your head and into a trusted system. The classic workflow for capturing, clarifying and finishing what matters.'),
    ('9780812981605', 'The cue, routine and reward loop behind everyday habits, and how individuals, companies and communities change them.'),
    ('9780358003328', 'Start so small it feels easy, anchor it to something you already do, and celebrate. A behaviour scientist''s method for change that sticks.'),
    ('9780525572428', 'Pick one highlight each day, beat distraction and recharge. A flexible framework from two former Google designers.'),
    ('9781948836531', 'Distraction starts inside us. How to master internal triggers, make time for traction and become someone who does what they say.'),
    ('9780374159122', 'The average life lasts about four thousand weeks. A refreshing take on time management that starts by accepting you will never get everything done.'),
    ('9781885167774', 'What is the one thing you can do such that by doing it everything else becomes easier or unnecessary? Extraordinary results through focus.'),
    ('9781626569416', 'Do the hardest, most important task first. Twenty-one practical ways to stop procrastinating and get more done.'),
    ('9780525522232', 'How attention really works, and how to switch between deep focus and a creative, wandering mind on purpose.'),
    ('9781982167387', 'Capture, organise, distil and express. A method for turning notes and ideas into a digital system that works for you.'),
    ('9780307465351', 'Rethink the deferred-life plan: eliminate, automate and work from anywhere. A provocative manifesto on lifestyle design.'),
    ('9780374533557', 'Two systems drive the way we think: fast intuition and slow deliberation. A tour of the biases that shape every judgement we make.'),
    ('9781501111105', 'Talent is not enough. Why passion and perseverance for long-term goals predict success better than IQ.'),
    ('9781594484803', 'Autonomy, mastery and purpose: the surprising truth about what really motivates people at work and in life.'),
    ('9780735214484', 'Why generalists triumph in a specialised world, and how broad experience feeds creativity and better decisions.'),
    ('9781544512280', 'A brutal life story turned into a challenge: callous your mind, push past your limits and take ownership of who you become.'),
    ('9780143130727', 'The Japanese idea of a reason for being. Lessons from the long-lived people of Okinawa on purpose, flow and a gentle pace.'),
    ('9780807014295', 'A psychiatrist''s account of surviving the camps and his conclusion that meaning, not pleasure, is what carries us through.'),
    ('9780671027032', 'Timeless principles for being genuinely interested in people, winning them to your way of thinking and leading without resentment.'),
    ('9780761169253', 'Nothing is original, so collect what inspires you and remix it. Ten short, illustrated lessons on creativity.'),
    ('9780857197689', 'Doing well with money is less about what you know and more about how you behave. Nineteen short stories on wealth and greed.'),
    ('9781612680194', 'Two fathers, two mindsets about money. A popular introduction to assets, liabilities and financial independence.'),
    ('9780804139298', 'Competition is for losers. How to build a company that creates something new, going from zero to one.'),
    ('9781591842804', 'People do not buy what you do, they buy why you do it. How great leaders inspire action by starting with purpose.'),
    ('9780307887894', 'Build, measure, learn. How startups and teams can test ideas quickly, waste less and grow by validated learning.'),
    ('9780465050659', 'Why some doors confuse us and some products delight. The foundations of human-centred design.'),
    ('9780132350884', 'Code is read far more often than it is written. Principles and practices for writing clean, readable software.'),
    ('9780262046305', 'The comprehensive reference on algorithms and data structures, with rigorous analysis and pseudocode for each.'),
    ('9780078022159', 'Relational models, SQL, storage, indexing and transactions: the core ideas behind every database system.'),
    ('9780136681557', 'A top-down tour of the internet, from applications and the web down to links and wireless networks.'),
    ('9781119800361', 'Processes, memory, storage and security: how modern operating systems manage the machine.'),
    ('9781260570793', 'A clear introduction to circuit analysis, with practical examples that connect theory to engineering.'),
    ('9780134549897', 'Logic gates to processors: the fundamentals of digital systems and hardware design.'),
    ('9780134814971', 'Statics and dynamics explained through carefully worked problems and real engineering situations.'),
    ('9780138147570', 'The mathematics of signals and the systems that transform them, from Fourier analysis to filtering.'),
    ('9780553380163', 'From the big bang to black holes: the nature of space and time, explained for curious readers.'),
    ('9780345539434', 'A lyrical journey through the universe and humanity''s place in it, from stardust to civilisation.'),
    ('9780198788607', 'Evolution seen from the gene''s point of view, and why it explains both selfishness and cooperation.'),
    ('9781337553292', 'Mechanics, waves, thermodynamics, electricity and modern physics with a strong problem-solving focus.'),
    ('9780743273565', 'Wealth, longing and the green light across the bay: a portrait of the American dream in the jazz age.'),
    ('9780451524935', 'Big Brother is watching. Orwell''s chilling vision of surveillance, propaganda and the fight for truth.'),
    ('9780062315007', 'A shepherd boy follows his dream across the desert and learns to listen to his heart.'),
    ('9780141439518', 'Wit, first impressions and second chances in Austen''s best-loved novel of manners.'),
    ('9780062316110', 'How a modest ape came to rule the world: a brief history of humankind from the cognitive revolution onward.'),
    ('9780393354324', 'Why some societies conquered others: geography, crops, animals and germs shaped the fates of human societies.'),
    ('9780140449082', 'The first great work of history: the Greek and Persian worlds told through travel, myth and inquiry.'),
    ('9780547928227', 'Bilbo Baggins leaves his comfortable hole for an adventure with dwarves, a wizard and a dragon.'),
    ('9780590353427', 'An orphan discovers he is a wizard and begins his first year at Hogwarts.'),
    ('9780061120084', 'Justice and innocence in a small Southern town, seen through the eyes of young Scout Finch.'),
    ('9780553593716', 'Noble houses fight for the Iron Throne while an ancient threat gathers beyond the Wall.'),
    ('9780316769488', 'Holden Caulfield''s restless days in New York: a defining novel of teenage alienation.')
) AS v(isbn, d)
WHERE b.isbn = v.isbn AND b.description IS NULL;

-- cover images (Open Library covers service, checked to exist)
UPDATE books b SET cover_url = v.url
FROM (VALUES
    ('9780735211292', 'https://covers.openlibrary.org/b/id/12539702-L.jpg'),
    ('9781455586691', 'https://covers.openlibrary.org/b/id/14859612-L.jpg'),
    ('9781982137274', 'https://covers.openlibrary.org/b/id/15272628-L.jpg'),
    ('9780345472328', 'https://covers.openlibrary.org/b/id/15143681-L.jpg'),
    ('9780804137386', 'https://covers.openlibrary.org/b/id/7285986-L.jpg'),
    ('9780143126560', 'https://covers.openlibrary.org/b/id/7892515-L.jpg'),
    ('9780812981605', 'https://covers.openlibrary.org/b/id/15266525-L.jpg'),
    ('9780358003328', 'https://covers.openlibrary.org/b/id/9261174-L.jpg'),
    ('9780525572428', 'https://covers.openlibrary.org/b/id/14179816-L.jpg'),
    ('9781948836531', 'https://covers.openlibrary.org/b/id/9129784-L.jpg'),
    ('9780374159122', 'https://covers.openlibrary.org/b/id/12043895-L.jpg'),
    ('9781885167774', 'https://covers.openlibrary.org/b/id/7273806-L.jpg'),
    ('9781626569416', 'https://covers.openlibrary.org/b/id/14821394-L.jpg'),
    ('9780525522232', 'https://covers.openlibrary.org/b/id/10239359-L.jpg'),
    ('9781982167387', 'https://covers.openlibrary.org/b/id/15266276-L.jpg'),
    ('9780307465351', 'https://covers.openlibrary.org/b/id/6306016-L.jpg'),
    ('9780374533557', 'https://covers.openlibrary.org/b/id/7889800-L.jpg'),
    ('9781501111105', 'https://covers.openlibrary.org/b/id/15169731-L.jpg'),
    ('9781594484803', 'https://covers.openlibrary.org/b/id/7350799-L.jpg'),
    ('9780735214484', 'https://covers.openlibrary.org/b/id/8782615-L.jpg'),
    ('9781544512280', 'https://covers.openlibrary.org/b/id/13268433-L.jpg'),
    ('9780143130727', 'https://covers.openlibrary.org/b/id/15147241-L.jpg'),
    ('9780807014295', 'https://covers.openlibrary.org/b/id/8513458-L.jpg'),
    ('9780671027032', 'https://covers.openlibrary.org/b/id/13314878-L.jpg'),
    ('9780761169253', 'https://covers.openlibrary.org/b/id/7284187-L.jpg'),
    ('9780857197689', 'https://covers.openlibrary.org/b/id/15256769-L.jpg'),
    ('9781612680194', 'https://covers.openlibrary.org/b/id/8315603-L.jpg'),
    ('9780804139298', 'https://covers.openlibrary.org/b/id/9002334-L.jpg'),
    ('9781591842804', 'https://covers.openlibrary.org/b/id/14811374-L.jpg'),
    ('9780307887894', 'https://covers.openlibrary.org/b/id/7104760-L.jpg'),
    ('9780132350884', 'https://covers.openlibrary.org/b/id/8065615-L.jpg'),
    ('9780262046305', 'https://covers.openlibrary.org/b/id/13768952-L.jpg'),
    ('9780078022159', 'https://covers.openlibrary.org/b/id/10385525-L.jpg'),
    ('9781119800361', 'https://covers.openlibrary.org/b/id/302591-L.jpg'),
    ('9781260570793', 'https://covers.openlibrary.org/b/id/12432419-L.jpg'),
    ('9780134549897', 'https://covers.openlibrary.org/b/id/9688081-L.jpg'),
    ('9780134814971', 'https://covers.openlibrary.org/b/id/5293291-L.jpg'),
    ('9780138147570', 'https://covers.openlibrary.org/b/id/92117-L.jpg'),
    ('9780553380163', 'https://covers.openlibrary.org/b/id/14589690-L.jpg'),
    ('9780345539434', 'https://covers.openlibrary.org/b/id/8290911-L.jpg'),
    ('9780198788607', 'https://covers.openlibrary.org/b/id/15179535-L.jpg'),
    ('9781337553292', 'https://covers.openlibrary.org/b/id/10198466-L.jpg'),
    ('9780743273565', 'https://covers.openlibrary.org/b/id/14314120-L.jpg'),
    ('9780451524935', 'https://covers.openlibrary.org/b/id/15286255-L.jpg'),
    ('9780062315007', 'https://covers.openlibrary.org/b/id/15091614-L.jpg'),
    ('9780141439518', 'https://covers.openlibrary.org/b/id/12645114-L.jpg'),
    ('9780062316110', 'https://covers.openlibrary.org/b/id/11237094-L.jpg'),
    ('9780393354324', 'https://covers.openlibrary.org/b/id/14631255-L.jpg'),
    ('9780140449082', 'https://covers.openlibrary.org/b/id/104337-L.jpg'),
    ('9780547928227', 'https://covers.openlibrary.org/b/id/12003329-L.jpg'),
    ('9780590353427', 'https://covers.openlibrary.org/b/id/15160586-L.jpg'),
    ('9780061120084', 'https://covers.openlibrary.org/b/id/15162569-L.jpg'),
    ('9780553593716', 'https://covers.openlibrary.org/b/id/15119513-L.jpg'),
    ('9780316769488', 'https://covers.openlibrary.org/b/id/15172531-L.jpg'),
    ('9780465050659', 'https://covers.openlibrary.org/b/id/15385850-L.jpg')
) AS v(isbn, url)
WHERE b.isbn = v.isbn
  AND (b.cover_url IS NULL OR b.cover_url LIKE 'https://covers.openlibrary.org/b/isbn/%');

-- any other book: look the cover up by its ISBN
UPDATE books
SET cover_url = 'https://covers.openlibrary.org/b/isbn/' || isbn || '-L.jpg'
WHERE cover_url IS NULL;
