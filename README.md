# MedLearn Telegram WebApp

MedLearn — tibbiyot talabalari uchun klinik fikrlash, terminlar, o‘yinlar, reyting, Pro tarif va interaktiv 3D anatomiya imkoniyatlarini birlashtirgan Telegram Mini App.

Ilova Vite/React frontend, Express API, SQLite ma’lumotlar bazasi va Telegraf Telegram botidan tashkil topgan. Telegram ichida ishga tushganda foydalanuvchi `initData` imzosi orqali autentifikatsiya qilinadi. Telegramdan tashqari lokal sinov uchun rivojlantirish rejimi mavjud.

## Asosiy imkoniyatlar

- Klinik keyslar: savollarga javob berish, to‘g‘ri javob izohi, natija va ball hisoblash.
- Pro keyslar: Telegram Stars orqali olinadigan tarif bilan ochilishi.
- Bilim o‘yinlari:
  - “Atamalar” o‘yini.
  - “Tezkor o‘yin”.
  - Glossariy asosida “Arqon tortish” dueli.
- Do‘st bilan duel: havola orqali lobby, countdown, real vaqt holati va aloqani nazorat qilish.
- 3D model: Three.js orqali parametrik yurak, o‘pka, bosh miya, oshqozon va boshqa modellar.
- Reyting: umumiy ball, o‘yin ballari va duel g‘alabalari bo‘yicha.
- 40 ta yutuq: boshlang‘ich qadamlar, barqarorlik, aniqlik, tibbiy bilimlar va ustalik.
- Profil: ism, kurs, telefon, OTM va fakultet/yo‘nalish.
- OTM tanlash: 30 ta tibbiyot OTMsi bo‘yicha A–Z tartibli, qidiruvli modal.
- Yorug‘ va qorong‘i mavzu, haptic va bildirishnoma sozlamalari.
- Xavfsiz Telegram autentifikatsiyasi, API limitlash va server tomonidagi ball hisoblash.

## Texnologiyalar

| Qism | Texnologiya |
|---|---|
| Frontend | React 19, Vite 8 |
| UI | CSS, Lucide React |
| 3D | Three.js, OrbitControls |
| Backend | Express 5, Node.js |
| Ma’lumotlar | SQLite, better-sqlite3 |
| Telegram | Telegraf, Telegram WebApp API |
| Autentifikatsiya | Telegram `initData` HMAC-SHA256 |
| To‘lov | Telegram Stars (`XTR`) |

Minimal Node.js versiyasi: **Node.js 20+**.

## Tizim arxitekturasi

```text
Telegram
  |
  | initData, WebApp, Bot API
  v
Express server (3000)
  |- /api/*           REST API
  |- Telegram bot     /start, /app, /top, /stats
  |- Duel engine      bot va do‘st bilan o‘yin
  |- Billing          Telegram Stars invoice
  |- Static dist/     Production frontend
  |
  v
SQLite (data/medlearn.db)
```

Frontend Telegramdan `initData` ni oladi. API har bir so‘rovning `Authorization: tma <initData>` sarlavhasini tekshiradi. Foydalanuvchi identifikatori clientdan olinmaydi; u Telegram imzosidan serverda aniqlanadi.

Productionda Express bitta portda statik React buildini ham, `/api` endpointlarini ham, Telegram botini ham xizmat qiladi.

## Loyihaning tuzilmasi

```text
.
├── src/
│   ├── App.jsx                 Ilova shell, tablar, global modal/viewlar
│   ├── AppContext.jsx          Global app state, boot, sheet, tab, tabib
│   ├── api.js                  Frontend API wrapper
│   ├── tg.js                   Telegram WebApp/Haptic/BackButton
│   ├── App.css                 Asosiy UI
│   ├── extra.css               Sheet, duel, modal va mobil optimizatsiya
│   ├── dark.css                Avtomatik tungi mavzu qoidalari
│   ├── data/otmlar.js          OTM va tibbiy yo‘nalishlar katalogi
│   ├── components/
│   │   ├── Sheets.jsx          Profil va boshqa sheet/modal oynalar
│   │   ├── Model3D.jsx         Three.js 3D viewer
│   │   └── ui.jsx              Umumiy UI komponentlari
│   └── pages/
│       ├── Home.jsx
│       ├── Cases.jsx
│       ├── Games.jsx
│       ├── Duel.jsx
│       ├── Models.jsx
│       ├── Profile.jsx
│       └── Settings.jsx
├── server/
│   ├── index.js                Express/Telegram bot/server ishga tushishi
│   ├── auth.js                 Telegram initData va streak
│   ├── routes.js               Asosiy REST endpointlar
│   ├── db.js                   SQLite sxema va seed
│   ├── billing.js              Pro tarif va muddatlar
│   ├── bot.js                  Bot buyruqlari va eslatmalar
│   ├── duels.js                Duel engine
│   └── seed/
│       ├── cases.js            Klinik keyslar
│       ├── content.js          Terminlar va tezkor savollar
│       └── models.js           Parametrik 3D modellar
├── scripts/
│   ├── smoke.mjs               API smoke testlari
│   └── gen-dark.mjs            Tungi CSS generator
├── dist/                       Vite production build
├── data/medlearn.db            SQLite baza (jarayonda yaratiladi)
└── vite.config.js              Dev proxy va build konfiguratsiyasi
```

