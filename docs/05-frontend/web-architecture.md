# Web Architecture (`apps/web`)

Status: implemented slice. Source of truth for code is `apps/web/src`.
Keputusan framework: [ADR-0002](../adr/0002-nextjs-web-frontend.md).
Keputusan lapisan UI & sistem visual: [ADR-0008](../adr/0008-heroui-web-ui-stack.md).

## Purpose

Learner-facing web client — **Next.js 16.5.3 (App Router) + React 19.3.1 + TypeScript +
Tailwind CSS 4.3.3 + HeroUI v3** dengan sistem visual **Playful Clay**. Talks to the
same `/api/v1` endpoints as native clients; there is no separate BFF.

## Scope

| Included | Not included (yet) |
| --- | --- |
| Landing, register, login, dashboard | Review/SRS, profile settings, admin |
| Catalog (languages + courses), course outline, lesson player, result panel | Refresh-token rotation on expiry (backend supports it) |
| Enrollment (including enroll directly from lesson page) and attempt submission with XP/streak display | Audio/speech exercises (graded as recorded) |
| Loading / error / empty / success states per page | OAuth/social login, password reset |
| Ilustrasi SVG lokal (maskot), animasi motion, angka animasi, confetti lulus, toast | Aplikasi mobile native (`apps/mobile` belum ada) |

## Structure

```text
apps/web/
├── package.json           # next 16.5.3, react 19.3.1, @heroui/react 3.2.9, motion, number-flow, sonner, canvas-confetti, lucide-react
├── next.config.ts         # loader Tailwind via Turbopack (@tailwindcss/turbopack), devIndicators off
├── .env.example           # NEXT_PUBLIC_API_URL=http://127.0.0.1:8080
└── src/
    ├── app/               # App Router: layout, globals.css, page, login, register,
    │                      # catalog, course/[id], lesson/[id], dashboard, not-found
    ├── components/
    │   ├── site-header.tsx / site-footer.tsx / mobile-tab-bar.tsx / brand.tsx
    │   ├── session-provider.tsx / motion-provider.tsx
    │   ├── mascot.tsx / mascot-scene.tsx / decorative-doodles.tsx / hero-visual.tsx
    │   ├── greeting-marquee.tsx / reveal.tsx
    │   ├── landing-*.tsx  # hero stats, features, steps, CTA, language & exercise showcase, FAQ
    │   ├── *-client.tsx   # halaman data-driven (catalog, course, lesson, dashboard)
    │   ├── course-card.tsx / button-link.tsx / notice.tsx / password-field.tsx
    │   ├── login-form.tsx / register-form.tsx / auth-panel.tsx
    │   └── states.tsx     # loading skeleton, error + retry, empty state
    └── lib/
        ├── api.ts         # satu-satunya modul yang memanggil fetch ke API
        ├── types.ts       # cermin DTO dari crates/api-contracts/src/lib.rs
        ├── format.ts      # format tanggal Indonesia, persen, meta bahasa
        ├── session-store.ts # localStorage + useSyncExternalStore
        └── utils.ts       # cn()
```

Routes: `/`, `/login`, `/register`, `/catalog`, `/course/[id]`, `/lesson/[id]`,
`/dashboard`, plus halaman 404 (`not-found.tsx`).

## Data flow

```mermaid
sequenceDiagram
    participant U as Browser (Next.js)
    participant A as Axum API /api/v1
    participant D as PostgreSQL 17

    U->>A: POST /auth/login
    A->>D: verify Argon2id hash + simpan session
    A-->>U: TokenPair (access + refresh)
    U->>U: simpan di localStorage (lingua.access_token/refresh_token)
    U->>A: GET /courses (Bearer access token)
    A-->>U: Page<CourseView> dengan flag enrolled
    U->>A: POST /lessons/:id/attempts (answers)
    A->>D: transaksi: attempt, answers, XP, streak, enrollment
    A-->>U: AttemptResultView (skor, XP, streak, hasil per soal)
```

