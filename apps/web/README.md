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

## Struktur

- `src/app` — route App Router (`/`, `/catalog`, `/course/[id]`, `/lesson/[id]`, `/login`, `/register`, `/dashboard`)
- `src/components` — komponen UI bersama dan fitur (primitif dari `@heroui/react`, ilustrasi SVG lokal, komponen landing/dashboard) dengan token di `src/app/globals.css`
- `src/lib` — klien API (`api.ts`), tipe DTO (`types.ts`), format (`format.ts`)

Kontrak API mengikuti `/api/v1` di `crates/api-contracts`. Sesi disimpan di
`localStorage` (`lingua.access_token`, `lingua.refresh_token`) untuk slice
frontend ini; lihat `docs/05-frontend/web-architecture.md` untuk batasannya.
