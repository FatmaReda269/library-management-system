// Librarian desk: tabs with a sliding pill, animated dashboard, catalogue with covers

const view = document.getElementById('view');
const tabsEl = document.getElementById('tabs');
const TABS = ['overview', 'requests', 'loans', 'queue', 'books', 'categories', 'members'];
let tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
let cats = [];
let bookCache = new Map();
let editingBookId = null;

document.getElementById('deskDate').textContent =
  new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + greetingWord() + ', ' + ME.split(' ')[0];
function greetingWord() { const h = new Date().getHours(); return h < 12 ? 'good morning' : h < 18 ? 'good afternoon' : 'good evening'; }

// ---------- tabs ----------
function setTab(t, push) {
  tab = t;
  tabsEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  movePill(tabsEl, tabsEl.querySelector('.seg-pill'), tabsEl.querySelector('button.on'));
  if (push) history.replaceState(null, '', '#' + t);
  render();
}
tabsEl.onclick = (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab, true); };
addEventListener('resize', () => movePill(tabsEl, tabsEl.querySelector('.seg-pill'), tabsEl.querySelector('button.on')));
if (document.fonts) document.fonts.ready.then(() => movePill(tabsEl, tabsEl.querySelector('.seg-pill'), tabsEl.querySelector('button.on')));

async function render() {
  view.innerHTML = '<div class="bento"><div class="skel" style="height:120px"></div><div class="skel" style="height:120px"></div><div class="skel" style="height:120px"></div><div class="skel" style="height:120px"></div></div>';
  try {
    const books = await api('/books');
    bookCache = new Map(books.map(b => [b.book_id, b]));
    const fn = { overview: renderOverview, requests: renderRequests, loans: renderLoans, queue: renderQueue,
                 books: () => renderBooks(books), categories: renderCategories, members: () => renderMembers(books) }[tab];
    await fn();
    view.classList.remove('stagger'); void view.offsetWidth;
    refreshCounts();
  } catch (err) {
    view.innerHTML = '<div class="empty"><span class="serif">Could not load this tab</span>' + esc(err.message) + '</div>';
  }
}
async function refreshCounts() {
  try {
    const d = await api('/dashboard');
    document.getElementById('pendingCount').textContent = d.pending || '';
    document.getElementById('navCount').textContent = d.pending || '';
  } catch (e) { /* not important */ }
}
const bookOf = r => Object.assign({ isbn: '', title: r.title, author: r.author }, bookCache.get(r.book_id) || {});
function bookCell(r, sub) {
  return '<div class="cell-book">' + cover(bookOf(r), { size: 'M' }) + '<div><b>' + esc(r.title) + '</b><small>' + esc(sub == null ? r.author : sub) + '</small></div></div>';
}
function memberCell(name) { return '<div class="cell-book">' + avatar(name) + '<span>' + esc(name) + '</span></div>'; }
function dueChip(b) {
  const d = daysUntil(b.due_date);
  if (d < 0) return '<span class="pill out">' + -d + ' days late</span>';
  if (d <= 3) return '<span class="pill low">' + (d === 0 ? 'Due today' : d + ' days left') + '</span>';
  return '<span class="pill avail">' + d + ' days left</span>';
}

// run an action; optional element slides out first
async function act(fn, rowEl) {
  try {
    const res = await fn();
    if (rowEl && !REDUCED) { rowEl.classList.add('removing'); await new Promise(r => setTimeout(r, 380)); }
    toast((res && res.message) || 'Done');
  } catch (err) {
    toast(err.message, 'error');
  }
  render();
}

