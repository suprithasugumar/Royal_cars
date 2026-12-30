# Royal Cars — Kolathur, Chennai

Production full-stack dealership platform for **Royal Cars** — Kolathur's T-Board Car Specialists (`No 4, Ayyappa Nagar, Senthil Nagar, Kolathur, Chennai, Tamil Nadu 600099`).

---

## Architecture & Target Hosting (Free Tier)

| Layer | Workspace | Technology | Production Host |
|---|---|---|---|
| Customer Website | `/web` | React 19, Vite, Tailwind CSS, TanStack Query, Framer Motion, Three.js | Cloudflare Pages |
| Staff Admin Dashboard | `/admin` | React 19, Vite, Tailwind CSS, TanStack Query, React Hook Form + Zod | Cloudflare Pages |
| Shared UI & Tokens | `/packages/ui` | Shared React components, Tailwind preset, business details config | Built with workspace apps |
| REST API Backend | `/server` | Node.js, Express, TypeScript, Prisma ORM, Sharp, Multer, Helmet, JWT | Render (Free Web Service) |
| Primary Database | `/server/prisma` | PostgreSQL | Neon (Free Tier) |
| Media & 3D Asset Storage | `/server/src/lib/storage.ts` | Supabase Storage (`car-photos` bucket) | Supabase (Free Tier) |
| Source Control | `/` | Monorepo (npm workspaces) | GitHub (`main`) |

```text
royal-cars/
├── packages/ui/      # Shared components, Tailwind preset, BUSINESS_INFO & styles
├── server/           # Express REST API, Prisma PostgreSQL schema & migrations, Supabase storage
├── web/              # Public customer website (Home, Car Stock, 3D/360° Car Modal, Sell, Contact)
├── admin/            # Protected staff dashboard (KPIs, Inventory CRUD, 360°/GLB uploader, Enquiries, Settings)
├── render.yaml       # Render Free Web Service blueprint for /server
├── .env.example      # Documented environment variables template (no secrets)
└── package.json      # Root npm workspaces & build scripts
```

---

## Key Features

- **Customer Website (`/web`):**
  - Responsive mobile, tablet, and desktop layouts with Light theme default and persisted Light/Dark toggle (`rc-theme`).
  - Dynamic stock filtering (brand, budget, fuel types including `Petrol`, `Diesel`, `CNG`, `Diesel + CNG`, `Petrol + CNG`, `Electric`, search, sort) backed by PostgreSQL.
  - Interactive Car Pop-up (`/cars/:id` deep-linked) featuring a 3-tier viewer: **360° Spin Viewer**, lazy-loaded **Three.js GLB 3D Viewer**, and **Photo Orbit Gallery**.
  - Test drive booking, Sell Your T-Board Car valuation requests, Kolathur callback requests, dynamic SEO (`<title>`, Open Graph, `AutoDealer` & `Vehicle` JSON-LD), and WhatsApp/Call links.
- **Staff Admin Panel (`/admin`):**
  - `httpOnly` JWT cookie authentication (`SameSite=None; Secure` cross-origin in production) + CSRF Origin/`X-Requested-With` protection + RBAC (`MANAGER` vs `STAFF`).
  - Dashboard KPIs + 7-day enquiry bar chart, inventory CRUD, bulk Sold/Delete actions, multi-photo WebP upload/reorder (`400w`, `800w`, `1200w`), 360° frame/video uploader (`ffmpeg-static` + `800w`/`1600w` WebP), optional `.glb` 3D upload, enquiry inbox polling, and showroom settings.

---

## Environment Variables

Copy `.env.example` to `.env` (at the repo root) and `server/.env` for local development. **Never commit `.env` files or real credentials.**

| Variable | Required In Prod | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (`postgresql://...?sslmode=require`) |
| `JWT_SECRET` | Yes | Random signing secret (**minimum 32 chars**; server fails to start if weak/missing in production) |
| `JWT_EXPIRES_IN` | Optional | Access token TTL (default `7d`) |
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `PORT` | Auto on Render | API HTTP port (default `4000`, Render uses `10000`) |
| `WEB_ORIGIN` | Yes | Deployed customer site origin (e.g. `https://royalcars-web.pages.dev`) |
| `ADMIN_ORIGIN` | Yes | Deployed admin site origin (e.g. `https://royalcars-admin.pages.dev`) |
| `CORS_ORIGINS` | Optional | Additional comma-separated allowed origins |
| `SUPABASE_URL` | Yes | Supabase project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_STORAGE_BUCKET` | Yes | Supabase Storage bucket name (recommended `car-photos`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-side Supabase key (API only; **never expose in `/web` or `/admin`**) |
| `SEED_ADMIN_EMAIL` | Initial setup | Email for one-time `prisma:init-admin` (or local `prisma:seed`) |
| `SEED_ADMIN_PASSWORD` | Initial setup | Password for one-time `prisma:init-admin` (min 10 chars + letter & number in prod; rotate in `/account` after login) |
| `UPLOAD_DIR` | Local fallback | Local upload folder used only when `SUPABASE_*` vars are omitted in dev/test |
| `VITE_API_URL` | Yes (frontends) | Public API URL ending in `/api` (e.g. `https://royal-cars-api.onrender.com/api`) |
| `VITE_WEB_URL` | Yes (`/admin`) | Public customer site URL for "View Website" link |

