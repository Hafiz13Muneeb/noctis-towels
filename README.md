# ✦ NOCTIS — Luxury Towel E-Commerce

A production-ready, high-end e-commerce app for a luxury towel brand with a **dark-purple futuristic aesthetic**: floating geometric product frames, glassmorphic hover reveals, GSAP ScrollTrigger depth parallax, and a one-tap **WhatsApp order flow**.

**Live demo:** https://noctis-towels.onrender.com

| Layer | Stack |
|---|---|
| Frontend | HTML5 · Tailwind CSS · Vanilla ES6 modules · GSAP 3 + ScrollTrigger |
| Backend | Node.js · Express.js (ESM) |
| Database | **PostgreSQL on Neon** via **Prisma ORM** |
| Media | Cloudinary (background-removed towel PNGs) |
| Auth | JWT (bcrypt-hashed admin password in env) |
| Deploy target | Render (free web service) |

---

## Project structure

```
noctis-towels/
├── server/                       # Express backend (modular: routes → controllers → services)
│   ├── index.js                  # App entry: helmet, CORS, rate limits, static hosting, graceful shutdown
│   ├── config/
│   │   ├── env.js                # Fail-fast environment config (secrets never in code)
│   │   ├── db.js                 # PrismaClient singleton
│   │   └── cloudinary.js         # Cloudinary SDK config from env
│   ├── routes/index.js           # API route registry (public, auth, admin CRUD, uploads)
│   ├── controllers/              # auth · product · upload · config
│   ├── services/                 # auth · product · upload   (all DB/Cloudinary access lives here)
│   ├── middleware/               # auth (JWT) · validate · errorHandler (consistent JSON errors)
│   └── utils/                    # httpError classes · validate/sanitize · escapeHtml
├── prisma/
│   ├── schema.prisma             # Product model (PostgreSQL / Neon)
│   └── seed.js                   # 6 sample towels (npm run db:seed)
├── public/                       # Static storefront + admin panel
│   ├── index.html                # Storefront (hero, dynamic collection, craft, footer)
│   ├── admin.html                # Store owner console (login + CRUD dashboard)
│   ├── css/styles.css            # Aesthetic layer: shapes, glass, parallax targets, reduced-motion
│   └── js/
│       ├── api.js                # Fetch wrapper + token storage
│       ├── storefront.js         # Dynamic shape-based product display + boot
│       ├── animations.js         # GSAP/ScrollTrigger scene (tracked + destroyable)
│       ├── orderModal.js         # WhatsApp order flow (validation → wa.me deep link)
│       ├── admin.js              # Admin CRUD controller (login, table, upload, delete)
│       └── toast.js              # Shared toast notifications
├── .env.example                  # Every required variable, documented
└── package.json                  # Scripts: dev · start · build · db:migrate · db:deploy · db:seed
```

---

## 1. Prerequisites

- **Node.js ≥ 20** (`node -v`)
- A **Neon** account → create a project → copy the **pooled connection string**
- A **Cloudinary** account → Dashboard → Product environment credentials
- WhatsApp business number in international format (digits only)

## 2. Setup (5 minutes)

```bash
# 1 — install dependencies
cd noctis-towels
npm install

# 2 — configure environment
cp .env.example .env        # Windows: copy .env.example .env
#   Fill in: DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD_HASH, JWT_SECRET,
#            WHATSAPP_NUMBER, CLOUDINARY_*
```

Generate your secrets:

```bash
# bcrypt hash of your admin password (paste into ADMIN_PASSWORD_HASH)
node --input-type=module -e "import bcrypt from 'bcryptjs'; console.log(await bcrypt.hash('YOUR_PASSWORD', 12))"

# long random JWT secret (paste into JWT_SECRET)
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

```bash
# 3 — create the schema in Neon + generate the Prisma client
npm run db:migrate          # dev: creates migration "init" and applies it

# 4 — (optional) seed 6 sample towels
npm run db:seed

