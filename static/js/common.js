// Shared helpers for every page: API calls, toasts, covers, theme,
// the search palette, sliding pills, reveal-on-scroll, tilt and fly animations.

// ---------- theme (applied as early as possible) ----------
(function () {
  let t = null;
  try { t = localStorage.getItem('folio-theme'); } catch (e) { /* storage blocked */ }
  if (!t) t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
})();

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('folio-theme', next); } catch (e) { /* ignore */ }
}

const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- API ----------
async function api(path, options) {
  options = options || {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let res;
  try {
    res = await fetch('/api' + path, {
      method: options.method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    const err = new Error('Cannot reach the server, check your connection and try again');
    err.status = 0;
    throw err;
  } finally {
    clearTimeout(timer);
  }
  let data = {};
  try { data = await res.json(); } catch (e) { /* no body */ }
  if (res.status === 401 && !location.pathname.startsWith('/login')) location.href = '/login';
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------- small utils ----------
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function daysUntil(d) {
  const a = new Date(); a.setHours(0, 0, 0, 0);
  const b = new Date(d); b.setHours(0, 0, 0, 0);
  return Math.round((b - a) / 86400000);
}
function statusBadge(b) {
  let html = '<span class="badge ' + b.status + '">' + b.status + '</span>';
  if (b.is_overdue) html += '<span class="badge overdue">Overdue</span>';
  return html;
}
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
function initials(name) { return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join(''); }
const AVATARS = ['#fbe2d7', '#e3e9fd', '#fbeccd', '#efe3f7', '#dff1f3', '#f6e1e9'];
function avatar(name) { return '<span class="avatar" style="--av:' + AVATARS[hash(name) % AVATARS.length] + '">' + esc(initials(name)) + '</span>'; }

const ICONS = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  arrowL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>',
  arrowR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H19"/></svg>',
  copies: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="3" width="4" height="18" rx="1"/><rect x="10" y="3" width="4" height="18" rx="1"/><path d="m16.5 4.5 3.8 15.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 9M22 21a7 7 0 0 0-4-6.3"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5M12 18h.01"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/></svg>',
  hand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 12h4l3 8 4-16 3 8h4"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/></svg>',
};

// ---------- covers ----------
const COVER_PALETTE = [
  ['#1f2a44', '#f3e9d2'], ['#e4532c', '#fff5ee'], ['#2f5bea', '#eef2ff'], ['#17140f', '#f4c97a'],
  ['#7c3a5a', '#fbe8f0'], ['#c27411', '#fff6e6'], ['#3f3a8f', '#ecebff'], ['#0f5257', '#e3f6f5'],
  ['#d9cbb0', '#2b2416'], ['#9c2f2f', '#fde9e4'],
];
function coverSrc(b, size) {
  let url = b.cover_url || ('https://covers.openlibrary.org/b/isbn/' + b.isbn + '-L.jpg');
  if (size === 'M' && url.indexOf('covers.openlibrary.org') >= 0) url = url.replace('-L.jpg', '-M.jpg');
  return url;
}
function cover(b, opts) {
  opts = opts || {};
  const [bg, fg] = COVER_PALETTE[hash(b.title) % COVER_PALETTE.length];
  const style = '--fb:' + bg + ';--fb-ink:' + fg + (opts.w ? ';--w:' + opts.w + 'px' : '');
  return '<div class="cover' + (opts.cls ? ' ' + opts.cls : '') + '" style="' + style + '">' +
    '<div class="cover-fb"><span class="t">' + esc(b.title) + '</span><span class="a">' + esc(b.author) + '</span></div>' +
    '<img src="' + esc(coverSrc(b, opts.size || 'M')) + '" alt="' + esc(b.title) + ' cover" loading="' + (opts.eager ? 'eager' : 'lazy') + '" decoding="async" referrerpolicy="no-referrer" onload="coverLoad(this)" onerror="coverFail(this)">' +
    (opts.glare ? '<span class="glare"></span>' : '') +
    '</div>';
}
function coverLoad(img) {
  // Open Library answers with a 1x1 pixel when it has no cover
  if (img.naturalWidth < 20) return coverFail(img);
  img.parentElement.classList.add('loaded');
}
function coverFail(img) { img.parentElement.classList.add('failed'); }

// ---------- toasts ----------
function toast(text, type) {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'error' ? ' error' : '');
  el.innerHTML = '<span class="ic">' + (type === 'error' ? '!' : '&#10003;') + '</span><span>' + esc(text) + '</span>';
  box.appendChild(el);
  setTimeout(() => { el.classList.add('leaving'); setTimeout(() => el.remove(), 380); }, 4200);
}

// ---------- sliding pill for nav / chips / segmented tabs ----------
function movePill(container, pill, active) {
  if (!container || !pill || !active) return;
  pill.style.left = active.offsetLeft + 'px';
  pill.style.width = active.offsetWidth + 'px';
}

// ---------- reveal on scroll ----------
const revealer = ('IntersectionObserver' in window) ? new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); } });
}, { threshold: .12 }) : null;
function observeReveals(root) {
  (root || document).querySelectorAll('.reveal:not(.in)').forEach(el => revealer ? revealer.observe(el) : el.classList.add('in'));
}

