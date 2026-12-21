/* Folio extras: "Install app" button (PWA) + Arabic / English switch with RTL.
   Add ONE line to your base template:  <script src="/static/folio-extras.js" defer></script>  */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     1) Dictionary  (English -> Arabic).  Add your own lines at the end.
     Keys are matched on the WHOLE text of an element, ignoring case.
     ------------------------------------------------------------------ */
  var PAIRS = [
    // navigation
    ['Discover', 'اكتشف'], ['My shelf', 'رفّي'], ['My books', 'كتبي'], ['Search the library', 'ابحث في المكتبة'],
    ['Search', 'بحث'], ['Search books', 'ابحث عن كتاب'], ['Log out', 'تسجيل الخروج'], ['Logout', 'تسجيل الخروج'],
    ['Log in', 'تسجيل الدخول'], ['Login', 'تسجيل الدخول'], ['Sign in', 'تسجيل الدخول'], ['Sign up', 'إنشاء حساب'],
    ['Register', 'إنشاء حساب'], ['Create account', 'إنشاء حساب'], ['Home', 'الرئيسية'], ['Profile', 'الملف الشخصي'],
    ['Settings', 'الإعدادات'], ['Dashboard', 'لوحة التحكم'], ['Back', 'رجوع'], ['Next', 'التالي'], ['Previous', 'السابق'],
    // roles & account
    ['Member', 'عضو'], ['Members', 'الأعضاء'], ['Librarian', 'أمين المكتبة'], ['Admin', 'مدير'],
    ['Email', 'البريد الإلكتروني'], ['Password', 'كلمة المرور'], ['Name', 'الاسم'], ['Full name', 'الاسم بالكامل'],
    ['Phone', 'الهاتف'], ['Welcome', 'أهلاً بك'], ['Welcome back', 'أهلاً بعودتك'],
    // hero (split across several spans in the design)
    ['Read the book that', 'اقرأ الكتاب الذي'], ['changes', 'يغيّر'], ['how you work.', 'طريقة عملك.'],
    ['Pick of the day', 'اختيار اليوم'],
    // books
    ['Books', 'الكتب'], ['Book', 'كتاب'], ['Title', 'العنوان'], ['Author', 'المؤلف'], ['ISBN', 'ISBN'],
    ['Category', 'القسم'], ['Categories', 'الأقسام'], ['All', 'الكل'], ['All books', 'كل الكتب'], ['Copies', 'النسخ'],
    ['Available', 'متاح'], ['Unavailable', 'غير متاح'], ['Out of stock', 'غير متوفر'], ['Description', 'الوصف'],
    ['Add book', 'إضافة كتاب'], ['Add a book', 'إضافة كتاب'], ['Edit', 'تعديل'], ['Delete', 'حذف'], ['Save', 'حفظ'],
    ['Cancel', 'إلغاء'], ['Close', 'إغلاق'], ['Confirm', 'تأكيد'], ['Submit', 'إرسال'], ['Details', 'التفاصيل'],
    // borrowing
    ['Borrow', 'استعارة'], ['Borrow this book', 'استعر هذا الكتاب'], ['Return', 'إرجاع'], ['Return book', 'إرجاع الكتاب'],
    ['Borrowed', 'مستعار'], ['Borrowings', 'الاستعارات'], ['Pending', 'قيد الانتظار'], ['Approved', 'تمت الموافقة'],
    ['Rejected', 'مرفوض'], ['Returned', 'تم الإرجاع'], ['Overdue', 'متأخر'], ['Approve', 'موافقة'], ['Reject', 'رفض'],
    ['Due date', 'تاريخ الاستحقاق'], ['Borrow date', 'تاريخ الاستعارة'], ['Status', 'الحالة'], ['Actions', 'الإجراءات'],
    ['Request', 'طلب'], ['Cancel request', 'إلغاء الطلب'], ['Activity', 'النشاط'], ['History', 'السجل'],
    ['Fine', 'الغرامة'], ['Fines', 'الغرامات'], ['Total', 'الإجمالي'],
    ['Nothing here yet', 'لا يوجد شيء هنا بعد'], ['No books found', 'لا توجد كتب'], ['Loading...', 'جاري التحميل...'],
    // shelves
    ['Productivity', 'الإنتاجية'], ['Business & Money', 'الأعمال والمال'], ['Self Development', 'تطوير الذات'],
    ['Arabic Stories', 'قصص عربية'], ['History Stories', 'قصص تاريخية'], ['Kids Stories', 'قصص أطفال'],
    ['Fantasy Stories', 'قصص خيالية'], ['Fiction', 'روايات'], ['Science', 'العلوم'], ['Technology', 'التقنية'],
    ['History', 'التاريخ'], ['Philosophy', 'الفلسفة'], ['Programming', 'البرمجة'], ['Computer Science', 'علوم الحاسب'],
    ['Engineering', 'الهندسة'], ['Mathematics', 'الرياضيات'], ['Physics', 'الفيزياء'], ['Literature', 'الأدب'],
    // pwa
    ['Install app', 'تثبيت التطبيق'],
    ['To install: tap Share, then Add to Home Screen', 'للتثبيت: اضغط على مشاركة ثم إضافة إلى الشاشة الرئيسية']
  ];

  // regex rules for sentences that contain numbers / names
  var RULES = [
    [/^good (morning|afternoon|evening),\s*(.+?)\s*[—–-]\s*(\d+) books\s*[·•]\s*(\d+) copies on the shelves$/i,
      function (m, part, name, b, c) {
        return (/morning/i.test(part) ? 'صباح الخير' : 'مساء الخير') + '، ' + name + ' — ' + b + ' كتاب · ' + c + ' نسخة على الأرفف';
      }],
    [/^good (morning|afternoon|evening),?\s*(.*)$/i,
      function (m, part, name) { return (/morning/i.test(part) ? 'صباح الخير' : 'مساء الخير') + (name ? '، ' + name : ''); }],
    [/^(\d+) books?$/i, function (m, n) { return n + ' كتاب'; }],
    [/^(\d+) copies$/i, function (m, n) { return n + ' نسخة'; }],
    [/^(\d+) of (\d+) available$/i, function (m, a, t) { return a + ' من ' + t + ' متاح'; }]
  ];

  var D = Object.create(null);
  PAIRS.forEach(function (p) { D[p[0].toLowerCase()] = p[1]; });
  // let other scripts extend it:  window.FOLIO_I18N = [['Hello','مرحبا'], ...]  (before this file)
  (window.FOLIO_I18N || []).forEach(function (p) { D[p[0].toLowerCase()] = p[1]; });

  /* ------------------------------------------------------------------
     2) Small tools bar (language + install). It docks next to "Log out"
        in the navbar; on pages without it (login) it floats at the top.
     ------------------------------------------------------------------ */
  var css = document.createElement('style');
  css.textContent =
    '#folio-tools{display:inline-flex;align-items:center;gap:8px;vertical-align:middle}' +
    '#folio-tools.floating{position:fixed;top:12px;inset-inline-end:12px;z-index:99999}' +
    '.folio-btn{font:inherit;font-size:14px;line-height:1;color:inherit;background:transparent;' +
    'border:1px solid rgba(128,128,128,.45);border-radius:999px;padding:10px 16px;cursor:pointer;white-space:nowrap}' +
    '.folio-btn:hover{background:rgba(128,128,128,.15)}' +
    '#folio-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);max-width:90vw;z-index:99999;' +
    'background:#222;color:#fff;padding:12px 18px;border-radius:12px;font-size:14px;text-align:center}' +
    'html[dir=rtl] *{letter-spacing:normal !important;text-transform:none !important}' +
    'html[lang=ar] body,html[lang=ar] h1,html[lang=ar] h2,html[lang=ar] h3,html[lang=ar] h4,html[lang=ar] p,' +
    'html[lang=ar] a,html[lang=ar] button,html[lang=ar] input,html[lang=ar] textarea,html[lang=ar] select,' +
    'html[lang=ar] label,html[lang=ar] span,html[lang=ar] div,html[lang=ar] td,html[lang=ar] th{' +
    'font-family:"Cairo",system-ui,-apple-system,"Segoe UI",sans-serif}';
  document.head.appendChild(css);

  var tools = null;
  function getTools() {
    if (!tools) {
      tools = document.createElement('div');
      tools.id = 'folio-tools';
    }
    return tools;
  }

  function dock() {
    var t = getTools();
    var out = Array.prototype.slice.call(document.querySelectorAll('button,a')).filter(function (e) {
      return !t.contains(e) && /^\s*(log\s*out|sign\s*out|تسجيل الخروج)\s*$/i.test(e.textContent);
    })[0];
    if (out && out.parentNode) {
      if (t.nextSibling !== out || t.parentNode !== out.parentNode) out.parentNode.insertBefore(t, out);
      t.classList.remove('floating');
    } else if (!t.isConnected || !t.classList.contains('floating')) {
      t.classList.add('floating');
      if (!t.isConnected || t.parentNode !== document.body) document.body.appendChild(t);
    }
  }

  /* ------------------------------------------------------------------
     3) Arabic / English
     ------------------------------------------------------------------ */
  var lang = 'en';
  try { lang = localStorage.getItem('folio_lang') || 'en'; } catch (e) {}
  var nodes = new Map();            // text node -> {o: original, t: translated}
  var ATTRS = ['placeholder', 'title', 'aria-label'];

  function tr(s) {
    var m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var core = m[2].replace(/\s+/g, ' ');
    if (!core) return null;
    var hit = D[core.toLowerCase()];
    if (hit === undefined) {
      for (var i = 0; i < RULES.length; i++) {
        var mm = core.match(RULES[i][0]);
        if (mm) { hit = RULES[i][1].apply(null, mm); break; }
      }
    }
    return hit === undefined ? null : m[1] + hit + m[3];
  }

  function skipEl(el) {
    return !el || !el.closest || el.closest('script,style,textarea,code,pre,noscript,[data-no-i18n]');
  }

  function textToAr(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      if (skipEl(n.parentNode)) continue;
      var rec = nodes.get(n), cur = n.nodeValue;
      if (rec && cur === rec.t) continue;
      var t = tr(cur);
      if (t !== null && t !== cur) { nodes.set(n, { o: cur, t: t }); n.nodeValue = t; }
      else if (rec) nodes.delete(n);
    }
  }

  function attrsToAr(root) {
    var list = root.querySelectorAll('[placeholder],[title],[aria-label]');
    Array.prototype.forEach.call(list, function (el) {
      if (skipEl(el)) return;
      ATTRS.forEach(function (a) {
        if (!el.hasAttribute(a)) return;
        var k = 'data-o-' + a, cur = el.getAttribute(a);
        if (el.hasAttribute(k) && cur === el.getAttribute(k + '-t')) return;
        var t = tr(cur);
        if (t !== null && t !== cur) { el.setAttribute(k, cur); el.setAttribute(k + '-t', t); el.setAttribute(a, t); }
      });
    });
  }

  function revert() {
    nodes.forEach(function (rec, n) { if (n.isConnected && n.nodeValue === rec.t) n.nodeValue = rec.o; });
    nodes.clear();
    ATTRS.forEach(function (a) {
      var k = 'data-o-' + a;
      Array.prototype.forEach.call(document.querySelectorAll('[' + k + ']'), function (el) {
        el.setAttribute(a, el.getAttribute(k));
        el.removeAttribute(k); el.removeAttribute(k + '-t');
      });
    });
  }

  var obs = null, queued = false;
  function observe() {
    if (obs) obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function run() {
    if (obs) obs.disconnect();
    dock();
    if (lang === 'ar') { textToAr(document.body); attrsToAr(document.body); }
    observe();
  }
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; run(); });
  }

  var langBtn = null;
  function setLang(l) {
    lang = l;
    try { localStorage.setItem('folio_lang', l); } catch (e) {}
    var h = document.documentElement;
    h.lang = l;
    h.dir = l === 'ar' ? 'rtl' : 'ltr';
    if (l === 'ar') {
      if (!document.getElementById('folio-cairo')) {
        var lk = document.createElement('link');
        lk.id = 'folio-cairo'; lk.rel = 'stylesheet';
        lk.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap';
        document.head.appendChild(lk);
      }
    } else {
      if (obs) obs.disconnect();
      revert();
    }
    if (langBtn) langBtn.textContent = l === 'ar' ? 'English' : 'العربية';
    run();
  }

  /* ------------------------------------------------------------------
     4) Install (PWA)
     ------------------------------------------------------------------ */
  var deferred = null, installBtn = null;
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

  function toast(msg) {
    var old = document.getElementById('folio-toast'); if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'folio-toast'; d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 6000);
  }

  function showInstall() {
    if (installBtn || standalone) return;
    installBtn = document.createElement('button');
    installBtn.type = 'button';
    installBtn.className = 'folio-btn';
    installBtn.id = 'folio-install';
    installBtn.textContent = 'Install app';
    installBtn.addEventListener('click', function () {
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function () { deferred = null; hideInstall(); });
      } else if (isIOS) {
        toast('To install: tap Share, then Add to Home Screen');
      }
    });
    getTools().appendChild(installBtn);
    schedule();
  }
  function hideInstall() { if (installBtn) { installBtn.remove(); installBtn = null; } }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e; showInstall();
  });
  window.addEventListener('appinstalled', function () { deferred = null; hideInstall(); });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  /* ------------------------------------------------------------------
     5) Start
     ------------------------------------------------------------------ */
  function init() {
    langBtn = document.createElement('button');
    langBtn.type = 'button';
    langBtn.className = 'folio-btn';
    langBtn.id = 'folio-lang';
    langBtn.setAttribute('data-no-i18n', '');
    langBtn.addEventListener('click', function () { setLang(lang === 'ar' ? 'en' : 'ar'); });
    getTools().appendChild(langBtn);

    obs = new MutationObserver(schedule);
    if (isIOS && !standalone) showInstall();
    setLang(lang);          // applies saved language (default English)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