# 5 — run
npm run dev                 # http://localhost:3000  (storefront: /  ·  admin: /admin)
```

For production pushes, use `npm run db:deploy` (applies committed migrations) instead of `db:migrate`.

## 3. Feature map

**Admin panel — full CRUD** (`/admin`, JWT-protected)
- `POST /api/auth/login` (rate-limited) → token; `GET /api/auth/me` validates stored sessions
- `POST /api/products` · `GET /api/products-all` · `PUT /api/products/:id` · `DELETE /api/products/:id` — all `requireAuth`
- `POST /api/uploads` — multipart image (PNG/JPEG/WebP, ≤5 MB) → Cloudinary `noctis/products/` folder, optimized delivery; product delete also best-effort-removes the Cloudinary asset
- Dashboard: stats (count / live / avg price), product table, add/edit modal with live image preview, confirm-guarded delete

**Dynamic shape-based display** — each towel renders inside a distinct geometric frame (`hex`, `arch`, `diamond`, `blob`, `shard`, `squircle` via CSS `clip-path`/radii) on an asymmetric grid, each floating on independent GSAP yoyo tweens for a 3D-depth impression.

**Hover reveal** — the frame scales + elevates (`translateY + scale`, transform-only), a violet halo brightens, and a glassmorphic overlay slides up with exact name, price, and material. On touch devices the overlay stays visible.

**Scroll-driven animation** — background orbs/grid/noise layers move at different depths (`scrub`), the collection ghost word drifts, stat counters count up, and product cards rise into view with a high-elevation effect. **All** triggers/tweens are tracked in `animations.js` and killed by `destroyScene()` before any re-render — call it on route changes if you add client-side routing.

**WhatsApp order flow** — click a towel → confirmation modal (image in a matching shape, name, price) → validated fields (name ≥2, phone 7–15 digits, address ≥10) → builds a formatted order message → opens `https://wa.me/<WHATSAPP_NUMBER>?text=<encoded>`. The number is stored server-side in env and served via `GET /api/config` — never hardcoded in the client.

**Security & quality** — helmet (with CSP tuned for the CDN assets), CORS allow-list, global + login rate limits, per-endpoint input validation/sanitization (control-char strip, length/protocol bounds, `https` URL enforcement), consistent `{ ok, error, details }` envelope, centralized error handler, XSS-safe rendering (`textContent` everywhere), graceful shutdown.

**Accessibility / motion** — keyboard-focusable product frames (`focus-visible` triggers the same reveal), Esc + focus-trap in modals, `aria` labels, and full `prefers-reduced-motion` fallbacks (ambient tweens skipped, transitions instant).

## 4. Environment variables

See [`.env.example`](.env.example) — every variable is documented inline:

`NODE_ENV` · `PORT` · `CORS_ORIGINS` · `DATABASE_URL` (Neon pooled URL with `?sslmode=require`) · `ADMIN_EMAIL` · `ADMIN_PASSWORD_HASH` · `JWT_SECRET` · `JWT_EXPIRES_IN` · `WHATSAPP_NUMBER` · `CLOUDINARY_CLOUD_NAME` · `CLOUDINARY_API_KEY` · `CLOUDINARY_API_SECRET`

## 5. Deployment (Render — free tier)

**Live:** https://noctis-towels.onrender.com

1. Push the repository to GitHub. `render.yaml` describes the web service.
2. In the [Render Dashboard](https://dashboard.render.com), either:
   - **New → Blueprint** and pick this repo (Render reads `render.yaml`), or
   - **New → Web Service** and set:
     - Build command: `npm ci --include=dev && npm run build`
     - Start command: `npm start`
     - Health check path: `/api/health`
     - Plan: **Free** · Region: **Ohio** (close to Neon).
3. Add every variable from `.env.example` in the service's **Environment** tab.
   - `CORS_ORIGINS` = `https://noctis-towels.onrender.com`
   - `GOOGLE_CALLBACK_URL` = `https://noctis-towels.onrender.com/api/auth/google/callback`
4. In **Google Cloud Console → APIs & Services → Credentials**, add the production
   redirect URI above to the OAuth 2.0 Web client and publish the OAuth consent screen.
5. Free web services spin down after 15 minutes of inactivity; the next request takes
   about a minute to wake up (750 free instance hours/month).

### Post-deploy checklist

- [ ] `GET /api/health` returns `{ ok: true }`
- [ ] Storefront loads products; hover reveal works
- [ ] `/admin` login works; create/edit/delete + image upload work
- [ ] Order modal opens `wa.me` with a correctly formatted message
- [ ] `.env` not committed; JWT rotated from the default; strong admin password

## 6. Maintenance notes

- **Schema changes**: edit `prisma/schema.prisma` → `npm run db:migrate` (dev) / `db:deploy` (prod). Never edit migrations by hand after they shipped.
- **Studios/rebuilds**: `npm run db:studio` opens Prisma Studio against Neon.
- **Replacing sample images**: admin panel uploads replace Unsplash placeholders; seed only runs on an empty table.
- **Adding pages/routes**: re-render loops must call `destroyScene()` from `animations.js` before re-initializing ScrollTriggers.
