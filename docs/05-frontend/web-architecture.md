# Web Architecture (`apps/web`)

Status: implemented slice. Source of truth for code is `apps/web/src`.
Keputusan framework: [ADR-0002](../adr/0002-nextjs-web-frontend.md).
Keputusan lapisan UI & sistem visual: [ADR-0008](../adr/0008-heroui-web-ui-stack.md).
Keputusan akun, review SRS, dan tipe latihan: [ADR-0009](../adr/0009-account-review-exercises.md).
Keputusan Bahasa Arab RTL, kosakata terstruktur, dan ilustrasi: [ADR-0010](../adr/0010-illustrations-rtl-content.md).

## Purpose

Learner-facing web client — **Next.js 16.5.3 (App Router) + React 19.3.1 + TypeScript +
Tailwind CSS 4.3.3 + HeroUI v3** dengan sistem visual **Playful Clay**. Talks to the
same `/api/v1` endpoints as native clients; there is no separate BFF.

## Scope

| Included | Not included (yet) |
| --- | --- |
| Landing, register, login, verifikasi email, lupa/reset password | Review antrean manual/CRUD kosakata, admin/CMS |
| Dashboard progres + ringkasan review + tautan pengaturan | Hardening sesi cookie HttpOnly (masih `localStorage`; ADR-0002) |
| Katalog (bahasa + kursus), outline kursus, lesson player dengan pilihan ganda/teks/`order_tokens`/`match_pairs`, panel hasil | Latihan audio/speech scoring, OAuth/social login |
| Kosakata terstruktur bergambar, Bahasa Arab RTL (`dir`/`lang`), tombol Dengarkan via Web Speech API perangkat, animasi masuk yang menghormati reduced-motion | Impor/CRUD kosakata, audio server/rekaman |
| Pengaturan profil, preferensi (timezone, target, kuota review, romanisasi), ganti password | Aplikasi mobile native (`apps/mobile` belum ada) |
| Review SRS `/review`: summary, antrean harian, reveal + self-grade, suspend/resume | E2E Playwright di CI (saat ini dijalankan lokal terhadap stack API + DB) |
| Test komponen/unit Vitest (`npm test`) + E2E Playwright (`npm run test:e2e`) untuk copy, responsive 320px/390px/desktop, reduced-motion, RTL, lesson Jepang/Korea/Arab | Pembayaran/monetisasi |
| Loading / error / empty / success states per halaman |  |
| Ilustrasi SVG lokal (maskot), animasi motion, angka animasi, confetti lulus, toast |  |

## Structure

```text
apps/web/
├── package.json           # next 16.5.3, react 19.3.1, @heroui/react 3.2.9, motion, number-flow, sonner, canvas-confetti, lucide-react
├── next.config.ts         # loader Tailwind via Turbopack (@tailwindcss/turbopack), devIndicators off
├── vitest.config.mts      # Vitest + jsdom + alias @ → src
├── playwright.config.ts   # E2E terhadap API :8080 + web :8081 (executablePath via env opsional)
├── e2e/lingua.spec.ts     # E2E copy, overflow 320/390/desktop, reduced-motion, login, lesson RTL/Jepang/Korea, kosakata
├── .env.example           # NEXT_PUBLIC_API_URL=http://127.0.0.1:8080
└── src/
    ├── test/setup.ts      # setup Testing Library (jest-dom)
    ├── **/__tests__/      # format, illustration, vocabulary-cards, exercise-inputs
    ├── app/               # App Router: layout, globals.css, page, login, register,
    │                      # verify-email, forgot-password, reset-password,
    │                      # catalog, course/[id], lesson/[id], dashboard, review, settings, not-found
    ├── components/
    │   ├── site-header.tsx / site-footer.tsx / mobile-tab-bar.tsx / brand.tsx
    │   ├── session-provider.tsx / motion-provider.tsx
    │   ├── mascot.tsx / mascot-scene.tsx / decorative-doodles.tsx / hero-visual.tsx
    │   ├── greeting-marquee.tsx / reveal.tsx
    │   ├── landing-*.tsx  # hero stats, features, steps, CTA, language & exercise showcase, FAQ
    │   ├── *-client.tsx   # catalog, course, lesson, dashboard, review, settings, verify-email
    │   ├── exercise-inputs.tsx / lesson-result.tsx
    │   ├── illustration.tsx / vocabulary-cards.tsx / speak-button.tsx
    │   ├── course-card.tsx / button-link.tsx / notice.tsx / password-field.tsx
    │   ├── login-form.tsx / register-form.tsx / forgot-password-form.tsx / reset-password-form.tsx / auth-panel.tsx
    │   └── states.tsx     # loading skeleton, error + retry, empty state
    └── lib/
        ├── api.ts         # satu-satunya modul yang memanggil fetch ke API (termasuk single-flight refresh)
        ├── types.ts       # cermin DTO dari crates/api-contracts/src/lib.rs
        ├── format.ts      # format tanggal Indonesia, persen, meta bahasa
        ├── session-store.ts # localStorage + useSyncExternalStore
        └── utils.ts       # cn()
```

