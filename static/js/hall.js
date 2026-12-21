// Discover: hero pick, category shelves, product sheet for each book

const shelvesEl = document.getElementById('shelves');
const sheet = document.getElementById('sheet');
const sheetPanel = document.getElementById('sheetPanel');

let categories = [];
let allBooks = [];
let myActive = new Map();    // book_id -> 'Pending' | 'Borrowed'   (member)
let myWaiting = new Map();   // book_id -> reservation              (member)
let members = [];            // librarian
let filter = 'all';
let openId = null;

// ---------- data ----------
async function loadAll() {
  const calls = [api('/categories'), api('/books')];
  if (ROLE === 'member') calls.push(api('/borrowings'), api('/reservations'));
  else calls.push(api('/members'));
  const [cats, books, extra, queue] = await Promise.all(calls);
  // productivity first, then the rest alphabetically
  categories = cats.slice().sort((a, b) => (b.name === 'Productivity') - (a.name === 'Productivity') || a.name.localeCompare(b.name));
  allBooks = books;
  if (ROLE === 'member') {
    myActive = new Map(extra.filter(b => b.status === 'Pending' || b.status === 'Borrowed').map(b => [b.book_id, b.status]));
    myWaiting = new Map(queue.filter(r => r.status === 'Waiting').map(r => [r.book_id, r]));
  } else {
    members = extra;
  }
  Palette.books = books;
}
const bookById = id => allBooks.find(b => b.book_id === id);
const productivity = () => {
  const cat = categories.find(c => c.name === 'Productivity');
  return cat ? allBooks.filter(b => b.category_id === cat.category_id) : allBooks;
};
const dayNumber = () => Math.floor(Date.now() / 86400000);

function mineLabel(b) {
  if (ROLE !== 'member') return '';
  if (myActive.get(b.book_id) === 'Borrowed') return 'On your shelf';
  if (myActive.get(b.book_id) === 'Pending') return 'Requested';
  if (myWaiting.has(b.book_id)) return 'Queue #' + myWaiting.get(b.book_id).position;
  return '';
}

// ---------- hero ----------
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Late night reading' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
function renderHero() {
  const free = allBooks.reduce((s, b) => s + b.available_copies, 0);
  document.getElementById('heroStat').textContent =
    greeting() + ', ' + ME.split(' ')[0] + ' — ' + allBooks.length + ' books · ' + free + ' copies on the shelves';
  const pool = productivity().filter(b => b.available_copies > 0);
  const list = pool.length ? pool : allBooks;
  if (!list.length) return;
  const pick = list[dayNumber() % list.length];
  showPick(pick, 'Pick of the day');
  const others = list.filter(b => b.book_id !== pick.book_id);
  const fan = [0, 1, 2].map(i => others[(dayNumber() + i * 5) % Math.max(1, others.length)]).filter(Boolean);
  document.getElementById('fan').innerHTML = fan.map(b => cover(b, { size: 'M', eager: true })).join('');
}
function showPick(b, label) {
  const el = document.getElementById('pick');
  el.innerHTML = '<button class="pick tilt" data-id="' + b.book_id + '" aria-label="Open ' + esc(b.title) + '">' +
    '<span class="pick-label">' + label + '</span>' + cover(b, { size: 'L', eager: true, glare: true }) +
    '<span class="pick-caption"><div class="t">' + esc(b.title) + '</div><div class="a">' + esc(b.author) + '</div></span></button>';
  const btn = el.querySelector('.pick');
  btn.onclick = () => openBook(b.book_id);
  attachTilt(btn);
}

document.getElementById('surpriseBtn').onclick = () => {
  const pool = allBooks.filter(b => b.available_copies > 0);
  if (!pool.length) return;
  const stage = document.getElementById('heroStage');
  stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
  stage.classList.add('shuffling');
  let n = 0;
  const total = REDUCED ? 1 : 14;
  const spin = () => {
    const b = pool[Math.floor(Math.random() * pool.length)];
    n++;
    showPick(b, n < total ? 'Shuffling…' : 'For you ✦');
    if (n < total) setTimeout(spin, 60 + n * 12);
    else { stage.classList.remove('shuffling'); setTimeout(() => openBook(b.book_id), 650); }
  };
  spin();
};

// ---------- marquee ----------
function renderMarquee() {
  const words = categories.map((c, i) =>
    '<span class="marquee-item">' + (i % 2 ? '<i>' + esc(c.name) + '</i>' : esc(c.name)) +
    ' <span class="muted" style="font-family:var(--sans);font-size:14px">' + c.book_count + '</span><span class="star">&#10022;</span></span>').join('');
  document.getElementById('marquee').innerHTML = words + words;
}

