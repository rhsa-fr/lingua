# Lingua Web

Frontend learner Lingua — Next.js (App Router) + React + TypeScript + Tailwind CSS + HeroUI v3, dengan sistem visual *Playful Clay* (motion, NumberFlow, confetti, sonner) sesuai ADR-0008.

## Prasyarat

- Node.js 20+ dan npm
- API Rust (Axum) berjalan di `http://127.0.0.1:8080`

## Menjalankan

Salin `.env.example` menjadi `.env.local` bila URL API bukan default:

```powershell
Copy-Item .env.example .env.local
```

```powershell
npm install
npm run dev
```

Buka `http://127.0.0.1:8081`.

## Script

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Dev server di `127.0.0.1:8081` |
| `npm run build` | Build produksi |
| `npm run start` | Jalankan hasil build di `127.0.0.1:8081` |
| `npm run lint` | ESLint |
| `npm run typecheck` | Pemeriksaan tipe TypeScript |
| `npm test` | Unit & component tests (Vitest + jsdom + Testing Library) |
| `npm run test:e2e` | E2E browser (Playwright) ke stack yang sedang berjalan |

## Testing

- **Komponen/unit (`npm test`)**: berjalan tanpa browser dan tanpa API; mencakup helper format, katalog ilustrasi, kartu kosakata + tombol Dengarkan, serta input latihan (`order_tokens`, `match_pairs`).
- **E2E (`npm run test:e2e`)**: membutuhkan API di `http://127.0.0.1:8080` dengan seed dev (`fixtures/seed_dev.sql`) dan web di `http://127.0.0.1:8081`. Bila browser bawaan Playwright belum terunduh, jalankan `npx playwright install chromium` atau set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` ke Chromium yang sudah ada. E2E memeriksa copy bahasa sehari-hari, overflow 320px/390px/desktop, `prefers-reduced-motion`, alur login, lesson Arab RTL (`match_pairs`/`order_tokens`), lesson Jepang/Korea, dan halaman kosakata.

Copy UI untuk pembelajar memakai bahasa Indonesia sehari-hari (mis. "Ulangi kosakata", "poin", "hari beruntun", "kata sandi", "jadwal otomatis"); istilah teknis seperti `review`, `XP`, `streak`, `SM-2` hanya boleh muncul di kode, API, dan dokumentasi internal.

## Struktur

- `src/app` — route App Router (`/`, `/catalog`, `/course/[id]`, `/lesson/[id]`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/dashboard`, `/review`, `/settings`)
- `src/components` — komponen UI bersama dan fitur (primitif dari `@heroui/react`, ilustrasi SVG lokal, landing/dashboard, review, pengaturan, form auth, input latihan) dengan token di `src/app/globals.css`
- `src/lib` — klien API (`api.ts`, termasuk single-flight refresh-once-and-retry), tipe DTO (`types.ts`), sesi (`session-store.ts`), format (`format.ts`)

Kontrak API mengikuti `/api/v1` di `crates/api-contracts`. Sesi disimpan di
`localStorage` (`lingua.access_token`, `lingua.refresh_token`) untuk slice
frontend ini; lihat `docs/05-frontend/web-architecture.md` untuk batasannya.
Email verifikasi/reset di development ditulis API ke `var/email-outbox` (lihat
`docs/10-devops/development-setup.md`).