Routes: `/`, `/login`, `/register`, `/verify-email`, `/forgot-password`,
`/reset-password`, `/catalog`, `/course/[id]`, `/lesson/[id]`, `/dashboard`,
`/review`, `/settings`, plus halaman 404 (`not-found.tsx`).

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
    U->>A: GET /review/summary + /review/due + /me/profile
    A-->>U: jadwal dan preferensi learner
    U->>A: POST /review/:id/grade (grade, response_ms)
    A->>D: transaksi SM-2: update card, history, schedule, activity log
    A-->>U: ReviewResultView (interval dan due berikutnya)
    U->>A: GET /lessons/:id
    U->>A: POST /lessons/:id/attempts (answers)
    A->>D: transaksi: attempt, answers, XP, streak, completion, kartu review
    A-->>U: AttemptResultView (skor, XP, streak, hasil per soal)
```

1. Halaman client (`*-client.tsx`) memanggil fungsi di `lib/api.ts` di dalam
   `useEffect`; state disimpan dengan kunci request agar tidak ada `setState`
   sinkron di body effect (lolos aturan `react-hooks/set-state-in-effect`).
2. `TokenPair` disimpan oleh `lib/session-store.ts` di `localStorage` dan dibaca lewat
   `useSyncExternalStore`; perubahan di tab lain tersinkron lewat event `storage`.
3. `lib/api.ts` memicu **single-flight refresh** ketika request ber-token mendapat
   `401`: hanya satu rotasi refresh yang berjalan untuk semua request paralel,
   lalu request asli diulang **sekali** dengan access token baru. Jika refresh
   gagal, token dihapus dan UI menampilkan state signed-out.
4. Catalog reads are public; the same `GET /courses` returns enrollment flags when a
   bearer token is present. `/catalog` juga mengambil `GET /languages` untuk filter
   bahasa di sisi klien (tetap dari data API).
5. Lesson player grades nothing locally: it collects answers in the shape the
   exercise type requires (`selected_option_id`, `text`, `tokens`, or `pairs`),
   sends them to `POST /lessons/:id/attempts`, and renders the server result,
   including XP, streak, correct answer keys, and per-item breakdown. If the
   learner has not enrolled, the page offers an inline enroll action; the API
   remains the final validator (409 conflict is handled).
6. Auth pages: `/register` menampilkan copy sukses persis "Akun dibuat. Cek email
   untuk konfirmasi sebelum masuk." dan menyediakan kirim ulang tautan konfirmasi;
   `/verify-email` memanggil `POST /auth/verify-email` untuk token di query dan
   menyediakan form kirim ulang; `/login` menangani `403 email_not_verified`
   dengan tautan kirim ulang; `/forgot-password` dan `/reset-password` memakai
   alur netral dan menampilkan status token tidak valid/kedaluwarsa.
7. Dashboard calls `GET /auth/me`, `GET /me/progress`, dan
   `GET /review/summary`; menampilkan CTA review + pengaturan dan empty state
   enrollment.
8. `/review` mengambil `GET /review/summary`, `GET /review/due`,
   `GET /review/suspended`, dan `GET /me/profile` (`show_romanization`).
   Learner menekan reveal, lalu memilih grade `again|hard|good|easy`; UI mengirim
   `response_ms` terukur (dibatasi 10 menit) ke `POST /review/:id/grade`,
   menampilkan interval/`due_at` hasil server, dan memperbarui antrean. Aksi
   suspend/resume memanggil endpoint masing-masing; kartu ditangguhkan tampil
   dengan tombol lanjutkan. Kuota habis dan antrean kosong punya state sendiri.
9. `/settings` memuat `GET /me/profile`, mengirim full replace lewat
   `PUT /me/profile`, dan memakai `POST /me/password` untuk ganti password.
   Setelah ganti password sukses, sesi saat ini tetap dipakai; sesi lain dicabut
   oleh server.

`lib/api.ts` is the only module touching `fetch`; components never do. Correct answers
never reach the client before grading. `ApiError` parses HTTP Problem Details and
`Retry-After`; `describeError` maps kode error umum (`unauthenticated`, `forbidden`,
`email_not_verified`, `account_locked`, `rate_limited`, `invalid_token`,
`token_expired`, `service_unavailable`, `not_found`) dan detail validasi server ke
pesan Indonesia.

## Copy & glossary UI

Seluruh teks yang dilihat pembelajar di luar konten pelajaran memakai bahasa
Indonesia sehari-hari; istilah developer tidak boleh muncul di UI. Identifier
kode, field DTO/API, dan istilah internal tetap Inggris (`review`, `xp`,
`streak`, `due_at`, dst.) dan tidak diubah.

| Konsep internal | Copy UI pembelajar |
| --- | --- |
| `review` / SRS / SM-2 | Ulangi kosakata, latihan kosakata, jadwal otomatis |
| `xp` / `streak` | poin / hari beruntun |
| `password` / sesi | kata sandi / perangkat atau akun |
| verifikasi email | konfirmasi email / tautan konfirmasi |
| `due` / jatuh tempo | perlu diulang / siap diulang |
| `suspended` | ditunda (aksi "Tunda") |
| kuota / antrean review | batas kartu diulang per hari / daftar kartu |
| server / backend / dinilai server | diperiksa dengan teliti / dinilai adil / langsung tercatat |
| dashboard / preferensi | halaman progres (Progres saya) / pengaturan |
| RTL / LTR | tulisan kanan ke kiri / tulisan kiri ke kanan |

Konten kursus di `fixtures/seed_dev.sql` tidak termasuk cakupan penulisan ulang
ini. E2E (`e2e/lingua.spec.ts`) memeriksa regex istilah terlarang pada halaman
publik, dashboard, pengaturan, kosakata, dan hasil pelajaran.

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
- `LessonIllustration` (`illustration.tsx`) meresolusikan `illustration_key` ke
  katalog SVG lokal (sapaan, salam, angka 1–5, perkenalan, terima kasih, dsb.)
  dengan fallback kata kunci untuk blok lama tanpa kunci. `VocabularyShowcase`
  (`vocabulary-cards.tsx`) merender kartu kosakata terstruktur dari field
  `vocabulary` pada `LessonBlockView`; `SpeakButton` (`speak-button.tsx`) memakai
  Web Speech API perangkat dan tidak dirender bila browser tidak mendukung —
  tidak ada audio yang diunduh/diunggah.
- Animasi memakai `motion/react` (`Reveal`, hero float) dibungkus
  `MotionConfig reducedMotion="user"`; angka statistik/XP/level memakai
  `@number-flow/react`; notifikasi memakai `sonner`; confetti memakai
  `canvas-confetti` yang diimpor dinamis hanya saat pelajaran lulus dan gerakan
  tidak dikurangi.
- Tema terang saja untuk slice ini (preferensi `theme` disimpan server; penerapan
  tema gelap menyusul).

## State & accessibility

- Setiap halaman merender loading (skeleton), error (dengan tombol coba lagi), empty,
  dan success state; halaman ber-sesi menampilkan state signed-out yang jelas.
- Progress memakai `ProgressBar` HeroUI/React Aria dengan `aria-label` dan nilai 0–100.
- Form memakai `TextField` + `Label`/`Description` dengan `name` dan atribut
  autocomplete; pilihan jawaban memakai radio native di dalam
  `<fieldset>/<legend>` dengan focus ring. Latihan `match_pairs` memakai select
  berlabel per item; `order_tokens` memakai tombol token yang bisa dilepas/diurutkan
  dengan target sentuh ≥ 44px dan alternatif keyboard.
- Tombol reveal/grade review memakai `Button` React Aria, status hasil diumumkan
  lewat `Notice role="status"`/toast; target sentuh ≥ 44px; `show_romanization`
  memengaruhi tampilan bacaan; `prefers-reduced-motion` dihormati.
- Navigasi: skip link di layout, `aria-current="page"` pada nav aktif, tombol menu
  mobile `aria-expanded`/`aria-controls`, tab bar bawah khusus <md, dan
  `prefers-reduced-motion` dihormati.
- Navbar atas menampilkan tautan yang benar-benar ada (`/`, `/catalog`,
  `/review`, `/#cara-kerja`, `/dashboard`, `/settings`); anchor landing (`#fitur`,
  `#latihan`, `#bahasa`, `#kursus`, `#faq`) menunjuk ke section nyata.
