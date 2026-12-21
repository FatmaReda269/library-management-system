# Folio kit: Install button + Arabic/English

## الملفات
```
public/manifest.json          -> بيخلي المتصفح يعرف إن الموقع app
public/sw.js                  -> service worker (لازم يتخدم من /sw.js)
public/icons/*.png            -> أيقونات التطبيق
public/static/folio-extras.js -> زرار Install + زرار العربي/English
```

## الخطوات

### 1) انسخي الملفات
- انسخي محتوى فولدر `public` جوه فولدر `public` في مشروعك (لو مفيش فولدر `public` اعمليه جنب `vercel.json`).
- النتيجة لازم تبقى:
  - `https://YOUR-SITE.vercel.app/manifest.json`
  - `https://YOUR-SITE.vercel.app/sw.js`
  - `https://YOUR-SITE.vercel.app/static/folio-extras.js`

### 2) ضيفي 3 سطور في الـ base template (جوه `<head>`)
```html
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#0f0f10">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
```
وقبل `</body>` على طول:
```html
<script src="/static/folio-extras.js" defer></script>
```
لو عندك أكتر من template (login مثلاً بصفحة لوحدها) حطي السطور في كل واحدة.

### 3) ارفعي
```powershell
git add -A
git commit -m "Add PWA install button and Arabic/English"
git push
```
Vercel هيعمل deploy لوحده.

### 4) جربي
- افتحي الموقع في Chrome، وأيقونة Install هتظهر في شريط العنوان + زرار "Install app" جنب Log out.
- F12 > Application > Manifest: لازم مفيش errors.

## لو /sw.js أو /manifest.json طلعوا 404
معناها إن فولدر `public` مش بيتخدم من الجذر. الحل في Flask:
```python
from flask import send_from_directory

@app.route('/sw.js')
def sw():
    return send_from_directory('public', 'sw.js', mimetype='application/javascript')

@app.route('/manifest.json')
def manifest():
    return send_from_directory('public', 'manifest.json', mimetype='application/manifest+json')
```
(والأيقونات لازم تبقى متاحة على `/icons/...`.)

## ملاحظات
- الترجمة بتشتغل على كلمات الواجهة (الأزرار والقوايم). أسماء الكتب والأوصاف جاية من الداتابيز فهتفضل إنجليزي.
- عشان تضيفي ترجمة لكلمة: افتحي `folio-extras.js` وضيفي سطر في `PAIRS`، زي `['Return book', 'إرجاع الكتاب']`.
- اختيار اللغة بيتحفظ في المتصفح.
