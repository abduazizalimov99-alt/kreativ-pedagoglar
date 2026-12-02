# Kreativ Pedagoglar

O‘zbek tilidagi o‘qituvchilar platformasi: test yaratish, o‘yin ko‘rinishida ishlash, ommaviy havola orqali o‘quvchi javoblarini yig‘ish va natijalarni ko‘rish.

## Imkoniyatlar
- Email/parol orqali ro‘yxatdan o‘tish va kirish; parollar Werkzeug yordamida xeshlanadi.
- Ixtiyoriy Google OAuth 2.0 (server muhit o‘zgaruvchilari orqali).
- O‘qituvchining shaxsiy kabineti, testlarni qidirish, filtrlash, tahrirlash va o‘chirish.
- 1–100 savolli testlar: 2–4 variantli va ochiq savollar, ball va javob mezonlari.
- Basketbol, bouling va futbol sahnalari (v10): bola qahramon, tomoshabinlar, tovushlar. To‘g‘ri javob — gol/xalqa/strayk va ✓ belgisi; noto‘g‘ri — qutqaruv, ustun, chetga ketgan shar va ✗ belgisi. Tanlangan variant yashil/qizil bo‘ladi. Sahna proporsiyasi saqlanadi, `prefers-reduced-motion` hurmat qilinadi, tovushni o‘chirish tugmasi bor.
- Har bir test 6 xonali kodga ega (havola o‘rniga). Bosh sahifadagi «Test yechish» tugmasi kod kiritish oynasini ochadi; kod `/api/join` orqali tekshiriladi (so‘rovlar soni cheklangan). Eski bazalarda `join_code` ustuni va kodlar ishga tushganda avtomatik qo‘shiladi.
- Ro‘yxatdan o‘tmasdan ommaviy test bajarish; serverda tekshirish va natijalarni saqlash.
- Ochiq savollar avtomatik baholanmaydi: o‘qituvchi namunaviy javob bilan solishtirib qo‘lda ball beradi.
- Natijalar, o‘quvchi ishi va qo‘lda baholash.
- CSRF himoyasi, server validatsiyasi, egalik tekshiruvlari, rate limiting va xavfsiz cookie sozlamalari.
- PostgreSQL production uchun; SQLite faqat lokal ishlab chiqish uchun. Production muhitida DATABASE_URL bo‘lmasa yoki SQLite bo‘lsa, ilova ataylab ishga tushmaydi — testlar yo‘qolishining oldi olinadi.

## Lokal ishga tushirish

Python 3.10+ talab qilinadi.

```bash
python -m venv .venv
# Windows:
.venv\\Scripts\\activate
# macOS/Linux:
source .venv/bin/activate
pip install -r requirements.txt
```

`.env.example` faylidan `.env` nusxa oling va `SECRET_KEY` ni o‘zingiz yarating. So‘ng:

```bash
python app.py
```

Brauzerda http://127.0.0.1:5000 ni oching. Birinchi ishga tushishda `db.create_all()` jadvallarni xavfsiz ravishda yaratadi. SQLite fayli lokalda `kreativ.db` nomi bilan paydo bo‘ladi (Git tomonidan kuzatilmaydi).

## Muhit o‘zgaruvchilari

| O‘zgaruvchi | Vazifasi |
|---|---|
| `SECRET_KEY` | Flask sessiyasi va CSRF uchun maxfiy, tasodifiy kalit. Productionda albatta almashtiring. |
| `DATABASE_URL` | PostgreSQL ulanish satri yoki lokal SQLite manzili. |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID (ixtiyoriy). |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret (ixtiyoriy). |
| `RATELIMIT_STORAGE_URI` | Flask-Limiter storage; hozir `memory://`, ko‘p workerli productionda Redis tavsiya etiladi. |
| `FLASK_ENV` | `production` qiymatida secure session cookie yoqiladi. |

## Google OAuth sozlash
1. Google Cloud Console'da OAuth consent screen va Web application OAuth client yarating.
2. Authorized redirect URI ga `https://SIZNING-DOMEN/auth/google/callback` ni kiriting (lokal sinov uchun `http://127.0.0.1:5000/auth/google/callback`).
3. Render yoki `.env` ichida `GOOGLE_CLIENT_ID` va `GOOGLE_CLIENT_SECRET` ni belgilang.
4. Kalitlar yo‘q bo‘lsa, Google tugmasi foydalanuvchiga tushunarli xabar ko‘rsatadi.

## Bepul joylash (Render Free + Supabase Free)

Ushbu konfiguratsiya Render'da faqat bepul web-servisni ishga tushiradi; ma'lumotlar bazasi alohida Supabase Free PostgreSQL'da turadi. Render'ning lokal fayl tizimi vaqtinchalik, shuning uchun SQLite ishlatmang. `DATABASE_URL` doimo Supabase PostgreSQL ulanish satri bo'lishi kerak.