- `dir` pada nama bahasa berasal dari `LanguageView.text_direction`; teks target di
  lesson player, opsi/token latihan, kartu kosakata, dan kartu review memakai
  `dir`/`lang` dari `text_direction`/`language_code` entri (Bahasa Arab `rtl`),
  sementara label UI Indonesia tetap LTR.
- `prefers-reduced-motion` dihormati pada animasi masuk kartu kosakata, transisi
  soal, dan reveal jawaban review (memakai `useReducedMotion`).
- Layout dirancang untuk lebar 320px ke atas. E2E Playwright 2027-01-02 memeriksa
  tidak ada overflow horizontal pada 320px/390px/desktop di halaman publik, auth,
  dashboard, pengaturan, kosakata, lesson Arab RTL, Jepang, dan Korea; animasi
  dekoratif mati saat `prefers-reduced-motion: reduce`.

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
| `sonner` | 2.0.8 | Toast (mis. enroll kursus, simpan pengaturan, grade review) |
| `lucide-react` | ^1.98.0 | Ikon |
| `cn` | ^0.5.2 | Penggabung kelas Tailwind |

Dev dependencies pengujian: `vitest` 5.1.2, `jsdom` 31.3.0, `@vitejs/plugin-react`,
`@testing-library/react` 16.3.3, `@testing-library/jest-dom` 8.0.0,
`@playwright/test` 1.66.1, dan `@types/node` ^22 (tidak masuk bundle runtime).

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

