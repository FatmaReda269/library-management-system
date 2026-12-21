// Login / register, with an animated wall of book covers

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const roleInput = document.getElementById('l-role');
const roleToggle = document.getElementById('roleToggle');

// ---- cover wall (public page, so the list is static) ----
const COVER_IDS = {"9780735211292": "12539702", "9781455586691": "14859612", "9780804137386": "7285986", "9780812981605": "15266525", "9780374533557": "7889800", "9780345472328": "15143681", "9780857197689": "15256769", "9780374159122": "12043895", "9780143126560": "7892515", "9780143130727": "15147241", "9780062316110": "11237094", "9780062315007": "15091614", "9781591842804": "14811374", "9781948836531": "9129784", "9781501111105": "15169731", "9780358003328": "9261174", "9781594484803": "7350799", "9780451524935": "15286255", "9780804139298": "9002334", "9780735214484": "8782615"};
const WALL = [
  ['Atomic Habits', 'James Clear', '9780735211292'], ['Deep Work', 'Cal Newport', '9781455586691'],
  ['Essentialism', 'Greg McKeown', '9780804137386'], ['The Power of Habit', 'Charles Duhigg', '9780812981605'],
  ['Thinking, Fast and Slow', 'Daniel Kahneman', '9780374533557'], ['Mindset', 'Carol S. Dweck', '9780345472328'],
  ['The Psychology of Money', 'Morgan Housel', '9780857197689'], ['Four Thousand Weeks', 'Oliver Burkeman', '9780374159122'],
  ['Getting Things Done', 'David Allen', '9780143126560'], ['Ikigai', 'Héctor García', '9780143130727'],
  ['Sapiens', 'Yuval Noah Harari', '9780062316110'], ['The Alchemist', 'Paulo Coelho', '9780062315007'],
  ['Start with Why', 'Simon Sinek', '9781591842804'], ['Indistractable', 'Nir Eyal', '9781948836531'],
  ['Grit', 'Angela Duckworth', '9781501111105'], ['Tiny Habits', 'BJ Fogg', '9780358003328'],
  ['Drive', 'Daniel H. Pink', '9781594484803'], ['1984', 'George Orwell', '9780451524935'],
  ['Zero to One', 'Peter Thiel', '9780804139298'], ['Range', 'David Epstein', '9780735214484'],
].map(([title, author, isbn]) => ({ title, author, isbn, cover_url: COVER_IDS[isbn] ? 'https://covers.openlibrary.org/b/id/' + COVER_IDS[isbn] + '-L.jpg' : null }));

(function buildWall() {
  for (let c = 0; c < 4; c++) {
    const col = document.getElementById('wall' + (c + 1));
    const mine = WALL.filter((_, i) => i % 4 === c);
    const html = mine.concat(mine).concat(mine).map(b => cover(b, { size: 'M' })).join('');
    col.innerHTML = html + html; // doubled so the loop is seamless
  }
})();

// ---- role toggle ----
roleToggle.querySelectorAll('button').forEach(btn => {
  btn.onclick = () => setRole(btn.dataset.role);
});
function setRole(role) {
  roleInput.value = role;
  roleToggle.classList.toggle('right', role === 'librarian');
  roleToggle.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.role === role));
}

// ---- switch forms ----
function show(which) {
  const login = which === 'login';
  loginForm.hidden = !login;
  registerForm.hidden = login;
  document.getElementById('formTitle').innerHTML = login ? 'Welcome <em>back.</em>' : 'Start your <em>shelf.</em>';
  document.getElementById('formSub').textContent = login
    ? 'Sign in to borrow, reserve and renew books.'
    : 'Create a member account in a few seconds.';
  (login ? loginForm : registerForm).querySelector('input:not([type=hidden])').focus();
}
document.getElementById('toRegister').onclick = () => show('register');
document.getElementById('toLogin').onclick = () => show('login');

function goHome(user) {
  document.querySelector('.login-card').animate(
    [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-16px)' }],
    { duration: 280, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => { location.href = user.role === 'librarian' ? '/librarian' : '/hall'; }, 260);
}

async function submit(btn, fn, msg) {
  msg.textContent = '';
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = 'One moment…';
  try {
    goHome(await fn());
  } catch (err) {
    msg.textContent = err.message;
    btn.disabled = false;
    btn.textContent = label;
  }
}

loginForm.onsubmit = (e) => {
  e.preventDefault();
  submit(loginForm.querySelector('.btn.primary'), () => api('/login', { method: 'POST', body: {
    role: roleInput.value,
    email: document.getElementById('l-email').value,
    password: document.getElementById('l-pass').value,
  }}), document.getElementById('l-msg'));
};

registerForm.onsubmit = (e) => {
  e.preventDefault();
  submit(registerForm.querySelector('.btn.primary'), () => api('/register', { method: 'POST', body: {
    full_name: document.getElementById('r-name').value,
    email: document.getElementById('r-email').value,
    password: document.getElementById('r-pass').value,
    phone: document.getElementById('r-phone').value,
  }}), document.getElementById('r-msg'));
};

// ---- demo accounts (the sample accounts from the README) ----
const DEMO = {
  librarian: ['librarian@example.com', 'librarian123'],
  member: ['mona@example.com', 'member123'],
};
document.querySelectorAll('[data-demo]').forEach(btn => {
  btn.onclick = () => {
    const role = btn.dataset.demo;
    setRole(role);
    const [email, pass] = DEMO[role];
    const emailEl = document.getElementById('l-email'), passEl = document.getElementById('l-pass');
    emailEl.value = ''; passEl.value = '';
    let i = 0;   // type it in, for a bit of life
    const tick = setInterval(() => {
      emailEl.value = email.slice(0, ++i);
      if (i >= email.length) {
        clearInterval(tick);
        passEl.value = pass;
        loginForm.requestSubmit();
      }
    }, REDUCED ? 0 : 18);
  };
});
