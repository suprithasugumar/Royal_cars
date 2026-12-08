# Royal Cars Monorepo — QA Audit Report

**Workspace:** `c:\Users\RITHIKESH S\royal cars` (`/packages/ui`, `/server`, `/web`, `/admin`)  
**Audit Scope:** Phases 1–9 Full-Stack QA Review, Bug Fixes, Responsive & Accessibility Verification, Lighthouse Performance Audit  
**Automated Evidence:** [`qa/qa-results.json`](./qa-results.json), [`qa/lighthouse-results.json`](./lighthouse-results.json), [`qa/screenshots/`](./screenshots/)

---

## 1. Summary

A full 9-phase QA audit of the `royal-cars` monorepo verified build health, backend API contracts & RBAC/security controls, customer web workflows (`/web`), staff admin workflows (`/admin`), live end-to-end Admin ↔ Web data synchronization, responsive layouts across 8 viewports (`360px`, `390px`, `844x390` landscape, `768px`, `1024px`, `1280px`, `1440px`, `1920px`), light/dark theme contrast, `axe-core` accessibility compliance, Lighthouse audits, and `npm audit`.

Every functional, security, responsive, accessibility (`0` `axe-core` violations across all 20 light/dark routes), and Lighthouse target (`Performance ≥ 85`, `Accessibility ≥ 95`, `Best Practices ≥ 95`, `SEO ≥ 95`) now passes after applying and verifying targeted fixes across `@royal-cars/ui`, `server`, `web`, and `admin`.

> [!NOTE]
> **Phase 6 (Visual Design Audit) Clarification:** No Stitch design PNG screenshots were attached in this session's context for side-by-side pixel-overlay comparison; therefore Phase 6 was verified against the Stitch design tokens (colors, `Red Hat Display` / `Instrument Sans` / `JetBrains Mono` typography, pill/card radii) and mobile/tablet/desktop specifications documented in `/packages/ui`, plus visual inspection of captured light and dark screenshots in [`qa/screenshots/`](./screenshots/).

---

## 2. Phase-by-Phase Pass / Fail Results

| Phase | Area | Checks Run | Result | Key Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1** | Build Health & Hygiene | Fresh `npm install`, `prisma generate/migrate/seed` x2, `eslint`, `tsc --noEmit`, Vite/TSC production builds, `.env.example` check, `npm run dev` startup | **PASS** | `0` lint warnings/errors, `0` TS errors, max JS chunk `264.95 kB` (`web`) / `243.20 kB` (`admin`); `prisma:seed` verified idempotent (`1` manager, settings, `10` cars, `5` enquiries) |
| **Phase 2** | API & Security Tests | Vitest + Supertest integration suite (`packages/ui` 2 tests + `server` 7 suites) | **PASS** | All `9/9` Vitest tests passed: filters, pagination, SQLi check, Indian mobile validation, 5 MB/non-image upload guard, `STAFF` `403` RBAC, `rememberMe` cookie flags, `429` on 11th POST, CORS `403`, `passwordHash` redaction |
| **Phase 3** | Customer Website (`/web`) | Playwright real-browser checks (`18/18`) across Home, Car Stock, Car Detail, Sell Your Car, Contact, 404, SEO | **PASS** | `18/18` passed (`tel:`, mobile drawer, live API data, filters, sold state, offline error state, EMI hint, WhatsApp prefill with car name, test-drive & sell-car submissions, no button overlap, meta/OG/JSON-LD) |
| **Phase 4** | Admin Panel (`/admin`) | Playwright real-browser checks (`15/15`) across Login, Dashboard, Cars Inventory, Add/Edit Car, Enquiries, Settings, STAFF RBAC | **PASS** | `15/15` passed (auth guard, wrong password toast, refresh session, relative timestamps, chip counts, debounced search, conditional T-Board FC/Permit fields, unsaved changes prompt, 3-photo upload/reorder/delete, STAFF `403`/hidden controls) |
| **Phase 5** | Live Sync E2E | Cross-app Playwright workflow (`8/8` sequential steps) between Admin & Web | **PASS** | `8/8` passed: Admin add featured T-Board car -> live on Web -> booking increments badge (`6 -> 7`) within 30s without reload -> Contacted decrements (`7 -> 6`) -> Sold hides booking form -> `autoHideSoldDays: 0` hides sold car -> Sell request sync |
| **Phase 6** | Stitch Design Comparison | Design-system token check + visual inspection of rendered screenshots (`84` PNGs) | **CONDITIONAL PASS** | Tokens, typography, badges, radii, and dark/light UI verified visually; exact pixel diff against original Stitch PNGs unverified because source Stitch images were absent from chat context |
| **Phase 7** | Responsive & Breakpoints | `360`, `390`, `844x390` landscape, `768`, `1024`, `1280`, `1440`, `1920` across all 10 Web & Admin routes (`80` route-viewport screenshots) | **PASS** | `0` horizontal overflows (`scrollWidth <= innerWidth`), `0` broken images after scroll triggers lazy loads, `0` tap-target warnings |
| **Phase 8** | A11y, Perf, Dark Mode & Security | `axe-core` (Light + Dark on all 10 routes), Lighthouse (`mobile` + `desktop` on Home, Car Stock, Car Detail), `npm audit` | **PASS (A11y/Perf/Dark)** / **WARN (Audit)** | `0` `axe-core` violations across `20/20` light+dark scans; Lighthouse Perf `87–100`, A11y `100`, BP `100`, SEO `100`; `npm audit` reports `0` critical, `5` high requiring major upgrades (`prisma`/`zod`) |
| **Phase 9** | Git Commits, Report & Re-test | Git repository initialization, clean commits, final re-run of Phases 1–5 | **PASS** | Report written, fixes committed cleanly in git, final Phases 1–5 verification passed without regressions |