1. Halaman client (`*-client.tsx`) memanggil fungsi di `lib/api.ts` di dalam
   `useEffect`; state disimpan dengan kunci request agar tidak ada `setState`
   sinkron di body effect (lolos aturan `react-hooks/set-state-in-effect`).
2. `TokenPair` disimpan oleh `lib/session-store.ts` di `localStorage` dan dibaca lewat
   `useSyncExternalStore`; perubahan di tab lain tersinkron lewat event `storage`.
3. Catalog reads are public; the same `GET /courses` returns enrollment flags when a
   bearer token is present. `/catalog` juga mengambil `GET /languages` untuk filter
   bahasa di sisi klien (tetap dari data API).
4. Lesson player grades nothing locally: it collects answers, sends them to
   `POST /lessons/:id/attempts`, and renders the server's result, including XP and
   streak. If the learner has not enrolled, the page offers an inline enroll action;
   the API remains the final validator (409 conflict is handled).
5. Dashboard calls `GET /auth/me` and `GET /me/progress`; empty enrollment lists render
   an empty state linking back to the catalog.
6. Unauthenticated lesson preview is readable; submitting requires login and routes
   to `/login`. Registration shows the server's unverified-account state (no SMTP
   sender yet).

`lib/api.ts` is the only module touching `fetch`; components never do. Correct answers
never reach the client. `ApiError` parses HTTP Problem Details; `describeError` maps
kode error umum (`unauthenticated`, `forbidden`, `email_not_verified`,
`account_locked`, `service_unavailable`, `not_found`) dan beberapa detail server ke
pesan Indonesia. Login 401 dipetakan ke pesan "Email atau password salah."

## Design system — Playful Clay

- Mengikuti [ADR-0008](../adr/0008-heroui-web-ui-stack.md). Primitif UI dari
  `@heroui/react` (`Button`, `Card`, `Chip`, `TextField`, `Input`, `Label`,
  `Description`, `ProgressBar`, `Skeleton`) di atas React Aria; gaya global di
  `@heroui/styles` lalu di-override lewat token di `src/app/globals.css`.
- Token warna di `globals.css`: kertas lavender `#F5F3FF`, tinta `#1F1B4E`, indigo
  `#4F46E5`, sun `#FFD43B`, lime `#C9F158`, coral `#FF7A59`, sky `#5CC8FF`.
- Font: `Baloo_2` (display) + `Plus_Jakarta_Sans` (body) via `next/font/google`.
- Utilitas kustom: `.clay-card`, `.clay-hover`, `.action-pop`, dot grid, marker
  highlight, blob drift, marquee; aturan `prefers-reduced-motion` menonaktifkan
  animasi dekoratif.
- Ikon `lucide-react`; `cn` dari paket `cn` (`src/lib/utils.ts`).
- Ilustrasi adalah komponen SVG inline (`Mascot`, `MascotScene`,
  `DecorativeDoodles`, `HeroVisual`) — tidak ada aset atau hotlink eksternal.
- Animasi memakai `motion/react` (`Reveal`, hero float) dibungkus
  `MotionConfig reducedMotion="user"`; angka statistik/XP/level memakai
  `@number-flow/react`; notifikasi memakai `sonner`; confetti memakai
  `canvas-confetti` yang diimpor dinamis hanya saat pelajaran lulus dan gerakan
  tidak dikurangi.
- Tema terang saja untuk slice ini.

## State & accessibility

- Setiap halaman merender loading (skeleton), error (dengan tombol coba lagi), empty,
  dan success state.
- Progress memakai `ProgressBar` HeroUI/React Aria dengan `aria-label` dan nilai 0–100.
- Form memakai `TextField` + `Label`/`Description` dengan `name` dan atribut
  autocomplete; pilihan jawaban memakai radio native di dalam
  `<fieldset>/<legend>` dengan focus ring.
- Navigasi: skip link di layout, `aria-current="page"` pada nav aktif, tombol menu
  mobile `aria-expanded`/`aria-controls`, tab bar bawah khusus <md, dan
  `prefers-reduced-motion` dihormati.
