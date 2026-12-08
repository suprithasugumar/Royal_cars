# Royal Cars — Kolathur, Chennai

Monorepo for **Royal Cars** — Kolathur&apos;s T-Board Car Specialists (`No 4, Ayyappa Nagar, Senthil Nagar, Kolathur, Chennai, Tamil Nadu 600099`).

## Monorepo Structure

```text
royal-cars/
├── packages/
│   └── ui/             # Shared React component library & Tailwind preset (tailwind-preset.ts)
├── server/             # Express + TypeScript + Prisma (SQLite) REST API
├── web/                # Customer-facing website scaffold (React + Vite + Tailwind)
├── admin/              # Staff admin panel scaffold (React + Vite + Tailwind)
├── .env.example        # Environment variable template
└── package.json        # Root npm workspaces & scripts
```

> **Current Phase:** The `/server` REST API, Prisma database + seed data, and `/packages/ui` shared design system + Tailwind preset are implemented. `/web` and `/admin` contain minimal Vite + Tailwind scaffolds wired to `@royal-cars/ui` ready for UI screen development.

---

## Setup & Local Development

### 1. Environment Variables

Copy `.env.example` to `.env` at the repository root (and optionally `server/.env` if running Prisma CLI directly inside `/server`):

```bash
cp .env.example .env
cp .env.example server/.env
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Run Database Migration

```bash
npm run prisma:migrate
```

*(If prompted for a migration name on first run, pass `-- --name init`, or run `npx prisma migrate dev --name init` inside `/server`.)*

### 4. Seed the Database

Seeds:
- Manager account: `balaji@royalcars.in` / `ChangeMe123!`
- Royal Cars Kolathur showroom settings (Balaji N, `+91 99628 29559`, `No 4, Ayyappa Nagar, Senthil Nagar, Kolathur, Chennai, Tamil Nadu 600099`)
- 10 realistic T-Board vehicles (with active FC, permit & insurance dates, and 1 sold vehicle) with local SVG assets in `/server/seed-images`
- 5 sample customer enquiries (including a T-Board Sell Car request)

```bash
npm run prisma:seed
```

### 5. Run All Three Packages Together

Starts `/server` (`http://localhost:4000`), `/web` (`http://localhost:5173`), and `/admin` (`http://localhost:5174`) in one command:

```bash
npm run dev
```

*(Note on Windows PowerShell: if script execution policy blocks `npm`, use `npm.cmd`.)*

---

## Useful Scripts

- `npm run build` — Build `@royal-cars/ui`, `server`, `web`, and `admin`
- `npm run typecheck` — TypeScript typecheck across all workspaces
- `npm test` — Run UI utility tests and server API integration tests

---

## Shared UI & Design System (`/packages/ui`)

- **Tailwind Preset:** `/packages/ui/tailwind-preset.ts` (imported by both `web/tailwind.config.ts` and `admin/tailwind.config.ts`)
- **Theme Tokens & Fonts:** `/packages/ui/src/styles.css`
  - **Fonts:** `Red Hat Display` (600/700/800) for headings, numbers, and prices; `Instrument Sans` (400/500/600) for body and labels; `JetBrains Mono` for registration plates and phone numbers
  - **Light & Dark Mode:** Light theme by default (`rc-theme` in `localStorage`) with interactive Sun/Moon toggle in header & Admin Settings (`light` / `dark` / `system`)
  - **Price Formatting:** `formatINR(585000)` → `₹5,85,000` (Indian digit grouping)
- **Components:** `Button`, `Badge`, `Card`, `Input`, `Select`, `Textarea`, `Toggle`, `ChipTabs`, `StatCard`, `BottomNav`, `Toast` (`ToastProvider`, `useToast`)

---

## REST API (`/api`)

### Public Endpoints
- `GET /api/cars` — Filter by `brand`, `budgetMin`, `budgetMax`, `fuel`, `boardType`, `status`, `search`, `featured`, `page`, `limit` (automatically hides cars sold longer than `ShowroomSettings.autoHideSoldDays` days ago)
- `GET /api/cars/:id` — Full car details, ordered photos, and 2–4 similar available cars
- `GET /api/brands` — Available brands and counts
- `GET /api/settings/public` — Showroom name, phone, address, WhatsApp number, opening hours, map coordinates
- `POST /api/enquiries` — Submit test drive / callback / general enquiry (rate-limited)
- `POST /api/sell-requests` — Submit customer sell-car request (rate-limited, creates linked `Enquiry` + `SellRequest`)

### Auth Endpoints
- `POST /api/auth/login` — Email + password login; sets `httpOnly` JWT cookie
- `POST /api/auth/logout` — Clears auth cookie
- `GET /api/auth/me` — Returns current authenticated staff profile

### Admin Endpoints (JWT Protected)
- `GET /api/admin/stats` — Total, available, sold cars & new/total enquiries
- `GET /api/admin/cars`, `GET /api/admin/cars/:id`, `POST /api/admin/cars`, `PUT /api/admin/cars/:id`, `DELETE /api/admin/cars/:id`
- `PATCH /api/admin/cars/:id/status` — Toggle `AVAILABLE` / `SOLD` (auto-manages `soldAt`)
- `POST /api/admin/cars/:id/photos` — Multi-upload (`photos` field, max 30 per car, saved in `/server/uploads`)
- `DELETE /api/admin/cars/:id/photos/:photoId` — Delete photo and re-compact positions
- `PATCH /api/admin/cars/:id/photos/order` — Reorder photos (`{ photoIds: string[] }`)
- `GET /api/admin/enquiries` — Filter by `all` / `new` / `contacted`
- `PATCH /api/admin/enquiries/:id` — Update enquiry status (`NEW` / `CONTACTED`)
- `GET /api/admin/settings`, `PUT /api/admin/settings` — Read/update showroom settings

---

## Switching from SQLite to PostgreSQL

1. Update `datasource db` in `server/prisma/schema.prisma` to `provider = "postgresql"`.
2. Update `DATABASE_URL` in `.env` / `server/.env` to your PostgreSQL connection string.
3. Run `npx prisma migrate dev` inside `/server`.