// ---------- 3D tilt following the pointer ----------
function attachTilt(el, target) {
  if (!el || REDUCED) return;
  target = target || el.querySelector('.cover');
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5;
    const y = (e.clientY - r.top) / r.height - .5;
    target.style.setProperty('--ry', (x * 30 - 6) + 'deg');
    target.style.setProperty('--rx', (-y * 18) + 'deg');
    target.style.setProperty('--gx', (x + .5) * 100 + '%');
    target.style.setProperty('--gy', (y + .5) * 100 + '%');
  });
  el.addEventListener('pointerleave', () => {
    target.style.removeProperty('--ry'); target.style.removeProperty('--rx');
  });
}

// spotlight that follows the cursor on .spot cards
document.addEventListener('pointermove', e => {
  const el = e.target.closest && e.target.closest('.spot');
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
  el.style.setProperty('--my', (e.clientY - r.top) + 'px');
});

// ---------- count-up numbers ----------
function countUp(root) {
  (root || document).querySelectorAll('[data-count]').forEach(el => {
    const to = Number(el.dataset.count) || 0;
    if (REDUCED || to === 0) { el.textContent = to; return; }
    const start = performance.now(), dur = 1100;
    const step = now => {
      const p = Math.min(1, (now - start) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// ---------- fly a cover to the "My shelf" link, with a little burst ----------
function flyToShelf(fromEl) {
  const target = document.querySelector('[data-shelf-link]');
  if (!fromEl || !target || REDUCED) return;
  const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
  const img = fromEl.querySelector('img');
  const fly = document.createElement('div');
  fly.className = 'flyer';
  fly.style.cssText = 'left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;height:' + a.height + 'px;background:' + getComputedStyle(fromEl).backgroundColor;
  if (img && fromEl.classList.contains('loaded')) fly.innerHTML = '<img src="' + img.src + '" alt="">';
  document.body.appendChild(fly);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  fly.animate([
    { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
    { transform: 'translate(' + dx * .4 + 'px,' + (dy * .4 - 120) + 'px) scale(.6) rotate(-12deg)', opacity: 1, offset: .5 },
    { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.08) rotate(-30deg)', opacity: .4 },
  ], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => {
    fly.remove();
    const count = target.querySelector('.nav-count') || target;
    count.classList.remove('bump'); void count.offsetWidth; count.classList.add('bump');
    burst(b.left + b.width / 2, b.top + b.height / 2);
  };
}
function burst(x, y) {
  const colors = ['#e4532c', '#ff8a5c', '#2f5bea', '#f0a53a', '#17140f'];
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.cssText = 'left:' + x + 'px;top:' + y + 'px;background:' + colors[i % colors.length];
    document.body.appendChild(c);
    const ang = Math.random() * Math.PI * 2, dist = 30 + Math.random() * 50;
    c.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: 'translate(' + Math.cos(ang) * dist + 'px,' + (Math.sin(ang) * dist + 30) + 'px) rotate(' + (Math.random() * 360) + 'deg)', opacity: 0 },
    ], { duration: 800 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => c.remove();
  }
}

// ---------- command palette (search everywhere: "/" or Ctrl+K) ----------
const Palette = {
  books: null, items: [], index: 0, el: null,
  async open() {
    if (!this.el) this.build();
    this.el.hidden = false;
    const input = this.el.querySelector('input');
    input.value = '';
    input.focus();
    if (!this.books) {
      this.el.querySelector('.palette-list').innerHTML = '<div class="palette-empty">Loading the catalogue…</div>';
      try { this.books = await api('/books'); } catch (e) { this.books = []; toast(e.message, 'error'); }
    }
    this.render('');
  },
  close() { if (this.el) this.el.hidden = true; },
  build() {
    const el = document.createElement('div');
    el.className = 'palette'; el.hidden = true;
    el.innerHTML = '<div class="palette-backdrop"></div><div class="palette-box" role="dialog" aria-label="Search books">' +
      '<div class="palette-input">' + ICONS.search + '<input placeholder="Search by title, author, ISBN or section…" autocomplete="off"><kbd>esc</kbd></div>' +
      '<div class="palette-list"></div>' +
      '<div class="palette-foot"><span><kbd>&uarr;</kbd> <kbd>&darr;</kbd> move</span><span><kbd>enter</kbd> open</span><span><kbd>esc</kbd> close</span></div></div>';
    document.body.appendChild(el);
    this.el = el;
    el.querySelector('.palette-backdrop').onclick = () => this.close();
    const input = el.querySelector('input');
    input.addEventListener('input', () => this.render(input.value));
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); this.move(1); }
      if (e.key === 'ArrowUp') { e.preventDefault(); this.move(-1); }
      if (e.key === 'Enter' && this.items[this.index]) this.choose(this.items[this.index]);
      if (e.key === 'Escape') this.close();
    });
  },
  render(q) {
    q = q.trim().toLowerCase();
    const hl = s => {
      s = esc(s);
      if (!q) return s;
      const i = s.toLowerCase().indexOf(esc(q));
      return i < 0 ? s : s.slice(0, i) + '<mark>' + s.slice(i, i + esc(q).length) + '</mark>' + s.slice(i + esc(q).length);
    };
    const list = (this.books || []).filter(b => !q ||
      (b.title + ' ' + b.author + ' ' + b.isbn + ' ' + b.category).toLowerCase().includes(q)).slice(0, 40);
    this.items = list; this.index = 0;
    const box = this.el.querySelector('.palette-list');
    if (!list.length) { box.innerHTML = '<div class="palette-empty">No book matches “' + esc(q) + '”.</div>'; return; }
    box.innerHTML = list.map((b, i) =>
      '<button class="palette-item' + (i === 0 ? ' on' : '') + '" data-i="' + i + '">' + cover(b, { size: 'M' }) +
      '<span class="grow"><div class="pt">' + hl(b.title) + '</div><div class="pa">' + hl(b.author) + ' · ' + esc(b.category) + '</div></span>' +
      availPill(b) + '</button>').join('');
    box.querySelectorAll('.palette-item').forEach(btn => {
      btn.onclick = () => this.choose(this.items[Number(btn.dataset.i)]);
      btn.onmouseenter = () => this.setIndex(Number(btn.dataset.i));
    });
  },
  move(d) { if (this.items.length) this.setIndex((this.index + d + this.items.length) % this.items.length); },
  setIndex(i) {
    this.index = i;
    this.el.querySelectorAll('.palette-item').forEach((b, j) => b.classList.toggle('on', j === i));
    const on = this.el.querySelector('.palette-item.on');
    if (on) on.scrollIntoView({ block: 'nearest' });
  },
  choose(b) {
    this.close();
    if (location.pathname === '/hall') location.hash = 'book-' + b.book_id;
    else location.href = '/hall#book-' + b.book_id;
  },
};

function availPill(b, mineLabel) {
  if (mineLabel) return '<span class="pill mine">' + mineLabel + '</span>';
  if (b.available_copies === 0) return '<span class="pill out">Waitlist</span>';
  if (b.available_copies === 1) return '<span class="pill low">1 left</span>';
  return '<span class="pill avail">' + b.available_copies + ' available</span>';
}

document.addEventListener('keydown', e => {
  const typing = /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable;
  if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
    if (document.body.dataset.noPalette) return;
    e.preventDefault();
    Palette.open();
  }
});

async function logout() {
  try { await api('/logout', { method: 'POST' }); } catch (e) { /* go anyway */ }
  location.href = '/login';
}

// ---------- page chrome ----------
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-open-palette]').forEach(b => b.onclick = () => Palette.open());
  document.querySelectorAll('[data-theme-toggle]').forEach(b => b.onclick = toggleTheme);
  const nav = document.querySelector('.nav');
  if (nav) {
    const pill = nav.querySelector('.nav-pill');
    const place = () => movePill(nav, pill, nav.querySelector('a.active'));
    place(); window.addEventListener('resize', place);
    if (document.fonts) document.fonts.ready.then(place);
  }
  const bar = document.querySelector('.topbar');
  if (bar) {
    const onScroll = () => bar.classList.toggle('scrolled', scrollY > 8);
    onScroll(); addEventListener('scroll', onScroll, { passive: true });
  }
  observeReveals();
});