// ---------- overview ----------
async function renderOverview() {
  const [d, loans, pending, categories] = await Promise.all([
    api('/dashboard'), api('/borrowings?status=Borrowed'), api('/borrowings?status=Pending'), api('/categories')]);
  const overdue = loans.filter(l => l.is_overdue);
  const tile = (n, label, icon, cls) => '<div class="tile spot ' + (cls || '') + '"><span class="spark">' + ICONS[icon] + '</span>' +
    '<div class="num" data-count="' + n + '">0</div><div class="lbl">' + label + '</div></div>';

  // inventory per section
  const books = [...bookCache.values()];
  const rows = categories.map(c => {
    const list = books.filter(b => b.category_id === c.category_id);
    return { name: c.name, total: list.reduce((s, b) => s + b.total_copies, 0), free: list.reduce((s, b) => s + b.available_copies, 0) };
  }).sort((a, b) => b.total - a.total);
  const max = Math.max(1, ...rows.map(r => r.total));
  const chart = rows.map((r, i) => {
    const out = r.total - r.free, delay = 'animation-delay:' + (i * 70) + 'ms';
    return '<div class="chart-row"><span class="name">' + esc(r.name) + '</span><div class="chart-bar">' +
      '<span class="free" style="width:' + (r.free / max * 100) + '%;' + delay + '"></span>' +
      '<span class="out" style="left:' + (r.free / max * 100) + '%;width:' + (out / max * 100) + '%;' + delay + '"></span></div>' +
      '<span class="val">' + r.free + '/' + r.total + '</span></div>';
  }).join('');

  const attention = overdue.map(l => ({ l, kind: 'overdue' })).concat(pending.map(l => ({ l, kind: 'pending' }))).slice(0, 7);
  const attentionHtml = attention.length ? attention.map(({ l, kind }) =>
    '<div class="mini-item">' + cover(bookOf(l), { size: 'M' }) +
    '<div class="grow"><b style="font-weight:500">' + esc(l.title) + '</b><div class="muted" style="font-size:12.5px">' + esc(l.member_name) + ' · ' +
    (kind === 'overdue' ? 'was due ' + fmtDate(l.due_date) : 'requested ' + fmtDate(l.borrow_date)) + '</div></div>' +
    (kind === 'overdue' ? '<span class="badge overdue">Overdue</span>' : '<button class="btn small" data-approve="' + l.borrow_id + '">Approve</button>') +
    '</div>').join('') : '<div class="empty" style="padding:30px 10px"><span class="serif">All calm</span>Nothing overdue, nothing waiting.</div>';

  view.innerHTML =
    '<div class="bento stagger">' +
      tile(d.books, 'Titles in the catalogue', 'book', 'hot') +
      tile(d.available_copies, 'Copies on the shelves', 'copies') +
      tile(d.borrowed, 'Borrowed right now', 'hand') +
      tile(d.members, 'Members', 'users') +
      tile(d.pending, 'Requests to approve', 'inbox', d.pending ? 'warn' : '') +
      tile(d.overdue, 'Overdue books', 'alert', d.overdue ? 'warn' : '') +
      tile(d.waiting, 'People on waitlists', 'clock') +
      tile(d.total_copies, 'Copies owned in total', 'copies') +
    '</div>' +
    '<div class="dash-grid">' +
      '<div class="card reveal"><div class="section-title" style="margin:0 0 14px"><h2 style="font-size:28px">Shelves by section</h2>' +
        '<div class="legend"><span><i style="background:var(--ink)"></i>On shelf</span><span><i style="background:var(--accent)"></i>Out</span></div></div>' + chart + '</div>' +
      '<div class="card reveal" style="--d:.08s"><div class="section-title" style="margin:0 0 6px"><h2 style="font-size:28px">Needs <em>attention</em></h2></div>' +
        '<div class="mini-list">' + attentionHtml + '</div></div>' +
    '</div>';
  countUp(view);
  observeReveals(view);
  view.querySelectorAll('[data-approve]').forEach(b => b.onclick = () =>
    act(() => api('/borrowings/' + b.dataset.approve + '/approve', { method: 'POST' }), b.closest('.mini-item')));
}

// ---------- requests ----------
async function renderRequests() {
  const list = await api('/borrowings?status=Pending');
  view.innerHTML = list.length ? '<div class="request-cards stagger">' + list.map(b =>
    '<div class="req spot">' + cover(bookOf(b), { size: 'M' }) +
    '<div class="body"><div class="t">' + esc(b.title) + '</div><div class="m">' + esc(b.author) + '</div>' +
    '<div class="cell-book" style="margin-top:6px">' + avatar(b.member_name) + '<div><b>' + esc(b.member_name) + '</b><small>requested ' + fmtDate(b.borrow_date) + '</small></div></div>' +
    '<div class="row-actions"><button class="btn primary small" data-approve="' + b.borrow_id + '">Approve · hand over</button>' +
    '<button class="btn danger small" data-reject="' + b.borrow_id + '">Reject</button></div></div></div>').join('') + '</div>'
    : '<div class="card empty"><span class="serif">Inbox zero</span>No requests are waiting for approval.</div>';
  view.querySelectorAll('[data-approve]').forEach(b => b.onclick = () => act(() => api('/borrowings/' + b.dataset.approve + '/approve', { method: 'POST' }), b.closest('.req')));
  view.querySelectorAll('[data-reject]').forEach(b => b.onclick = () => act(() => api('/borrowings/' + b.dataset.reject + '/reject', { method: 'POST' }), b.closest('.req')));
}