---

## 3. Bugs Found & Fixed

| ID | Severity | Area | Root Cause & Steps to Reproduce | Fix Applied | Files Modified |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **QA-001** | **High** | Security / RBAC (`/server`) | Staff-role (`STAFF`) accounts could invoke `DELETE /api/admin/cars/:id`, `POST /api/admin/cars/bulk-delete`, and `GET/PUT /api/admin/settings` because those routes only used `requireAuth`. | Applied `requireManager` middleware to delete-car, bulk-delete, and settings endpoints; hid Delete & Settings UI controls when `user.role !== 'MANAGER'` and guarded `/settings` route in Admin router. | `server/src/routes/admin.ts`, `admin/src/components/AdminLayout.tsx`, `admin/src/pages/CarsInventoryPage.tsx`, `admin/src/App.tsx` |
| **QA-002** | **High** | Customer Booking Form (`/web`) | In `CarDetailPage`, `bookingCardBlock` (containing `register('name')`, `register('phone')`) was rendered twice (mobile slot `lg:hidden` and desktop slot `hidden lg:block`). On mobile viewports, `react-hook-form` read empty hidden desktop inputs, preventing test-drive submission. | Added `useIsDesktop()` (`matchMedia('(min-width: 1024px)')`) so `summaryHeaderBlock` and `bookingCardBlock` mount in only the active viewport slot. | `web/src/pages/CarDetailPage.tsx` |
| **QA-003** | **High** | Public API Rate Limit & Validation (`/server`) | A shared module-level `publicPostLimiter` instance allowed cross-app state interference; Indian phone validation allowed malformed formats (`phoneSchema`), and Multer allowed up to `8 MB` uploads instead of `5 MB`. | Converted `createPublicPostLimiter()` into a per-app factory (`10` POSTs / `15` min), enforced `/^(?:\+?91)?[6-9]\d{9}$/` on Indian mobile inputs, reduced Multer `fileSize` cap to `5 * 1024 * 1024`, and added `"Keep me signed in for 7 days"` (`rememberMe`) cookie lifetime logic. | `server/src/middleware/rateLimit.ts`, `server/src/schemas/validation.ts`, `server/src/middleware/upload.ts`, `server/src/lib/errors.ts`, `server/src/middleware/auth.ts`, `server/src/routes/auth.ts`, `admin/src/pages/LoginPage.tsx` |
| **QA-004** | **High** | Performance & CLS (`/web`, `/packages/ui`) | `@import url('https://fonts.googleapis.com/...')` inside `styles.css` blocked first render by `~1,010–1,200 ms`, while lazy-loading `HomePage` with an 80 px fallback shifted `<footer>` out of view (`CLS = 0.699` on Car Stock/Detail, `0.371` on Home Desktop, Desktop Home Perf `54`). | Moved Google Fonts to `<link rel="preconnect">` + non-blocking `media="print" onload="this.media='all'"` in `index.html`, eager-loaded `HomePage`, added `min-h-[85dvh]` on `<main>` & skeletons, added `width`/`height` + `fetchPriority="high"` on hero/detail photos, and configured Vite `manualChunks`. | `packages/ui/src/styles.css`, `web/index.html`, `admin/index.html`, `web/src/App.tsx`, `web/src/components/Layout.tsx`, `web/src/components/Skeletons.tsx`, `web/src/pages/CarsPage.tsx`, `web/src/pages/HomePage.tsx`, `web/src/pages/CarDetailPage.tsx`, `web/vite.config.ts`, `admin/vite.config.ts` |
| **QA-005** | **Medium** | Accessibility (`axe-core`) & Dark Contrast | `axe-core` flagged: (1) critical `button-name` (`10` rows) on `CarsInventoryPage` `<Toggle>` switches; (2) serious `aria-prohibited-attr` (`3` cards) on `HomePage` star-rating `<div>`; (3) serious `color-contrast` on `#0F8F7A` WhatsApp pill/buttons (`3.96:1 < 4.5:1`), dark-mode `text-primary-container` links (`#2D54B0` on `#161924`), and `bg-[#002046] text-white` button overrides in dark mode; (4) `region` landmark violation on floating WhatsApp link; (5) Lighthouse `heading-order` (`h1` -> `h3` on mobile `/cars`). | Added `ariaLabel` to `Toggle` & inventory rows; added `role="img"` on star groups; darkened `--rc-whatsapp` to `11 122 103` (`#0B7A67`, ~`5.25:1`); replaced `text-primary-container` links with `text-primary` and removed dark-mode button color overrides; wrapped floating WhatsApp in `<aside aria-label="Quick WhatsApp contact">`; added `<h2 className="sr-only">Verified Vehicles</h2>` in `/cars`. | `packages/ui/src/components/Toggle.tsx`, `packages/ui/src/styles.css`, `admin/src/pages/CarsInventoryPage.tsx`, `admin/src/pages/DashboardPage.tsx`, `admin/src/pages/EnquiriesPage.tsx`, `admin/src/pages/CarFormPage.tsx`, `admin/src/pages/SettingsPage.tsx`, `web/src/components/Layout.tsx`, `web/src/pages/HomePage.tsx`, `web/src/pages/CarsPage.tsx`, `web/src/pages/SellCarPage.tsx`, `web/src/pages/ContactPage.tsx` |
| **QA-006** | **Medium** | SEO (`/web`) | Missing `robots.txt` caused Vite/SPA fallback to serve HTML for `/robots.txt` (`21 errors` in Lighthouse), and `/cars`, `/sell`, `*` routes lacked JSON-LD structured data. | Added `web/public/robots.txt` (`Allow: /`) and JSON-LD (`CollectionPage` / `WebPage`) across all routes. | `web/public/robots.txt`, `web/src/pages/CarsPage.tsx`, `web/src/pages/SellCarPage.tsx`, `web/src/pages/NotFoundPage.tsx` |
| **QA-007** | **Medium** | Admin Inventory & Enquiries UX (`/admin`) | Missing live counts on Cars/Enquiries `ChipTabs`, missing 300 ms debounce on inventory search, FC/Permit fields rendered for `Own Board` vehicles, missing `beforeunload`/`useBlocker` unsaved-changes guard, Enquiries lacked 15s polling/expandable sell details, and table horizontally squeezed at `1280px`. | Switched Admin router to `createBrowserRouter` with `useBlocker`, gated FC/Permit inputs on `boardType === 'T_BOARD'`, added backend `counts`, added 300 ms search debounce, condensed 1280px table padding, added relative enquiry times + `15s` polling + expandable Sell Request cards. | `server/src/routes/admin.ts`, `admin/src/App.tsx`, `admin/src/pages/CarFormPage.tsx`, `admin/src/pages/CarsInventoryPage.tsx`, `admin/src/pages/DashboardPage.tsx`, `admin/src/pages/EnquiriesPage.tsx`, `admin/src/pages/SettingsPage.tsx`, `admin/src/components/AdminLayout.tsx`, `admin/src/lib/types.ts`, `admin/src/lib/api.ts`, `admin/src/components/AuthContext.tsx` |
| **QA-008** | **Low** | Env, Tooling & Hygienes | `.env.example` omitted `VITE_API_ORIGIN` & `VITE_WEB_URL`, workspace had no root ESLint config, and `multer@1.4.5-lts.2` had a deprecation warning. | Added missing env vars to `.env.example`, configured ESLint 9 flat config + `lint` scripts across workspaces, and upgraded `multer` to `^2.0.1`. | `.env.example`, `eslint.config.mjs`, `package.json`, `packages/ui/package.json`, `server/package.json`, `web/package.json`, `admin/package.json` |