- Navbar atas menampilkan tautan yang benar-benar ada (`/`, `/catalog`,
  `/#cara-kerja`, `/dashboard`); anchor landing (`#fitur`, `#latihan`, `#bahasa`,
  `#kursus`, `#faq`) menunjuk ke section nyata.
- `dir` pada nama bahasa berasal dari `LanguageView.text_direction`.
- Layout diuji pada lebar 320px ke atas.

## Dependencies

| Paket | Versi | Alasan |
| --- | --- | --- |
| `next` | 16.5.3 | App Router, build/typecheck, `next/font` |
| `react` / `react-dom` | 19.3.1 | Runtime UI |
| `typescript` | ^5 | Strict typecheck terhadap cermin DTO |
| `tailwindcss` + `@tailwindcss/turbopack` | 4.3.3 | Styling + loader Turbopack |
| `@heroui/react` + `@heroui/styles` | 3.2.9 | Komponen UI aksesibel (React Aria) + token/style |
| `motion` | 15.1.0 | Animasi deklaratif (`motion/react`) dengan reduced-motion |
| `@number-flow/react` | 0.6.2 | Animasi angka statistik/XP/level/streak |
| `canvas-confetti` | 1.9.4 | Perayaan lulus pelajaran (dimuat dinamis) |
| `sonner` | 2.0.8 | Toast (mis. enroll kursus) |
| `lucide-react` | ^1.98.0 | Ikon |
| `cn` | ^0.5.2 | Penggabung kelas Tailwind |

Tidak ada state manager eksternal (Redux/Zustand/React Query) pada slice ini; data
diambil langsung dari `lib/api.ts`.

## Build & run

```powershell
# 1. API on 127.0.0.1:8080 (Laragon PostgreSQL 17 di 127.0.0.1:5432)
.\target\debug\lingua-api.exe

# 2. Web dev server on 127.0.0.1:8081
cd apps/web
Copy-Item .env.example .env.local   # opsional bila URL API bukan default
npm install
npm run dev
```

QA frontend:

```powershell
npm run lint
npm run typecheck
npm run build
```

`cargo check --workspace` tidak lagi mengompilasi `apps/web` (sudah bukan anggota
workspace Cargo).

## Security considerations

- Tokens in `localStorage` are XSS-readable. Acceptable for this slice; the planned
  hardening is HttpOnly cookie sessions for web (API already returns the same pair in
  the body for native clients).
- No secrets or password hashes reach the client; `UserView` is the only user shape
  returned, and lesson DTOs strip correctness flags.
- The API allows only configured CORS origins; `http://127.0.0.1:8081` must be listed in
  `CORS_ALLOWED_ORIGINS` (development default mencakup origin ini).
- `NEXT_PUBLIC_API_URL` hanya berisi URL publik API, bukan secret.
- Ilustrasi dan aset visual dibuat lokal (SVG inline) sehingga tidak ada permintaan
  pihak ketiga atau pelacakan dari aset eksternal.

## Acceptance criteria

- [x] `npm run lint`, `npm run typecheck`, dan `npm run build` lulus.
- [x] Setiap halaman merender loading, error, empty, dan success state.
- [x] Login stores the session and navigates to `/dashboard`.
- [x] Catalog lists seeded languages/courses from the API, not fixtures in the client.
- [x] Lesson submission shows server-graded score, XP, streak, and review per soal.
- [x] Beranda, navigasi, formulir, dan lesson player dapat digunakan pada lebar 320px.
- [x] Tidak ada tautan mati atau data statistik karangan; angka hanya dari API/fakta fitur.

## Referensi

- [ADR-0002 — Next.js Web Frontend](../adr/0002-nextjs-web-frontend.md)
- [ADR-0008 — HeroUI v3, Motion, dan Visual Clay](../adr/0008-heroui-web-ui-stack.md)
- [Next.js 16 Docs](https://nextjs.org/docs)
- [HeroUI v3 Docs](https://www.heroui.com/docs)
- [React Aria](https://react-spectrum.adobe.com/react-aria/)
- [Motion for React](https://motion.dev/docs/react)
- [Tailwind CSS v4](https://tailwindcss.com/docs)
