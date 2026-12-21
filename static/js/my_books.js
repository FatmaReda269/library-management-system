// My shelf: current loans with a due-date ring, pending requests, queues and history

let covers = new Map();   // book_id -> book (for cover links)

async function load() {
  try {
    const [list, reservations, books] = await Promise.all([api('/borrowings'), api('/reservations'), api('/books')]);
    covers = new Map(books.map(b => [b.book_id, b]));
    draw(list, reservations);
  } catch (err) {
    document.getElementById('loans').innerHTML = '<div class="empty">' + esc(err.message) + '</div>';
  }
}
const bookOf = r => Object.assign({ isbn: '', title: r.title, author: r.author }, covers.get(r.book_id) || {});

function ring(b) {
  const left = daysUntil(b.due_date);
  const total = 14 + (b.renewal_count ? 7 : 0);
  const frac = Math.max(0, Math.min(1, left / total));
  const C = 2 * Math.PI * 27;
  const cls = left < 0 ? 'late' : left <= 3 ? 'soon' : '';
  return '<div class="ring ' + cls + '" title="Due ' + fmtDate(b.due_date) + '"><svg viewBox="0 0 64 64">' +
    '<circle class="track" cx="32" cy="32" r="27"/>' +
    '<circle class="prog" cx="32" cy="32" r="27" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '" data-off="' + (C * (1 - (left < 0 ? 1 : frac))) + '"/></svg>' +
    '<div class="lbl"><div><b>' + Math.abs(left) + '</b><small>' + (left < 0 ? 'days late' : left === 1 ? 'day left' : 'days left') + '</small></div></div></div>';
}

function loanCard(b) {
  let action = '';
  if (b.renewal_count === 0 && !b.is_overdue) action = '<button class="btn soft small" data-renew="' + b.borrow_id + '">Renew +7 days</button>';
  else if (b.is_overdue) action = '<span class="badge overdue">Overdue · please return</span>';
  else action = '<span class="pill plain">Renewed once</span>';
  return '<div class="loan spot">' +
    '<a href="/hall#book-' + b.book_id + '">' + cover(bookOf(b), { size: 'M' }) + '</a>' +
    '<div class="body"><div class="t">' + esc(b.title) + '</div><div class="a">' + esc(b.author) + '</div>' +
    '<div class="a">Due ' + fmtDate(b.due_date) + '</div>' +
    '<div class="bottom">' + action + '</div></div>' + ring(b) + '</div>';
}

function pendingCard(b) {
  return '<div class="loan spot">' + '<a href="/hall#book-' + b.book_id + '">' + cover(bookOf(b), { size: 'M' }) + '</a>' +
    '<div class="body"><div class="t">' + esc(b.title) + '</div><div class="a">' + esc(b.author) + '</div>' +
    '<div class="a">Requested ' + fmtDate(b.borrow_date) + '</div>' +
    '<div class="bottom"><span class="badge Pending">Waiting for the librarian</span></div></div></div>';
}

function queueCard(r) {
  let dots = '';
  for (let i = 1; i <= Math.min(r.position, 8); i++) dots += '<span' + (i === r.position ? ' class="you" title="You"' : '') + '></span>';
  return '<div class="loan spot">' + '<a href="/hall#book-' + r.book_id + '">' + cover(bookOf(r), { size: 'M' }) + '</a>' +
    '<div class="body"><div class="t">' + esc(r.title) + '</div><div class="a">' + esc(r.author) + '</div>' +
    '<div class="a">You are <b>#' + r.position + '</b> in line · since ' + fmtDate(r.reserved_at) + '</div>' +
    '<div class="queue-vis">' + dots + '</div>' +
    '<div class="bottom"><button class="btn danger small" data-cancel="' + r.reservation_id + '">Leave queue</button></div></div></div>';
}

function empty(title, text, link) {
  return '<div class="card empty" style="grid-column:1/-1"><span class="serif">' + title + '</span>' + text +
    (link ? '<div style="margin-top:14px"><a class="btn ghost small" href="/hall">Browse the shelves &rarr;</a></div>' : '') + '</div>';
}

function draw(list, reservations) {
  const loans = list.filter(b => b.status === 'Borrowed');
  const pending = list.filter(b => b.status === 'Pending');
  const waiting = reservations.filter(r => r.status === 'Waiting');
  const past = list.filter(b => b.status === 'Returned' || b.status === 'Rejected');
  const overdue = loans.filter(b => b.is_overdue).length;

  document.getElementById('summary').innerHTML =
    '<span class="pill avail">' + loans.length + ' reading</span>' +
    '<span class="pill low">' + pending.length + ' pending</span>' +
    '<span class="pill mine">' + waiting.length + ' in queues</span>' +
    (overdue ? '<span class="pill out">' + overdue + ' overdue</span>' : '') +
    '<span class="pill plain">' + past.length + ' finished</span>';

  document.getElementById('loans').innerHTML = loans.length ? loans.map(loanCard).join('')
    : empty('Nothing on loan', 'Find something good in the library.', true);
  document.getElementById('pending').innerHTML = pending.length ? pending.map(pendingCard).join('')
    : empty('No pending requests', 'Requests you send appear here until they are approved.');
  document.getElementById('queue').innerHTML = waiting.length ? waiting.map(queueCard).join('')
    : empty('Not waiting for anything', 'When a book has no copies left you can join its waitlist.');
  document.getElementById('histCount').textContent = past.length + (past.length === 1 ? ' book' : ' books');
  document.getElementById('history').innerHTML = past.length ? past.map(b =>
    '<div class="tl-item">' + cover(bookOf(b), { size: 'M' }) +
    '<div class="grow"><b style="font-weight:500">' + esc(b.title) + '</b><div class="muted" style="font-size:13px">' + esc(b.author) + '</div></div>' +
    '<span class="muted" style="font-size:13px">' + (b.status === 'Returned' ? 'Returned ' + fmtDate(b.return_date) : 'Requested ' + fmtDate(b.borrow_date)) + '</span>' +
    statusBadge(b) + '</div>').join('') : '<div class="empty" style="padding:20px">Your finished books will show up here.</div>';

  // animate the rings after paint
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll('.ring .prog').forEach(c => { c.style.strokeDashoffset = c.dataset.off; });
  }));
  document.querySelectorAll('[data-renew]').forEach(btn => btn.onclick = () =>
    run(btn, () => api('/borrowings/' + btn.dataset.renew + '/renew', { method: 'POST' })));
  document.querySelectorAll('[data-cancel]').forEach(btn => btn.onclick = () =>
    run(btn, () => api('/reservations/' + btn.dataset.cancel + '/cancel', { method: 'POST' })));
}

async function run(btn, fn) {
  btn.disabled = true;
  try { toast((await fn()).message); }
  catch (err) { toast(err.message, 'error'); }
  await load();
  refreshNavCount();
}

load();