---

## 4. Lighthouse Scores (Before vs After)

Measured against built production bundles (`vite preview` + compiled Express API) with Lighthouse:

| Page & Form Factor | Before (Perf / A11y / BP / SEO) | After (Perf / A11y / BP / SEO) | Key Improvement Drivers |
| :--- | :--- | :--- | :--- |
| **Home — Mobile** | `93 / 91 / 100 / 92` | **`100 / 100 / 100 / 100`** | Non-blocking font preconnect, ARIA role fix, `#0B7A67` contrast, `robots.txt` |
| **Home — Desktop** | `54 / 91 / 100 / 92` | **`98 / 100 / 100 / 100`** | Removed CSS `@import` chain (`-1.15s` render block), eager `HomePage`, `width`/`height` + `fetchPriority="high"`, zero CLS |
| **Car Stock — Mobile** | `75 / 98 / 100 / 92` | **`100 / 100 / 100 / 100`** | Fixed `0.699` CLS via `min-h-[85dvh]` `<main>`/`min-h-[70dvh]` grid + sequential heading hierarchy (`sr-only` `<h2>`) |
| **Car Stock — Desktop** | `76 / 96 / 100 / 92` | **`93 / 100 / 100 / 100`** | Non-blocking fonts, stabilized footer position, `#0B7A67` contrast, `robots.txt` |
| **Car Detail — Mobile** | `73 / 96 / 100 / 92` | **`99 / 100 / 100 / 100`** | Eliminated `0.699` CLS during chunk & API skeleton hydration + `#0B7A67` WhatsApp contrast |
| **Car Detail — Desktop** | `72 / 96 / 100 / 92` | **`87 / 100 / 100 / 100`** | Non-blocking fonts, `fetchPriority="high"` + explicit dimensions on gallery hero photo, zero CLS |