---

## Local Development Setup

### Prerequisites
- Node.js 22+ and npm 10+
- A PostgreSQL database (local PostgreSQL or a Neon development branch)

### Steps
```bash
# 1. Install workspace dependencies
npm install

# 2. Configure environment variables (fill in PostgreSQL & seed credentials)
cp .env.example .env
cp server/.env.example server/.env

# 3. Generate Prisma client & apply migrations
npm run prisma:generate
npm run prisma:migrate

# 4. Seed initial showroom settings, T-Board cars & staff manager account
# Requires SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env
npm run prisma:seed

# 5. Start API (:4000), Customer Web (:5173), and Admin (:5174)
npm run dev
```

*(On Windows PowerShell, use `npm.cmd` if script execution policy restricts `npm`.)*

---

## Production Scripts

- `npm run build` — Build `@royal-cars/ui`, `server`, `web`, and `admin`
- `npm run build:server` — Build `@royal-cars/ui` and `server`
- `npm run build:web` — Build `@royal-cars/ui` and `web`
- `npm run build:admin` — Build `@royal-cars/ui` and `admin`
- `npm run typecheck` — Run `tsc --noEmit` across all 4 workspaces
- `npm run lint` — ESLint across all 4 workspaces
- `npm test` — Run UI tests and server API/security tests

---

## Cloud Deployment Guide (100% Free Tier)