Di development tanpa `SMTP_HOST`, verifikasi/reset email ditulis sebagai file
`.eml` ke `var/email-outbox` (lihat `docs/10-devops/development-setup.md`).

QA frontend:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

E2E browser (Playwright) membutuhkan API `127.0.0.1:8080` dengan DB dev yang
sudah di-seed `fixtures/seed_dev.sql` dan web produksi di `127.0.0.1:8081`:

```powershell
# terminal 1: API (lihat docs/10-devops/development-setup.md)
# terminal 2: web
npm run build; npm run start
# terminal 3: E2E
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE = "$env:USERPROFILE\AppData\Local\ms-playwright\chromium-1255\chrome-win64\chrome.exe" # opsional
npm run test:e2e
```

E2E memakai akun demo seed (`demo@lingua.local`) dan menulis attempt/lesson/review
ke DB dev. Bila browser Playwright belum terunduh, jalankan
`npx playwright install chromium`.

`cargo check --workspace` tidak lagi mengompilasi `apps/web` (sudah bukan anggota
workspace Cargo).

## Security considerations

- Tokens in `localStorage` are XSS-readable. Acceptable for this slice; the planned
  hardening is HttpOnly cookie sessions for web. Access token expiry is handled by
  single-flight refresh-once-and-retry; refresh failure clears the local session.
- No secrets or password hashes reach the client; lesson DTOs strip correctness
  flags, and `correct_*` fields in results appear only after grading.