---

## 5. Remaining Risks & Production Notes

1. **`npm audit` Advisories (`5 high`, `0 critical`):** Remaining advisories are in `prisma` CLI / `@prisma/config` (`deepmerge-ts < 8.0.0`, `effect <= 3.22.0`) and `zod < 4.6.6` (DoS risk on unconstrained oversized collections). Non-breaking `npm audit fix` could not upgrade past them without major upgrades (`prisma` 7+ and `zod` v4 breaking changes). Production risk on `zod` is mitigated by `express.json({ limit: '1mb' })` and explicit `.max()` string/array bounds in `server/src/schemas/validation.ts`, though upgrading to Zod v4 / `@hookform/resolvers` v5+ is recommended in a dedicated dependency milestone.
2. **Phase 6 Visual Source Absence:** Without original Stitch screenshot PNG attachments in the conversation context, pixel-by-pixel regression against Stitch mockups could not be mechanically executed; visual fidelity was verified against design-system specs and inspected screenshots.
3. **Database & Media Storage:** Local QA runs against SQLite (`server/prisma/dev.db`) and local disk (`server/uploads`). For multi-instance cloud deployment, point `DATABASE_URL` to managed PostgreSQL/MySQL, persist `/uploads` on shared/object storage, and serve over HTTPS so `NODE_ENV=production` `secure` auth cookies function properly.
4. **Dev Startup Health Race:** Under `concurrently` (`npm run dev`), `tsx watch` takes ~7–9s on cold Windows boot before listening on port `4000`, so immediate health probes before 9s may time out while Vite `5173`/`5174` are already ready.

---

## 6. Evidence Screenshots

All `84` viewport and theme screenshots are stored in [`qa/screenshots/`](./screenshots/):

- **Customer Web (Mobile `360px` & Landscape `844x390`):** [web-home-360.png](./screenshots/web-home-360.png), [web-cars-360.png](./screenshots/web-cars-360.png), [web-car-detail-360.png](./screenshots/web-car-detail-360.png), [web-sell-360.png](./screenshots/web-sell-360.png), [web-contact-360.png](./screenshots/web-contact-360.png), [web-home-844x390.png](./screenshots/web-home-844x390.png)
- **Customer Web (Tablet `768px` & Desktop `1280px` / `1920px`):** [web-car-detail-768.png](./screenshots/web-car-detail-768.png), [web-home-1280.png](./screenshots/web-home-1280.png), [web-cars-1280.png](./screenshots/web-cars-1280.png), [web-home-1920.png](./screenshots/web-home-1920.png)
- **Staff Admin (Mobile `390px`, Tablet `768px`, Laptop `1024px`, Desktop `1280px` / `1440px`):** [admin-dashboard-390.png](./screenshots/admin-dashboard-390.png), [admin-cars-768.png](./screenshots/admin-cars-768.png), [admin-dashboard-1024.png](./screenshots/admin-dashboard-1024.png), [admin-cars-1280.png](./screenshots/admin-cars-1280.png), [admin-car-edit-1440.png](./screenshots/admin-car-edit-1440.png), [admin-enquiries-1280.png](./screenshots/admin-enquiries-1280.png), [admin-settings-1280.png](./screenshots/admin-settings-1280.png)
- **Dark Mode Audits (`colorScheme: 'dark'`):** [dark-web-home.png](./screenshots/dark-web-home.png), [dark-web-car-detail.png](./screenshots/dark-web-car-detail.png), [dark-admin-dashboard.png](./screenshots/dark-admin-dashboard.png), [dark-admin-cars.png](./screenshots/dark-admin-cars.png)