// ---------- chips ----------
function renderChips() {
  const chips = document.getElementById('chips');
  const items = [['all', 'Everything', allBooks.length], ['available', 'Available now', allBooks.filter(b => b.available_copies > 0).length]]
    .concat(categories.map(c => [String(c.category_id), c.name, c.book_count]));
  chips.innerHTML = '<span class="chip-pill"></span>' + items.map(([k, label, n]) =>
    '<button class="chip' + (k === filter ? ' on' : '') + '" data-k="' + k + '">' + esc(label) + '<small>' + n + '</small></button>').join('');
  chips.querySelectorAll('.chip').forEach(btn => btn.onclick = () => {
    filter = btn.dataset.k;
    chips.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b === btn));
    placeChipPill();
    btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    renderShelves();
    const top = document.querySelector('.chips-bar').offsetTop - 70;
    if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
  });
  placeChipPill();
}
function placeChipPill() {
  const chips = document.getElementById('chips');
  movePill(chips, chips.querySelector('.chip-pill'), chips.querySelector('.chip.on'));
}
addEventListener('resize', placeChipPill);

// ---------- shelves ----------
function sorted(list) {
  const how = document.getElementById('sort').value;
  const out = list.slice();
  if (how === 'az') out.sort((a, b) => a.title.localeCompare(b.title));
  if (how === 'author') out.sort((a, b) => a.author.localeCompare(b.author));
  if (how === 'avail') out.sort((a, b) => b.available_copies - a.available_copies || a.title.localeCompare(b.title));
  if (how === 'featured') out.sort((a, b) => (b.available_copies > 0) - (a.available_copies > 0) || hash(a.title + dayNumber()) % 97 - hash(b.title + dayNumber()) % 97);
  return out;
}
document.getElementById('sort').onchange = () => renderShelves();

function card(b) {
  const mine = mineLabel(b);
  const canQuick = ROLE === 'member' && !mine && b.available_copies > 0;
  return '<div class="book-card" role="button" tabindex="0" data-id="' + b.book_id + '" aria-label="' + esc(b.title) + ' by ' + esc(b.author) + '">' +
    '<div class="cover-wrap">' + cover(b, { size: 'M' }) + '</div>' +
    '<div class="info"><div class="title">' + esc(b.title) + '</div><div class="author">' + esc(b.author) + '</div>' +
    '<div class="foot">' + availPill(b, mine) +
    (canQuick ? '<button class="quick" data-quick="' + b.book_id + '" title="Request to borrow" aria-label="Request ' + esc(b.title) + '">' + ICONS.plus + '</button>' : '') +
    '</div></div></div>';
}

function rowSection(id, title, books, sub) {
  if (!books.length) return '';
  return '<section class="reveal">' +
    '<div class="section-title"><div><h2>' + title + '</h2>' + (sub ? '<div class="count">' + sub + '</div>' : '') + '</div>' +
    '<div class="row-arrows"><button class="icon-btn" data-scroll="-1" data-row="' + id + '" aria-label="Scroll left">' + ICONS.arrowL + '</button>' +
    '<button class="icon-btn" data-scroll="1" data-row="' + id + '" aria-label="Scroll right">' + ICONS.arrowR + '</button></div></div>' +
    '<div class="row-wrap"><div class="row" id="' + id + '">' + books.map(card).join('') + '</div></div></section>';
}

function renderShelves() {
  let html = '';
  if (filter === 'all') {
    const prod = categories.find(c => c.name === 'Productivity');
    if (prod) html += rowSection('row-prod', 'The <em>productivity</em> shelf', sorted(allBooks.filter(b => b.category_id === prod.category_id)), 'Habits, focus and getting the right things done');
    const ready = sorted(allBooks.filter(b => b.available_copies > 0)).slice(0, 18);
    html += rowSection('row-ready', 'Ready to borrow <em>today</em>', ready, 'On the shelf right now');
    categories.filter(c => c !== prod).forEach(c => {
      html += rowSection('row-' + c.category_id, esc(c.name), sorted(allBooks.filter(b => b.category_id === c.category_id)), c.book_count + ' books');
    });
  } else {
    let list, title;
    if (filter === 'available') { list = allBooks.filter(b => b.available_copies > 0); title = 'Available <em>now</em>'; }
    else {
      const c = categories.find(x => String(x.category_id) === filter);
      list = allBooks.filter(b => String(b.category_id) === filter);
      title = c ? esc(c.name) : 'Books';
    }
    html = '<div class="section-title"><h2>' + title + '</h2><span class="count">' + list.length + ' books</span></div>' +
      (list.length ? '<div class="grid stagger">' + sorted(list).map(card).join('') + '</div>'
                   : '<div class="empty"><span class="serif">Nothing here yet</span>Try another section.</div>');
  }
  shelvesEl.innerHTML = html;
  wireCards(shelvesEl);
  observeReveals(shelvesEl);
}