1. Supabase'da bepul loyiha yarating: https://supabase.com/dashboard.
2. Project Settings → Database → Connection string bo'limidan **Session pooler** ulanish satrini oling (connection string URI). Parol o'rniga loyiha DB parolini kiriting. `sslmode=require` parametrini saqlang.
3. GitHub'ga ushbu loyiha fayllarini yuklang.
4. Render'da New → Blueprint orqali repozitoriyani ulang. `render.yaml` bepul Web Service yaratadi.
5. Render servisining Environment bo'limida `DATABASE_URL` qiymatiga Supabase ulanish satrini kiriting. `SECRET_KEY` avtomatik yaratiladi.
6. Deploy qiling. Ilova ishga tushgach, yangi test yarating va qayta kirib saqlanganini tekshiring.

**Bepul tarif cheklovlari:** Supabase Free har bir loyiha uchun 500 MB ma'lumotlar bazasi beradi; bir hafta davomida faollik past bo'lsa loyiha vaqtincha pauzaga qo'yilishi mumkin. Pauza ma'lumotlarni o'chirmaydi, loyihani Supabase panelidan qayta ishga tushirish mumkin. Free tarifda avtomatik backup yo'q — `pg_dump` orqali muntazam резерв nusxa yuklab oling. Render Free servis 15 daqiqa faollik bo'lmasa uxlaydi va keyingi kirishda taxminan bir daqiqada uyg'onadi. Render'dagi SQLite yoki lokal fayllarga ma'lumot saqlamang.

Hech bir bepul bulutli tarif ma'lumotlarni abadiy va yo'qotish xavfisiz saqlashni kafolatlamaydi. Muhim testlar uchun Supabase'dan muntazam резерв nusxa olish shart.

## Xavfsizlik va ma’lumotlar
- To‘g‘ri javoblar ommaviy savol API javobida berilmaydi. Variantli javobni tekshirish serverda bajariladi; tekshiruv javobi faqat tanlangan variantning to‘g‘ri/noto‘g‘riligini bildiradi.
- Ochiq javoblar o‘qituvchi tomonidan tekshiriladi; avtomatik baholash da’vo qilinmaydi.
- O‘qituvchi har bir test va natijaga faqat o‘z akkaunti orqali kira oladi.
- Ishlab chiqarishda HTTPS yoqing, kuchli `SECRET_KEY` ishlating, Redis rate limiter sozlang, ma’lumotlar bazasi backup siyosatini yoqing.
- Testlar, savollar, foydalanuvchilar va natijalar PostgreSQL bazasida saqlanadi; web servis qayta deploy/restart bo‘lsa ham qoladi. `db.create_all()` yangi jadvallarni yaratadi; katta production schema o‘zgarishlari uchun Alembic/Flask-Migrate migratsiyalarini joriy eting.

## Loyiha tuzilishi
```
app.py
questions.json
templates/
static/css/style.css
static/js/app.js
static/js/editor.js
static/js/game.js
requirements.txt
Procfile
render.yaml
.env.example
```

## Testlar
`python -m unittest discover -s tests` orqali smoke/integratsiya testlarini ishga tushiring.


## Session va o‘quvchi o‘yinlari

- O‘qituvchi kirishi 30 kunlik `remember` cookie va doimiy Flask sessiyasi bilan saqlanadi. Brauzer cookie-fayllarini bloklamasligi kerak.
- Render muhitida `FLASK_ENV=production` bo‘lishi kerak; HTTPS cookie xavfsiz bayrog‘i shu rejimda yoqiladi.
- Test konstruktorida sport turini tanlash yo‘q: har bir savolda basketbol, bouling yoki futbol sahnasi tasodifiy chiqadi.
- Sport sahnalari Three.js asosidagi haqiqiy 3D maydonlar, yorug‘lik, to‘p fizikasi va interaktiv zarbalar bilan ishlaydi. WebGL yoki CDN ishlamasa, SVG sahna zaxira ko‘rinishi ko‘rsatiladi. Katta ekran uchun “To‘liq ekran” tugmasi mavjud.


### 3D sport mini-o‘yinlari

Test davomida basketbol, bouling va futbol penalti mini-o‘yinlari avtomatik ravishda tasodifiy tanlanadi. O‘quvchi 3D sahnada to‘pni sichqoncha yoki barmoq bilan tortib, yuqoriga qo‘yib yuboradi; klaviatura/touch muqobili sifatida “OTISH” tugmasi ham bor. Three.js brauzerda jsDelivr CDN orqali yuklanadi; CDN yoki WebGL mavjud bo‘lmasa, avvalgi SVG sahna zaxira ko‘rinishida ishlaydi. Test yaratish formasida o‘yin tanlash maydoni yo‘q — barcha yangi testlar `random` rejimida saqlanadi.


### 3D answer-result scenes

The sports stage is a passive Three.js presentation, not a mini-game. Students only answer the quiz question. After a multiple-choice answer is checked, a correct answer automatically sends the ball into the target (basketball hoop, bowling pins, or football goal); an incorrect answer automatically animates a clear miss. No drag, aim, shoot button, score counter, or game controls are shown. The sport is selected randomly for each question.