// ---------- on loan ----------
async function renderLoans() {
  const list = (await api('/borrowings?status=Borrowed')).sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
  view.innerHTML = '<div class="card table-wrap">' + (list.length
    ? '<table><thead><tr><th>Book</th><th>Member</th><th>Due</th><th></th><th></th></tr></thead><tbody class="stagger">' +
      list.map(b => '<tr><td>' + bookCell(b) + '</td><td>' + memberCell(b.member_name) + '</td><td>' + fmtDate(b.due_date) + '</td>' +
        '<td>' + dueChip(b) + (b.renewal_count ? ' <span class="pill plain">renewed</span>' : '') + '</td>' +
        '<td><div class="row-actions"><button class="btn small" data-return="' + b.borrow_id + '">Record return</button></div></td></tr>').join('') +
      '</tbody></table>'
    : '<div class="empty"><span class="serif">Every book is home</span>Nothing is on loan right now.</div>') + '</div>';
  view.querySelectorAll('[data-return]').forEach(b => b.onclick = () => act(() => api('/borrowings/' + b.dataset.return + '/return', { method: 'POST' }), b.closest('tr')));
}

// ---------- waitlists ----------
async function renderQueue() {
  const list = await api('/reservations');
  if (!list.length) { view.innerHTML = '<div class="card empty"><span class="serif">No waitlists</span>Nobody is waiting for a book.</div>'; return; }
  const byBook = new Map();
  list.forEach(r => { if (!byBook.has(r.book_id)) byBook.set(r.book_id, []); byBook.get(r.book_id).push(r); });
  view.innerHTML = '<div class="request-cards stagger">' + [...byBook.values()].map(rs =>
    '<div class="req spot">' + cover(bookOf(rs[0]), { size: 'M' }) +
    '<div class="body"><div class="t">' + esc(rs[0].title) + '</div><div class="m">' + rs.length + ' waiting · next returned copy goes to #1</div>' +
    rs.map(r => '<div class="cell-book" style="margin-top:6px"><span class="pill ' + (r.position === 1 ? 'mine' : 'plain') + '">#' + r.position + '</span>' +
      avatar(r.member_name) + '<div><b>' + esc(r.member_name) + '</b><small>since ' + fmtDate(r.reserved_at) + '</small></div></div>').join('') +
    '</div></div>').join('') + '</div>';
}