function wireCards(root) {
  root.querySelectorAll('.book-card').forEach(el => {
    el.onclick = (e) => { if (!e.target.closest('.quick')) openBook(Number(el.dataset.id)); };
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBook(Number(el.dataset.id)); } };
  });
  root.querySelectorAll('[data-quick]').forEach(btn => btn.onclick = (e) => {
    e.stopPropagation();
    const coverEl = btn.closest('.book-card').querySelector('.cover');
    borrow(Number(btn.dataset.quick), btn, coverEl);
  });
  root.querySelectorAll('[data-scroll]').forEach(btn => btn.onclick = () => {
    const row = document.getElementById(btn.dataset.row);
    row.scrollBy({ left: Number(btn.dataset.scroll) * row.clientWidth * .8, behavior: 'smooth' });
  });
  root.querySelectorAll('.row').forEach(dragScroll);
}

// drag rows with the mouse
function dragScroll(row) {
  let down = false, startX = 0, startLeft = 0, moved = false;
  row.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    down = true; moved = false; startX = e.clientX; startLeft = row.scrollLeft;
  });
  addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) { moved = true; row.classList.add('dragging'); }
    if (moved) row.scrollLeft = startLeft - dx;
  });
  addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    setTimeout(() => row.classList.remove('dragging'), 0);
  });
  row.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}

// ---------- book sheet ----------
function openBook(id) {
  if (location.hash !== '#book-' + id) location.hash = 'book-' + id;
  else showSheet(id);
}
function closeBook() {
  history.replaceState(null, '', location.pathname + location.search);
  hideSheet();
}
function fromHash() {
  const m = location.hash.match(/^#book-(\d+)$/);
  if (m && bookById(Number(m[1]))) showSheet(Number(m[1]));
  else if (!sheet.hidden) hideSheet();
}
addEventListener('hashchange', fromHash);

function showSheet(id) {
  const b = bookById(id);
  if (!b) return;
  const fresh = sheet.hidden || openId !== id;
  openId = id;
  renderSheet(b);
  if (sheet.hidden) {
    sheet.hidden = false;
    sheet.classList.remove('closing');
    document.body.style.overflow = 'hidden';
  }
  if (fresh) sheetPanel.scrollTop = 0;
}
function hideSheet() {
  if (sheet.hidden) return;
  sheet.classList.add('closing');
  setTimeout(() => { sheet.hidden = true; sheet.classList.remove('closing'); document.body.style.overflow = ''; openId = null; }, REDUCED ? 0 : 330);
}
document.getElementById('sheetBackdrop').onclick = closeBook;
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !sheet.hidden && (!Palette.el || Palette.el.hidden)) closeBook();
});

