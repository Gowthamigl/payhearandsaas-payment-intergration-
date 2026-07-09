# WIMT Campus — Website + PayHere Payment Portal + Admin

Oru single Node.js project. Moonu pகுதி, ellaam clean-a separate:

1. **Website** (`/`, `/about`, `/programs`, `/contact`) — WIMT campus home content
2. **Payment portal** (`/pay`) — PayHere checkout API (custom amount + fixed plans)
3. **Admin dashboard** (`/admin`) — payments paarka, search, filter, CSV export

Home content-um checkout API-um முழுசா வேற வேற — but same project la, same domain la run aagum.

---

## Run pannradhu

```bash
npm install      # mudhal time mattum
npm start        # production
# or
npm run dev      # auto-reload (development)
```

Open: **http://localhost:3000**

| Page | URL |
|------|-----|
| Website | `/` |
| Payment (custom amount) | `/pay` |
| Fixed plans | `/pay/plan-basic`, `/pay/plan-starter`, `/pay/plan-pro`, `/pay/plan-premium` |
| Admin | `/admin` |
| Health check | `/health` |

---

## Project structure (developer-standard MVC)

```
wimt-campus/
├── server.js                  # Entry point — config check + start
├── .env                       # Secrets & settings (git la POIDADHU)
├── .env.example               # Template (idha copy panni .env aakunga)
├── src/
│   ├── app.js                 # Express app setup
│   ├── config/index.js        # ⭐ Env, payment plans, merchant config
│   ├── data/content.js        # ⭐ WIMT website content (text edit inga)
│   ├── controllers/           # Request handlers
│   │   ├── site.controller.js
│   │   ├── payment.controller.js
│   │   └── admin.controller.js
│   ├── services/              # Business logic
│   │   ├── payhere.service.js  # Hash, signature verify, validation
│   │   ├── pabbly.service.js   # Webhook (retry logic)
│   │   └── storage.service.js  # JSON file storage
│   ├── middleware/
│   │   ├── auth.js             # Admin session tokens
│   │   └── rateLimiters.js     # Checkout + admin rate limits
│   └── routes/                # URL → controller mapping
├── views/                     # EJS templates
│   ├── site/                  # Website pages
│   ├── pay/                   # Checkout, success, cancel
│   └── admin/dashboard.ejs
├── public/                    # CSS, JS, SVG images
│   ├── css/  (style / pay / admin)
│   ├── js/   (main / checkout / admin)
│   └── img/  (logo, hero, campus — SVG, no broken links)
└── data/                      # payments.json + orders.json (auto-create)
```

---

## Content / settings edit pannradhu

**Website text** (programs, intro, phone, address) → `src/data/content.js`

**Payment plans** (amount / label) → `src/config/index.js` la `plans` object:
```js
"plan-pro": { amount: "250.00", currency: "LKR", label: "Pro Plan", icon: "⭐" },
```

**Merchant credentials, domain, admin password** → `.env` file

**Brand name** (payment + admin pages la kaattudhu) → `.env` la `BRAND_NAME`

---

## PayHere — full integration (ellaam preserve panniyachu)

- ✅ MD5 hash generation (checkout)
- ✅ Signature verification (`/pay/notify`) — `timingSafeEqual`
- ✅ PayHere IP whitelist (live + sandbox)
- ✅ Rate limiting (checkout 20/min, admin 30/15min)
- ✅ Pabbly webhook (3 retries)
- ✅ JSON storage (atomic write, last 500 orders)
- ✅ Admin: login, sessions (8hr), stats, search, filter, pagination, CSV export
- ✅ Status map: PAID / PENDING / CANCELLED / FAILED / CHARGEBACKED
- ✅ `/health` endpoint

### Important URLs (PayHere dashboard la set pannunga)
- Notify URL: `https://yourdomain.com/pay/notify`
- Return URL: `https://yourdomain.com/pay/success`
- Cancel URL: `https://yourdomain.com/pay/cancel`

(Idhellaam automatic-a `BASE_URL` la irundhu generate aagudhu — `.env` la `BASE_URL` correct-a podunga podhum.)

---

## Hostinger deploy