// ---------- catalogue ----------
async function renderBooks(books) {
  cats = await api('/categories');
  view.innerHTML = '<div class="toolbar"><input id="bookFilter" placeholder="Filter by title, author, ISBN…" autocomplete="off">' +
    '<select class="select" id="catFilter"><option value="">All sections</option>' + cats.map(c => '<option value="' + c.category_id + '">' + esc(c.name) + '</option>').join('') + '</select>' +
    '<div class="grow"></div><span class="muted" id="bookCount"></span><button class="btn primary" id="addBook">+ Add book</button></div>' +
    '<div class="card table-wrap"><table><thead><tr><th>Book</th><th>ISBN</th><th>Section</th><th>Copies</th><th></th></tr></thead><tbody id="bookRows"></tbody></table></div>';
  const draw = () => {
    const q = document.getElementById('bookFilter').value.trim().toLowerCase();
    const c = document.getElementById('catFilter').value;
    const list = books.filter(b => (!c || String(b.category_id) === c) && (!q || (b.title + ' ' + b.author + ' ' + b.isbn).toLowerCase().includes(q)));
    document.getElementById('bookCount').textContent = list.length + ' of ' + books.length;
    document.getElementById('bookRows').innerHTML = list.map(b =>
      '<tr><td>' + bookCell(b) + '</td><td class="muted">' + esc(b.isbn) + '</td><td>' + esc(b.category) + '</td>' +
      '<td style="min-width:140px"><div class="chart-bar" style="height:8px"><span class="free" style="width:' + (b.total_copies ? b.available_copies / b.total_copies * 100 : 0) + '%"></span></div>' +
      '<small class="muted">' + b.available_copies + ' of ' + b.total_copies + ' on the shelf</small></td>' +
      '<td><div class="row-actions"><a class="btn ghost small" href="/hall#book-' + b.book_id + '">View</a><button class="btn ghost small" data-edit="' + b.book_id + '">Edit</button>' +
      '<button class="btn danger small" data-del="' + b.book_id + '">Delete</button></div></td></tr>').join('') ||
      '<tr><td colspan="5" class="empty">No book matches.</td></tr>';
    view.querySelectorAll('[data-edit]').forEach(btn => btn.onclick = () => openBookDialog(books.find(x => x.book_id == btn.dataset.edit)));
    view.querySelectorAll('[data-del]').forEach(btn => btn.onclick = () => {
      const book = books.find(x => x.book_id == btn.dataset.del);
      if (confirm('Delete "' + book.title + '"? This cannot be undone.'))
        act(async () => { await api('/books/' + book.book_id, { method: 'DELETE' }); return { message: 'Book deleted' }; }, btn.closest('tr'));
    });
  };
  document.getElementById('bookFilter').oninput = draw;
  document.getElementById('catFilter').onchange = draw;
  document.getElementById('addBook').onclick = () => openBookDialog(null);
  draw();
}

// ---------- book dialog with live cover preview ----------
const bookDlg = document.getElementById('bookDlg');
const F = id => document.getElementById(id);
function preview() {
  const b = { title: F('f-title').value || 'Untitled', author: F('f-author').value || 'Author', isbn: F('f-isbn').value.replace(/[^0-9Xx]/g, ''), cover_url: F('f-cover').value.trim() || null };
  F('dlgCover').innerHTML = (b.isbn || b.cover_url) ? cover(b, { size: 'L', eager: true, glare: true }) : cover(Object.assign({}, b, { cover_url: 'about:blank' }), { glare: true });
}
['f-title', 'f-author', 'f-isbn', 'f-cover'].forEach(id => F(id).addEventListener('input', () => { clearTimeout(preview.t); preview.t = setTimeout(preview, 350); }));
F('autoCover').onclick = () => {
  const isbn = F('f-isbn').value.replace(/[^0-9Xx]/g, '');
  if (!isbn) { F('bookMsg').textContent = 'Type the ISBN first'; return; }
  F('f-cover').value = 'https://covers.openlibrary.org/b/isbn/' + isbn + '-L.jpg';
  preview();
};
attachTilt(F('dlgTilt'), F('dlgTilt'));