function renderSheet(b) {
  const free = b.available_copies;
  let copies = '';
  for (let i = 0; i < b.total_copies; i++) copies += '<span class="copy' + (i < free ? ' free' : '') + '" style="animation-delay:' + (i * 60) + 'ms"></span>';

  let actions = '';
  const mine = ROLE === 'member' ? myActive.get(b.book_id) : null;
  if (ROLE === 'member') {
    if (mine === 'Borrowed') actions = '<a class="btn soft big" href="/my-books">On your shelf &rarr;</a>';
    else if (mine === 'Pending') actions = '<a class="btn soft big" href="/my-books">Requested · waiting for approval</a>';
    else if (myWaiting.has(b.book_id)) {
      actions = '<button class="btn soft big" disabled>You are #' + myWaiting.get(b.book_id).position + ' in the queue</button>' +
                '<button class="btn danger" id="leaveBtn">Leave queue</button>';
    } else if (free === 0) actions = '<button class="btn primary big" id="reserveBtn">Join the waitlist</button>';
    else actions = '<button class="btn primary big" id="borrowBtn">Request to borrow</button>';
  } else {
    actions = '<div class="librarian-act"><select class="select" id="memberSel" aria-label="Member">' +
      members.map(m => '<option value="' + m.member_id + '">' + esc(m.full_name) + '</option>').join('') + '</select>' +
      '<button class="btn primary" id="directBtn"' + (free === 0 ? ' disabled' : '') + '>Record borrow</button></div>';
  }

  const status = free > 0
    ? '<div class="status ok">' + (free === 1 ? 'Only 1 copy left' : 'Available') + '</div><div class="sub">' + free + ' of ' + b.total_copies + ' copies on the shelf · collect at the desk after approval</div>'
    : '<div class="status no">All copies are out</div><div class="sub">Join the waitlist — the next returned copy goes to the first person in line.</div>';

  const more = allBooks.filter(x => x.category_id === b.category_id && x.book_id !== b.book_id);
  const desc = b.description || ('A ' + b.category.toLowerCase() + ' title by ' + b.author + ', available to borrow from the library for 14 days.');

  sheetPanel.innerHTML =
    '<div class="sheet-ambient"><img src="' + esc(coverSrc(b, 'M')) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()"></div>' +
    '<span class="sheet-grab"></span>' +
    '<button class="icon-btn sheet-close" id="sheetClose" aria-label="Close">' + ICONS.close + '</button>' +
    '<div class="product">' +
      '<div class="stage"><div class="tilt" id="sheetTilt">' + cover(b, { size: 'L', eager: true, glare: true }) + '</div></div>' +
      '<div>' +
        '<div class="crumbs"><a id="crumbHome">Discover</a><span>/</span><a id="crumbCat">' + esc(b.category) + '</a></div>' +
        '<h2>' + esc(b.title) + '</h2>' +
        '<div class="by">by <b>' + esc(b.author) + '</b></div>' +
        '<p class="desc">' + esc(desc) + '</p>' +
        '<div class="buy-box"><div>' + status + '<div class="copies" aria-label="' + free + ' of ' + b.total_copies + ' copies free">' + copies + '</div></div>' +
          '<div class="actions">' + actions + '</div></div>' +
        '<div class="facts">' +
          '<div class="fact"><div class="k">Section</div><div class="v">' + esc(b.category) + '</div></div>' +
          '<div class="fact"><div class="k">Loan</div><div class="v">14 days</div></div>' +
          '<div class="fact"><div class="k">Renewal</div><div class="v">Once · +7 days</div></div>' +
          '<div class="fact"><div class="k">ISBN</div><div class="v">' + esc(b.isbn) + '</div></div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    (more.length ? '<div class="product-more">' + rowSection('row-more', 'More from <em>' + esc(b.category) + '</em>', more.slice(0, 14)) + '</div>' : '');

  attachTilt(document.getElementById('sheetTilt'));
  document.getElementById('sheetClose').onclick = closeBook;
  document.getElementById('crumbHome').onclick = closeBook;
  document.getElementById('crumbCat').onclick = () => {
    closeBook();
    const chip = document.querySelector('.chip[data-k="' + b.category_id + '"]');
    if (chip) setTimeout(() => chip.click(), 340);
  };
  const coverEl = sheetPanel.querySelector('#sheetTilt .cover');
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = () => fn(el); };
  on('borrowBtn', btn => borrow(b.book_id, btn, coverEl));
  on('reserveBtn', btn => run(btn, () => api('/reserve', { method: 'POST', body: { book_id: b.book_id } })));
  on('leaveBtn', btn => run(btn, () => api('/reservations/' + myWaiting.get(b.book_id).reservation_id + '/cancel', { method: 'POST' })));
  on('directBtn', btn => run(btn, () => api('/borrow/direct', { method: 'POST', body: {
    book_id: b.book_id, member_id: document.getElementById('memberSel').value } })));
  wireCards(sheetPanel.querySelector('.product-more') || document.createElement('div'));
  observeReveals(sheetPanel);
}

// ---------- actions ----------
async function borrow(bookId, btn, coverEl) {
  btn.disabled = true;
  try {
    const res = await api('/borrow', { method: 'POST', body: { book_id: bookId } });
    flyToShelf(coverEl);
    toast(res.message);
  } catch (err) {
    toast(err.message, 'error');
  }
  await refresh();
}
async function run(btn, fn) {
  btn.disabled = true;
  try { const res = await fn(); toast(res.message || 'Done'); }
  catch (err) { toast(err.message, 'error'); }
  await refresh();
}
async function refresh() {
  try { await loadAll(); } catch (err) { toast(err.message, 'error'); return; }
  const y = scrollY;
  const rows = {};
  document.querySelectorAll('#shelves .row').forEach(r => { rows[r.id] = r.scrollLeft; });
  renderShelves();
  document.querySelectorAll('#shelves .reveal').forEach(el => el.classList.add('in'));
  Object.keys(rows).forEach(id => { const r = document.getElementById(id); if (r) r.scrollLeft = rows[id]; });
  scrollTo(0, y);
  renderChips();
  if (openId && !sheet.hidden) renderSheet(bookById(openId));
  refreshNavCount();
}

// ---------- start ----------
loadAll().then(() => {
  renderHero();
  renderMarquee();
  renderChips();
  renderShelves();
  fromHash();
}).catch(err => {
  shelvesEl.innerHTML = '<div class="empty"><span class="serif">The shelves did not load</span>' + esc(err.message) + '</div>';
  toast(err.message, 'error');
});