1. hPanel → **Node.js** app create pannunga.
2. **Application root**: project folder upload pannunga (node_modules venaam).
3. **Startup file**: `server.js`
4. **Environment variables**: `.env` la irukkura values-a hPanel la add pannunga
   (MERCHANT_ID, MERCHANT_SECRET, BASE_URL, PABBLY_WEBHOOK_URL, ADMIN_PASSWORD, SANDBOX, BRAND_NAME).
5. SSH/terminal la: `npm install`
6. App restart pannunga.
7. PayHere dashboard la **domain + notify URL** (மேலே உள்ளது) add pannunga.

> ⚠️ **Single instance mattum** run pannunga (PM2 cluster / multiple workers venaam).
> Sessions + payments data **memory + JSON file** la irukku — multiple workers run
> aana, oru worker la login வேற worker la theriyaadhu, JSON file overwrite aagalaam.

### Auto-restart (PM2 — recommended)
App crash aana automatic-a restart aaga:
```bash
npm install -g pm2
pm2 start server.js --name wimt
pm2 save
pm2 startup
```
(Hostinger Node app panel-um auto-restart kuduthaa adhuvum podhum — single instance vச்சிக்கonga.)

### Live-ku porappadum munnadi (checklist)
- [ ] `.env` la **`SANDBOX=false`** podunga (real money)
- [ ] **`BASE_URL`** = ungaloda real domain (https)
- [ ] **`ADMIN_PASSWORD`** strong-a (idhu illana app start aagaadhu — mandatory)
- [ ] **`MERCHANT_SECRET`** PayHere dashboard la regenerate panni update pannunga (security)
- [ ] PayHere dashboard la domain whitelist + notify URL set pannunga
- [ ] **`data/` folder backup** — keezha paarunga

### ⭐ data/ folder persist pannrathu (MUKKIYAM — JSON storage)
Payments `data/payments.json` + `data/orders.json` la save aagudhu. **Redeploy panna idha overwrite/wipe பண்ணாதீங்க**, illana payment records போயிடும்:
- Redeploy time la `data/` folder-a **veliyே copy panni vச்சிக்கonga**, apram thirumba podunga; **illa** `data/` folder-ku regular **backup** (cron/manual) வைங்க.
- Periya scale / 100% safe venum-na **MySQL** ku move pண்ணலாம் (Hostinger la MySQL free-a iruku) — `src/services/storage.service.js` **antha oru file mattum** maathina podhum.

---

## Security (idhula seyalpaduthiyathu)

✅ Aம்ம் fixes apply panniyachu:
- **Stored XSS** — admin dashboard la ellaa values-um escape pண்ணப்படுது
- **CSV formula injection** — export la `= + - @` cells safe-a prefix aagudhu
- **Admin token URL la varaadhu** — header (`x-admin-token`) + blob download mattum
- **ADMIN_PASSWORD mandatory** — weak default (admin123) எடுக்கப்பட்டது
- **Content-Security-Policy** ON — veliyே script inject thaduக்கum (PayHere redirect + Google Fonts allow பண்ணப்பட்டது)
- **Global error handler + crash guards** — oru bad request app-a crash பண்ணாது
- **PayHere notify** — signature verify (`timingSafeEqual`) thaan main gate; unlisted IP-a silent drop பண்ணாம **warn** பண்ணுது (legit notify miss aagaadhu); Pabbly **background** la (PayHere timeout aagaadhu); amount mismatch warn

Standing notes:
- `.env` git/public la போகக்கூடாது (`.gitignore` la இருக்கு).
- Admin sessions in-memory, 8hr expiry. Restart panna re-login venum — normal.
- CSP la `'unsafe-inline'` (script) இன்னும் இருக்கு — inline handlers irukkmodhu. 100% strict venum-na nonce refactor தேவை (optional).

---

## Next steps (optional)

- **Email** ippo இல்ல — success page la "email sent" சொல்லல (சரி பண்ணியாச்சு). Venum-na Nodemailer add பண்ணலாம்.
- Contact form (`/contact`) ippo console la print aagudhu. Email/DB venum-na `src/controllers/site.controller.js` la `// TODO` paarunga.
- Real photos venum-na `public/img/` la JPG/PNG podunga, EJS la `<img src>` maathunga.

Ethavadhu doubt-na kelunga 👍