### 1. Neon PostgreSQL Database
1. Create a free project in **Neon** and copy the **direct** (non-pooler) `DATABASE_URL` (`?sslmode=require`) so `prisma migrate deploy` can acquire PostgreSQL migration locks cleanly.
2. Apply migrations and run the **non-destructive one-time Manager setup** (`prisma:init-admin`) from a trusted environment (locally or in Render's Shell tab after deploy) with `DATABASE_URL`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` set:
   ```bash
   npm exec --workspace=server -- prisma migrate deploy
   npm run prisma:init-admin
   ```
   > **Warning:** Never run `npm run prisma:seed` against production! `prisma:seed` is for local demo setup only and clears existing cars, photos, enquiries, sell requests, and staff. `npm run prisma:init-admin` safely creates the initial `MANAGER` only if none exists and never modifies or deletes existing data.

### 2. Supabase Storage Bucket
1. Create a free project in **Supabase** -> **Storage** -> create bucket `car-photos` with **Public bucket** enabled (allows read-only HTTPS delivery of car photos & `.glb` files).
2. Add least-privilege storage policies on `storage.objects`:
   - `SELECT` (Public read) allowed only where `bucket_id = 'car-photos'`.
   - Never grant `INSERT`, `UPDATE`, or `DELETE` to the `anon` public role; uploads and deletes happen strictly on the Express API using `SUPABASE_SERVICE_ROLE_KEY`.

### 3. Express API on Render
1. Push this repository to GitHub (`main` branch).
2. In **Render**, create a **Blueprint** from `render.yaml` (or create a Web Service):
   - **Build Command:** `npm ci --include=dev && npm run prisma:generate && npm run build:server`
   - **Start Command:** `npm exec --workspace=server -- prisma migrate deploy && npm run start:server`
   - **Health Check Path:** `/api/health`
3. Set secrets in Render Environment (`DATABASE_URL`, `JWT_SECRET`, `WEB_ORIGIN`, `ADMIN_ORIGIN`, `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_SERVICE_ROLE_KEY`).
4. Note your Render URL, e.g. `https://royal-cars-api.onrender.com`.

### 4. Customer Website (`/web`) on Cloudflare Pages
- Connect GitHub repo -> **Production branch:** `main`
- **Root directory:** `/`
- **Build command:** `npm ci --include=dev && npm run build:web`
- **Build output directory:** `web/dist`
- **Environment variable:** `VITE_API_URL=https://royal-cars-api.onrender.com/api`
- `web/public/_redirects` is included (`/* /index.html 200`) for clean SPA deep links like `/cars/:id`.

### 5. Staff Admin Panel (`/admin`) on Cloudflare Pages
- Connect the same GitHub repo as a second Cloudflare Pages project -> **Production branch:** `main`
- **Root directory:** `/`
- **Build command:** `npm ci --include=dev && npm run build:admin`
- **Build output directory:** `admin/dist`
- **Environment variables:**
  - `VITE_API_URL=https://royal-cars-api.onrender.com/api`
  - `VITE_WEB_URL=https://royalcars-web.pages.dev`
- `admin/public/_redirects` is included (`/* /index.html 200`).
- After both Cloudflare Pages URLs exist, update `WEB_ORIGIN` and `ADMIN_ORIGIN` on Render with their exact `https://...` origins so CORS and cross-origin CSRF checks allow them.

---

## Admin Account Setup & Security Notes

- In production, create the first `MANAGER` account **once** using `npm run prisma:init-admin` (reads `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, uses `bcryptjs` cost `12`, initializes `tokenVersion: 0`, and skips without modifying anything if a `MANAGER` already exists). This is intentionally a manual one-time command and is never executed automatically on server boot.
- Once signed in, both `MANAGER` and `STAFF` users can change their own email and password safely in the admin panel at `/account`.
- Auth tokens use `httpOnly` JWT cookies (`SameSite=None; Secure` in production, `SameSite=Lax` locally) with `tokenVersion` checks to invalidate older sessions after email or password changes.
- Cookie-authenticated admin mutations (`POST`, `PUT`, `PATCH`, `DELETE`) enforce Origin/Referer verification + `X-Requested-With` custom-header CSRF protection.
- Image uploads strictly validate JPEG, PNG, and WebP MIME headers + image metadata via `sharp` (max 5 MB per image), strip metadata, and store WebP variants in Supabase Storage.

---

## REST API Reference (`/api`)

### Public Endpoints
- `GET /api/health` — Lightweight service health probe (`200 { ok: true, service: "royal-cars-api" }`)
- `GET /api/cars` — Filter by `brand`, `budgetMin`, `budgetMax`, `fuel`, `boardType`, `status`, `search`, `featured`, `sort`, `page`, `limit`
- `GET /api/cars/:id` — Full car specs, ordered `photos`, `spinFrames`, `modelGlbUrl`, and 2–4 similar available cars
- `GET /api/brands` — Active brands and inventory counts
- `GET /api/settings/public` — Public dealership profile, contact details, hours, and Google Maps link
- `POST /api/enquiries` — Submit test drive / callback enquiry (rate-limited: 10 req / 15 min per IP)
- `POST /api/sell-requests` — Submit T-Board vehicle valuation request (rate-limited: 10 req / 15 min per IP)

### Auth Endpoints
- `POST /api/auth/login` — Staff email + password login (rate-limited: 15 req / 15 min); sets `httpOnly` cookie
- `POST /api/auth/logout` — Clears auth cookie (CSRF-protected)
- `GET /api/auth/me` — Returns current authenticated staff profile
- `PATCH /api/auth/email` — Authenticated, CSRF-protected & rate-limited email change with current-password check and `tokenVersion` session rotation
- `PATCH /api/auth/password` — Authenticated, CSRF-protected & rate-limited password change with bcrypt hashing and `tokenVersion` invalidation

### Admin Endpoints (Authenticated Staff + CSRF-Protected)
- `GET /api/admin/stats` — Inventory totals, new enquiry counts, 7-day enquiry trend
- `GET/POST/PUT/DELETE /api/admin/cars` — Car inventory CRUD (`DELETE` requires `MANAGER`)
- `PATCH /api/admin/cars/:id/status`, `PATCH /api/admin/cars/bulk-status`, `POST /api/admin/cars/bulk-delete`
- `POST/DELETE /api/admin/cars/:id/photos`, `PATCH /api/admin/cars/:id/photos/order`
- `POST/DELETE /api/admin/cars/:id/spin-frames`, `PATCH /api/admin/cars/:id/spin-frames/order`
- `POST /api/admin/cars/:id/spin-video` — Extracts 36 WebP turntable frames from walkaround MP4/MOV/WebM
- `POST/DELETE /api/admin/cars/:id/model` — Uploads/removes validated binary `.glb` 3D model (up to 50 MB)
- `GET/PATCH /api/admin/enquiries` — List/filter enquiries & toggle `NEW` / `CONTACTED`
- `GET/PUT /api/admin/settings` — Read/update showroom settings (`MANAGER` only)

---

## Free-Tier Limitations & Business Considerations

1. **Render Free Web Service Cold Starts:** Spins down after 15 minutes of inactivity; the first visitor/admin request after idle takes ~30–50 seconds to wake. Ephemeral local disk resets on every restart (handled by using Supabase Storage for all uploaded media).
2. **Neon Free Tier Limits:** Free compute hours per month (~191.9 hrs/mo) and ~0.5 GB storage; `/api/health` avoids querying PostgreSQL so Render health probes do not keep the database awake unnecessarily.
3. **Supabase Free Tier Limits:** 1 GB total file storage, 50 MB max single file upload (keep `.glb` 3D models compact), and monthly bandwidth/egress caps; paused after 7 days of zero API activity.
4. **Cloudflare Pages Free Tier:** Unlimited bandwidth for static sites with 500 builds/month; only `/web` and `/admin` assets count toward builds.