## Tez ishga tushirish

### 1. Loyihani o‘rnating

```bash
npm install
```

### 2. Muhit faylini yarating

```bash
copy .env.example .env
```

Lokal Telegramsiz sinov uchun `.env` ichida:

```env
DEV_AUTH=1
PORT=3000
DATA_DIR=data
```

Production yoki Telegram real sinovi uchun `.env` ichida:

```env
BOT_TOKEN=telegram_bot_token
WEBAPP_URL=https://domain.example
BOT_USERNAME=medlearn_bot
DEV_AUTH=0
```

Bot tokenini `.env` faylidan tashqariga chiqarmang.

### 3. Lokal ishga tushirish

Ikkita terminalda:

```bash
npm run dev:server
npm run dev
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- Vite `/api` so‘rovlarini Express serveriga proksi qiladi.

Telegram orqali test:

```text
http://localhost:5173/?devuser=1
```

`DEV_AUTH=1` rejimida foydalanuvchi `X-Dev-User` yoki `?devuser=` orqali almashtiriladi.

### 4. Production build

```bash
npm run build
npm start
```

Server `dist/` papkasini statik fayl sifatida, `/api/*` marshrutlarini Express orqali xizmat qiladi.

## Muhit o‘zgaruvchilari

| O‘zgaruvchi | Tavsif | Standart |
|---|---|---|
| `BOT_TOKEN` | BotFather Telegram bot tokeni | majburiy productionda |
| `WEBAPP_URL` | WebApp HTTPS domeni | bo‘lishi shart |
| `BOT_USERNAME` | Bot username, `@` siz | botdan avtomatik aniqlanadi |
| `APP_SHORT_NAME` | BotFather `/newapp` short name | ixtiyoriy |
| `PORT` | Express porti | `3000` |
| `DEV_AUTH` | Telegramsiz test autentifikatsiyasi | `0` |
| `DATA_DIR` | SQLite ma’lumotlar papkasi | `data` |
| `SUPPORT_USERNAME` | Yordam uchun Telegram username | ixtiyoriy |
| `ADMIN_ID` | Fikr-mulohazalar Telegram IDsi | ixtiyoriy |
| `DUEL_SECS` | Duel davomiyligi | `60` |
| `DUEL_LOBBY_SECS` | Do‘stni kutish vaqti | `60` |
| `DUEL_AWAY_MS` | Aloqasi uzilgan o‘yinchi chegarasi | `25000` |
| `DUEL_DAILY_CAP` | Kunlik duel bilan olish balli chegarasi | `300` |
| `PRICE_M1` | 1 oylik Telegram Stars narxi | `150` |
| `PRICE_M3` | 3 oylik Telegram Stars narxi | `400` |
| `PRICE_M12` | 12 oylik Telegram Stars narxi | `1200` |

## Telegram bilan sozlash

1. @BotFather’da `/newbot` orqali bot yarating.
2. `/newapp` yoki bot sozlamalaridan Mini App qo‘shing.
3. `.env` faylida `BOT_TOKEN`, `WEBAPP_URL`, `BOT_USERNAME` va `DEV_AUTH=0` ni kiriting.
4. HTTPS domen/server tayyorlang.
5. `npm run build && npm start` ni ishga tushiring.
6. Botga `/start` yuboring va “Boshlash” tugmasi bilan ilovani oching.

Lokal HTTPS uchun Cloudflare Tunnel yoki ngrokdan foydalanish mumkin. `WEBAPP_URL` Telegram uchun HTTPS bo‘lishi shart.

## API

Barcha `/api` marshrutlari, `/api/health` dan tashqari, autentifikatsiyani talab qiladi.

### Autentifikatsiya va profil

| Metod | Endpoint | Vazifa |
|---|---|---|
| `GET` | `/api/health` | Server holati |
| `GET` | `/api/bootstrap` | Foydalanuvchi, tariflar va app sozlamalari |
| `PATCH` | `/api/me` | Profilni yangilash |
| `PATCH` | `/api/me/settings` | Bildirishnoma, haptic, mavzu, kunlik maqsad |
| `DELETE` | `/api/me` | Hisobni va bog‘liq ma’lumotlarni o‘chirish |

### Keyslar

| Metod | Endpoint | Vazifa |
|---|---|---|
| `GET` | `/api/cases` | Keyslar, holat, tavsiya va bookmarklar |
| `POST` | `/api/cases/:id/start` | Keysni boshlash yoki qayta boshlash |
| `POST` | `/api/cases/:id/answer` | Savolga javob berish |

Keyslar soni: **12 ta**. 12 ta ichida Pro keyslar ham bor.

### O‘yinlar va glossariy

| Metod | Endpoint | Vazifa |
|---|---|---|
| `GET` | `/api/terms` | Qidiruv bilan glossariy terminlari |
| `GET` | `/api/games/overview` | O‘yin sarhisobi |
| `POST` | `/api/games/start` | O‘yinni boshlash |
| `POST` | `/api/games/:sid/answer` | Savolga javob berish |
| `POST` | `/api/games/:sid/finish` | O‘yinni yakunlash |
| `POST` | `/api/duels` | Bot yoki do‘st duelini yaratish |
| `POST` | `/api/duels/:id/join` | Havola orqali duelga qo‘shilish |
| `GET` | `/api/duels/:id` | Duel holatini olish |
| `POST` | `/api/duels/:id/answer` | Duel javobini yuborish |
| `POST` | `/api/duels/:id/leave` | Duelni tark etish |

### Natija, reyting va saqlanganlar

| Metod | Endpoint | Vazifa |
|---|---|---|
| `GET` | `/api/results` | Umumiy natijalar |
| `GET` | `/api/achievements` | Yutuqlar |
| `GET` | `/api/leaderboard` | Reyting |
| `POST` | `/api/bookmarks` | Bookmark qo‘shish/olib tashlash |
| `GET` | `/api/bookmarks` | Saqlangan keys/term/modellar |

### 3D va tarif

| Metod | Endpoint | Vazifa |
|---|---|---|
| `GET` | `/api/models` | Model va kategoriyalar ro‘yxati |
| `GET` | `/api/models/:slug` | Model tuzilmalari |
| `POST` | `/api/billing/invoice` | Telegram Stars invoice havolasi |
| `POST` | `/api/dev/grant-pro` | Faqat `DEV_AUTH=1` da test Pro |
| `POST` | `/api/feedback` | Fikr-mulohaza |

## Ma’lumotlar bazasi

SQLite baza va barcha asosiy jadvallar `server/db.js` da yaratiladi. Baza joylashuvi:

```text
data/medlearn.db
```

`DATA_DIR` muhit o‘zgaruvchisi bilan boshqa papkaga o‘tkazish mumkin.

Asosiy jadvallar:

| Jadval | Maqsad |
|---|---|
| `users` | Profil, ball, streak, sozlama, Pro muddat |
| `cases` | Klinik keys kontenti |
| `case_progress` | Har bir foydalanuvchining keysi holati |
| `terms` | Tibbiy glossariy |
| `quick_questions` | Tezkor o‘yin savollari |
| `models` | 3D modellar va qismlar |
| `bookmarks` | Saqlangan kontent |
| `game_sessions` | O‘yin sessiyalari va natijasi |
| `duels` | Bot/do‘st duellari |
| `payments` | Bir marta to‘lovlarni himoya qilish |
| `feedback` | Foydalanuvchi fikrlari |
| `rope` | Arqon tortish legacy holati |

SQLite `WAL`, foreign keylar va server seed transactionlaridan foydalanadi.

## Ball va streak mantig‘i

### Klinik keys

- Birinchi muvaffaqiyatda `reward × correct / total` natijasida ball beriladi.
- Qayta o‘ynashda ball berilmaydi.
- Eng yaxshi foiz `best_pct` da saqlanadi.
- Savol variantlari serverda deterministik tarzda aralashtiriladi.
- Klientga to‘g‘ri javob yoki izoh oldindan yuborilmaydi.

### O‘yin

- To‘g‘ri javob: `per` ball.
- 5 soniyadan tez javob: qo‘shimcha 5 ball.
- 10 ta savolga to‘liq to‘g‘ri javob: qo‘shimcha 20 ball.

### Duel

- Har to‘g‘ri javob: 3 ball.
- G‘alaba: 20 ball.
- Durang: 8 ball.
- Kunlik duel reward chegarasi: `DUEL_DAILY_CAP`.
- Arqon 5 ochko farqdan keyin uziladi.
- Aloqasi uzilgan o‘yinchi server tomondan mag‘lub hisoblanadi.

### Streak

Toshkent vaqti bo‘yicha foydalanuvchi har kuni kamida bir API sessionini yaratganida streak yangilanadi. Ketma-ket bo‘lmagan kun keyingi yozuvda streakni 1 dan boshlaydi.

## Duel oqimi

1. Frontend `/api/duels` orqali duel yaratadi.
2. `bot` rejimida server bot aniqligini hisoblaydigan savollar planini yaratadi.
3. `friend` rejimida waiting holatidagi duel uchun havola qaytariladi.
4. Do‘st havola bilan join qiladi va duel 3 soniyalik countdowndan keyin boshlanadi.
5. Har polling javobi `seen` vaqtini serverga yangilaydi.
6. Vaqt tugashi, 5 ochkolik farq yoki o‘yinchining chiqishi duelni yakunlaydi.
7. Ballar serverda hisoblanadi va kunlik limit bilan cheklanadi.

## 3D modellar

3D viewerda:

- parametrik shapes: sphere, cylinder, tube;
- drag rotate;
- pinch zoom;
- “boshlang‘ich holat” reset;
- organni tanlash;
- tanlangan qismni yashirish;
- bookmark saqlash.

Kontent 12 ta kategoriyalar emas, 6 ta asosiy kategoriya bo‘yicha saqlangan:

- Osteologiya
- Miyalogiya
- Yurak-qon tomirlar sistemasi
- Nafas olish sistemasi
- Ayirish sistemasi
- Ovqat hazm qilish sistemasi
- Endokrin sistemasi
- Reproduktiv sistema
- Nerv sistemasi

Hozirgi seedda **9 ta 3D model** bor.

## Kontent qo‘shish

### Yangi klinik keysi

`server/seed/cases.js` ichiga yangi obyekt qo‘shiladi:

```js
{
  slug: 'misol',
  title: 'Misol',
  organ: 'Nafas tizimi',
  icon: 'lungs',
  color: 'blue',
  duration: '5–7 daqiqa',
  level: 'O‘rtacha',
  reward: 150,
  pro: 0,
  intro: 'Klinik holat tavsifi',
  steps: [
    {
      q: 'Savol',
      a: 'To‘g‘ri javob',
      w: ['Notog‘ri 1', 'Notog‘ri 2', 'Notog‘ri 3'],
      e: 'Izoh'
    }
  ]
}
```

Server qayta ishga tushganda seed bazani yangilaydi. Progres va foydalanuvchilar saqlanadi.

### Yangi termin

`server/seed/content.js` fayliga termin va izoh qo‘shiladi.

### Yangi 3D model

`server/seed/models.js` ichida `S()`, `C()` va `T()` helperlari yordamida parts yaratish mumkin:

- `S`: sphere/ellipsoid
- `C`: cylinder
- `T`: tube/egri yo‘l

## UI va responsivlik

- Desktopda maksimal ilova kengligi 720 px.
- Mobil ekranda umumiy app kengligi ekranga moslashadi.
- Katta ekranda profil menyusi 2 ustunda ko‘rinadi.
- 360 px va undan kichik ekranda profil menyusi 1 ustunda ko‘rinadi.
- Key kategoriyalari mobil ekranda gorizontal scroll lentasi bo‘ladi.
- Pastki navigatsiya barcha sahifalarda fixed va safe-area inset bilan ishlaydi.
- OTM va fakultet tanlash alohida qidiruvli modal oynalarda ishlaydi.
- OTM ro‘yxati o‘zbekcha locale bilan A–Z tartiblanadi.
- Dark theme CSS generatoridan foydalanadi.

Dark theme CSS ni qayta ishlab chiqish:

```bash
node scripts/gen-dark.mjs
npm run build
```

## Tekshirish

Lint:

```bash
npm run lint
```

Frontend build:

```bash
npm run build
```

API smoke test:

```bash
node scripts/smoke.mjs
```

Smoke test uchun alohida server terminali kerak bo‘ladi:

```bash
# Terminal 1
DEV_AUTH=1 PORT=3011 npm start

# Terminal 2
BASE=http://localhost:3011 node scripts/smoke.mjs
```

## Admin panel (`/admin`)

To‘liq boshqaruv paneli ilova bilan **bitta serverda** ishlaydi (`server/admin.js`, `src/admin/`).

| Bo‘lim | Imkoniyatlar |
|---|---|
| Boshqaruv paneli | foydalanuvchilar, faollik, daromad, 30 kunlik grafiklar, top keyslar va reyting |
| Foydalanuvchilar | qidiruv (ID/username/ism), filtr, saralash, ball berish/olish, Pro kun qo‘shish/bekor qilish, bloklash, profilni tahrirlash, shaxsiy xabar, progress tozalash, o‘chirish, CSV eksport (oqim bilan) |
| Kontent | keyslar muharriri (savollar, javoblar, izohlar), glossariy (+ommaviy import), tezkor savollar, 3D modellar |
| O‘yinlar va to‘lovlar | duellar, mashq sessiyalari, to‘lovlar va tarif narxlari |
| Fikr-mulohazalar | ko‘rish, Telegram orqali javob, holat, o‘chirish |
| Tizim | ommaviy xabar (auditoriya bo‘yicha), narxlar, duel parametrlari, e’lon banneri, texnik ishlar rejimi, audit jurnali, baza zaxirasi, ballarni nollash |

**Kirish:** `.env` da `ADMIN_PASSWORD` (brauzerda) va/yoki `ADMIN_IDS` (botga `/admin` yozing). Sessiya: HttpOnly + SameSite=Strict cookie, 12 soat; 8 ta xato urinishdan keyin 10 daqiqa blok; o‘zgartiruvchi so‘rovlar `X-Admin` sarlavhasini talab qiladi (CSRF); har bir amal audit jurnaliga yoziladi.

**Dev rejim:** `npm run dev` da panel `http://localhost:5173/admin.html`. `DEV_AUTH=1` va parol sozlanmagan bo‘lsa, parol `admin` (faqat lokal!).

**Seed himoyasi:** admin tahrir qilgan keys/atama/savol/model server qayta ishga tushganda seed bilan **ustiga yozilmaydi**. Standart kontentni “o‘chirish” — yashirish (qayta yoqish mumkin); o‘zingiz qo‘shganlari butunlay o‘chadi. 3D model kategoriyalari yagona manbada: `server/seed/model-categories.js`.

**Tekshirish:** `ADMIN_PASSWORD=testpass-123 DEV_AUTH=0 BOT_TOKEN=123456:TEST PORT=3011 node server/index.js`, so‘ng `node scripts/smoke-admin.mjs`.

## Paginatsiya va tezlik

Katta ma’lumotda ham javob vaqti barqaror bo‘lishi uchun **barcha ro‘yxatlar serverda sahifalanadi** (`page`, `per`; `per` 100 dan oshmaydi):

- **Admin panel:** foydalanuvchilar, keyslar, atamalar, savollar, modellar, duellar, sessiyalar, to‘lovlar, fikrlar, audit jurnali, xabarlar tarixi, foydalanuvchi progressi. Sahifa hajmi 25/50/100, birinchi/oxirgi sahifaga o‘tish, “1–25 / 100 000” ko‘rsatkichi.
- **Ilova:** keyslar (20 tadan, tizim va holat filtri serverda, hisoblagichlar bilan) va glossariy (30 tadan) — “Yana ko‘rsatish” tugmasi bilan.
- **CSV eksport** qatorma-qator oqim bilan yoziladi (xotira to‘lmaydi).
- **Indekslar** (`server/db.js`): foydalanuvchilar, progress, sessiyalar, duellar, to‘lovlar, fikrlar, atamalar, username (NOCASE) va boshqalar. Og‘ir hisob-kitoblar (`/stats`, auditoriya hajmlari, sessiyalar soni) 30 soniya keshlanadi; ID/username bo‘yicha qidiruv indeks orqali.

Sinov (100 000 foydalanuvchi, 400 000 progress, 200 000 sessiya, 100 000 duel, 50 000 atama, 130 MB baza): ro‘yxat sahifalari 4–60 ms, chuqur sahifa (3000-sahifa) ~150 ms, ID/username qidiruvi ~5 ms, `/stats` ~620 ms birinchi marta va ~20 ms keshdan, server xotirasi ~210 MB.

## 3D'da toping (yangi o'yin)

O'yinlar sahifasidagi "3D'da toping" kartasi. Savol: *"Yurak modelida «Chap qorincha»ni toping"* — 3D modelda to'g'ri qismni bosasiz.

- 8 raund, har birida 25 soniya va 2 ta urinish. 1-urinishda 12 ball (6 soniyadan tez bo'lsa +5), 2-urinishda 6 ball; xatosiz o'yinga +20 bonus. Raund tugagach to'g'ri qismning tavsifi ko'rsatiladi.
- **Anti-cheat:** server modelni qism **nomlarisiz** yuboradi (`GET /games/:sid/model/:slug`), to'g'ri qism indeksi javobga kirmaydi, vaqt va urinishlar serverda tekshiriladi (`POST /games/:sid/tap`).
- Savollar `models` jadvalidagi qismlardan avtomatik tuziladi (nomi noyob, bosish uchun yetarli katta, 24 tadan kam qismli modellar). Admin panelda model qo'shsangiz, o'yin boyiydi.
- Bu o'yin "3D model ko'rildi" yutuqlarini sun'iy oshirmaydi (alohida endpoint).
- Tekshirish: `node scripts/smoke-find3d.mjs`.

## Haftalik vazifa

O'yinlar sahifasida: haftasiga **N ta duel g'alabasi** (standart 5) → mukofot ball (standart 300). Hafta dushanbadan boshlanadi (Toshkent vaqti), chiqib ketish hisobiga olingan g'alabalar sanalmaydi, mukofot haftasiga bir marta beriladi (parallel so'rovlardan himoyalangan). Maqsad va mukofotni admin paneldan o'zgartirish mumkin (Tizim → Sozlamalar). Tekshirish: `node scripts/smoke-weekly.mjs`.

## Dizayn

Yagona "shisha" (glassmorphism) uslubi, yorug' va tungi rejim: `src/theme.css` (oxirida yuklanadi, eski uslublar ustidan yoziladi). Bannerlardagi rasmlar tashqi fayl emas, SVG komponentlar (`src/components/art.jsx`) — tez yuklanadi, istalgan o'lchamda aniq. Rang va soyalar sahifa boshidagi CSS o'zgaruvchilarida (`--g-bg`, `--g-bd`, `--accent`, ...). Haqiqiy rasm (masalan, stetoskop fotosi) qo'ymoqchi bo'lsangiz, `art.jsx` dagi komponentni `<img>` bilan almashtiring.

## Xavfsizlik

- Telegram bot tokenini source kodi yoki commitga qo‘ymang.
- Productionda `DEV_AUTH=0` bo‘lishi shart.
- `/api/me` fieldlari length va telefon formatiga qarab tozalanadi.
- Telegram `auth_date` 24 soatdan eskirsa rad etiladi.
- API da har bir autentifikatsiya qilingan foydalanuvchi uchun daqiqasiga 400 ta so‘rov chegarasi bor.
- Request JSON hajmi 50 KB bilan cheklangan.
- Ball va duel natijalari serverda hisoblanadi.
- Case/game sessiyalari noto‘g‘ri savol tartibi va replayga qarshi tekshiruvga ega.
- Payment charge ID takroriy Pro berilishidan himoya qiladi.
- Bot tokeni tarqalgan bo‘lsa BotFather’da `/revoke` orqali almashtiring.

## Zaxira va deployment

SQLite bazasi muntazam zaxiralansin:

```bash
copy data\medlearn.db data\medlearn-backup.db
```

Yoki deploymentda:

```bash
tar -czf medlearn-backup.tar.gz data/medlearn.db data/medlearn.db-wal data/medlearn.db-shm
```

Production tavsiyalari:

- HTTPS reverse proxy: Nginx/Caddy.
- Cheklangan doimiy API porti.
- Zaxira jadvali va log monitoring.
- Bitta server/SQLite foydalanuvchi soni ortganida PostgreSQLga ko‘chirishni ko‘rib chiqish.
- `dist/`, `.env`, `data/` papkalarini deploy pipeline ichida to‘g‘ri boshqarish.

## Muhim tibbiy eslatma

Ilova o‘quv va klinik fikrlash mashqi uchun mo‘ljallangan. Tashxis, dori dozalari yoki bemor boshqaruvi bo‘yicha haqiqiy klinik qaror sifatida ishlatilmasligi kerak. Nashr qilishdan oldin tibbiyot mutaxassisi kontentni tekshirishi tavsiya etiladi.