async function openBookDialog(book) {
  if (!cats.length) cats = await api('/categories');
  editingBookId = book ? book.book_id : null;
  F('bookDlgTitle').innerHTML = book ? 'Edit <em class="serif" style="color:var(--accent)">book</em>' : 'Add a <em class="serif" style="color:var(--accent)">book</em>';
  F('f-title').value = book ? book.title : '';
  F('f-author').value = book ? book.author : '';
  F('f-isbn').value = book ? book.isbn : '';
  F('f-total').value = book ? book.total_copies : 1;
  F('f-cover').value = book && book.cover_url ? book.cover_url : '';
  F('f-desc').value = book && book.description ? book.description : '';
  F('f-cat').innerHTML = cats.map(c => '<option value="' + c.category_id + '"' + (book && book.category_id === c.category_id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
  F('bookMsg').textContent = '';
  preview();
  bookDlg.showModal();
}
F('quickAdd').onclick = () => openBookDialog(null);
F('bookCancel').onclick = () => bookDlg.close();
F('bookForm').onsubmit = async (e) => {
  e.preventDefault();
  const payload = {
    title: F('f-title').value, author: F('f-author').value, isbn: F('f-isbn').value,
    total_copies: F('f-total').value, category_id: F('f-cat').value,
    cover_url: F('f-cover').value, description: F('f-desc').value,
  };
  F('bookSave').disabled = true;
  try {
    if (editingBookId) await api('/books/' + editingBookId, { method: 'PUT', body: payload });
    else await api('/books', { method: 'POST', body: payload });
    bookDlg.close();
    toast(editingBookId ? 'Book updated' : 'Book added to the catalogue');
    if (tab !== 'books' && !editingBookId) setTab('books', true); else render();
  } catch (err) {
    F('bookMsg').textContent = err.message;
  }
  F('bookSave').disabled = false;
};

// ---------- sections ----------
async function renderCategories() {
  const list = await api('/categories');
  view.innerHTML =
    '<div class="toolbar"><input id="newCat" placeholder="New section name"><button class="btn primary" id="addCat">Add section</button></div>' +
    '<div class="card table-wrap"><table><thead><tr><th>Section</th><th>Books</th><th></th></tr></thead><tbody class="stagger">' +
    list.map(c => '<tr><td><span class="serif" style="font-size:22px">' + esc(c.name) + '</span></td><td><span class="pill plain">' + c.book_count + ' books</span></td>' +
      '<td><div class="row-actions"><button class="btn ghost small" data-rename="' + c.category_id + '">Rename</button>' +
      '<button class="btn danger small" data-delcat="' + c.category_id + '">Delete</button></div></td></tr>').join('') +
    '</tbody></table></div>';
  const add = () => act(async () => { await api('/categories', { method: 'POST', body: { name: F('newCat').value } }); return { message: 'Section added' }; });
  F('addCat').onclick = add;
  F('newCat').onkeydown = (e) => { if (e.key === 'Enter') add(); };
  view.querySelectorAll('[data-rename]').forEach(b => b.onclick = () => {
    const c = list.find(x => x.category_id == b.dataset.rename);
    const name = prompt('New name for "' + c.name + '"', c.name);
    if (name !== null) act(async () => { await api('/categories/' + c.category_id, { method: 'PUT', body: { name } }); return { message: 'Section renamed' }; });
  });
  view.querySelectorAll('[data-delcat]').forEach(b => b.onclick = () => {
    const c = list.find(x => x.category_id == b.dataset.delcat);
    if (confirm('Delete section "' + c.name + '"?')) act(async () => { await api('/categories/' + c.category_id, { method: 'DELETE' }); return { message: 'Section deleted' }; }, b.closest('tr'));
  });
}

// ---------- members + desk borrow ----------
async function renderMembers(books) {
  const [members, borrowings] = await Promise.all([api('/members'), api('/borrowings')]);
  const active = id => borrowings.filter(b => b.member_id === id && (b.status === 'Borrowed' || b.status === 'Pending')).length;
  view.innerHTML =
    '<div class="card reveal" style="margin-bottom:16px"><div class="section-title" style="margin:0 0 6px"><h2 style="font-size:28px">Lend a book <em>at the desk</em></h2></div>' +
    '<div class="toolbar" style="margin:0"><select class="select" id="dMember" style="min-width:200px">' +
    members.map(m => '<option value="' + m.member_id + '">' + esc(m.full_name) + '</option>').join('') + '</select>' +
    '<select class="select" id="dBook" style="min-width:280px;flex:1">' +
    books.slice().sort((a, b) => a.title.localeCompare(b.title)).map(b => '<option value="' + b.book_id + '"' + (b.available_copies === 0 ? ' disabled' : '') + '>' + esc(b.title) + ' — ' + b.available_copies + ' left</option>').join('') +
    '</select><button class="btn primary" id="dGo">Record borrow</button></div></div>' +
    '<div class="card table-wrap"><table><thead><tr><th>Member</th><th>Email</th><th>Phone</th><th>Joined</th><th>Active</th></tr></thead><tbody class="stagger">' +
    members.map(m => '<tr><td>' + memberCell(m.full_name) + '</td><td class="muted">' + esc(m.email) + '</td><td class="muted">' + esc(m.phone || '—') + '</td><td>' + fmtDate(m.join_date) + '</td>' +
      '<td><span class="pill ' + (active(m.member_id) ? 'avail' : 'plain') + '">' + active(m.member_id) + ' books</span></td></tr>').join('') +
    '</tbody></table></div>';
  observeReveals(view);
  F('dGo').onclick = () => act(() => api('/borrow/direct', { method: 'POST', body: { member_id: F('dMember').value, book_id: F('dBook').value } }));
}

setTab(tab, false);