- Password reset/change never happens client-side; the API hashes with Argon2id
  and revokes sessions server-side.
- The API allows only configured CORS origins; `http://127.0.0.1:8081` must be listed in
  `CORS_ALLOWED_ORIGINS` (development default mencakup origin ini).
- `NEXT_PUBLIC_API_URL` hanya berisi URL publik API, bukan secret.
- Ilustrasi dan aset visual dibuat lokal (SVG inline) sehingga tidak ada permintaan
  pihak ketiga atau pelacakan dari aset eksternal.
- The app does not implement grading or scheduling rules; it only renders server
  decisions and sends raw answers/grades.

## Acceptance criteria

- [x] `npm run lint`, `npm run typecheck`, `npm test`, dan `npm run build` lulus.
- [x] Copy UI pembelajar memakai bahasa Indonesia sehari-hari tanpa istilah
  developer (diverifikasi regex E2E).
- [x] Setiap halaman merender loading, error, empty, dan success state (termasuk
  state signed-out untuk halaman ber-sesi).
- [x] Login stores the session and navigates to `/dashboard`; logout clears it.
- [x] Register menampilkan copy verifikasi yang disepakati dan `/verify-email`
  memverifikasi token serta menyediakan kirim ulang.
- [x] `/forgot-password` dan `/reset-password` menangani sukses, token tidak
  valid/kedaluwarsa, dan validasi password.
- [x] Catalog lists seeded languages/courses from the API, not fixtures in the client.
- [x] Lesson player merender `multiple_choice`, `type_answer`, `order_tokens`, dan
  `match_pairs`; submission menampilkan skor, XP, streak, kunci yang baru dibuka,
  dan rincian per soal.
- [x] `/review` menampilkan summary, antrean, self-grade dengan `response_ms`,
  hasil interval server, batas harian, serta suspend/resume.
- [x] `/settings` memuat/menyimpan profil + preferensi dan mengganti password.
- [x] Lesson player merender blok catatan bergambar dan blok `vocabulary_list`
  sebagai kartu kosakata terstruktur (istilah, bacaan, romanisasi, arti, contoh,
  ilustrasi SVG lokal, tombol Dengarkan); kartu review memakai ilustrasi dan arah
  teks yang sama.
- [x] Bahasa Arab tampil dengan arah RTL pada katalog, lesson player, latihan,
  dan review; metadata bahasa berasal dari API, bukan hardcode konten.
- [x] Tombol Dengarkan hanya muncul bila `speechSynthesis` tersedia di perangkat;
  kegagalan pemutaran dilaporkan lewat toast, bukan tombol mati.
- [x] `lib/api.ts` melakukan refresh single-flight dan mengulang request sekali
  setelah 401.
- [x] Tidak ada tautan mati atau data statistik karangan; angka hanya dari API/fakta fitur.
- [x] QA browser otomatis (Playwright) untuk route utama pada 320px/390px/desktop,
  reduced-motion, RTL Arab, lesson Jepang/Korea, dan kosakata lulus 2027-01-02.
- [x] Test komponen/unit Vitest (`npm test`, 4 file / 32 test) dan E2E Playwright
  (`npm run test:e2e`, 7 test serial) tersedia dan lulus lokal.

## Referensi

- [ADR-0002 — Next.js Web Frontend](../adr/0002-nextjs-web-frontend.md)
- [ADR-0008 — HeroUI v3, Motion, dan Visual Clay](../adr/0008-heroui-web-ui-stack.md)
- [ADR-0009 — Akun Lengkap, Review SM-2, dan Tipe Latihan Baru](../adr/0009-account-review-exercises.md)
- [ADR-0010 — Bahasa Arab RTL, Kosakata Terstruktur, dan Ilustrasi Pembelajaran](../adr/0010-illustrations-rtl-content.md)
- [Next.js 16 Docs](https://nextjs.org/docs)
- [HeroUI v3 Docs](https://www.heroui.com/docs)
- [React Aria](https://react-spectrum.adobe.com/react-aria/)
- [Motion for React](https://motion.dev/docs/react)
- [Tailwind CSS v4](https://tailwindcss.com/docs)
