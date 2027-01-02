# CI/CD — Lingua

| Field | Nilai |
| --- | --- |
| Dokumen | `docs/10-devops/ci-cd.md` |
| Versi | 1.0 |
| Tanggal | 2027-01-02 (Asia/Jakarta) |
| Status | Workflow CI ditulis di `.github/workflows/ci.yml`; **belum dijalankan di GitHub** sampai branch di-push |
| Ruang lingkup | Continuous Integration untuk backend Rust + PostgreSQL dan web learner Next.js |

## 1. Tujuan

Memastikan setiap push/PR menjalankan pemeriksaan yang sama dengan QA lokal
(`AGENTS.md` §10) di environment bersih, sehingga regresi format, lifetime,
SQL/test integrasi, tipe TypeScript, lint, atau build web tertangkap sebelum
merge. Workflow ini **tidak** melakukan deploy atau menerbitkan artefak.

## 2. Ruang Lingkup

| Termasuk | Tidak termasuk (belum ada) |
| --- | --- |
| `cargo fmt`, `cargo check`, `cargo clippy -D warnings`, `cargo test` dengan PostgreSQL 17 service | Deploy staging/production, container registry, migrasi database produksi |
| `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` di `apps/web` | E2E browser Playwright (dijalankan lokal terhadap API + PostgreSQL; belum di CI), audit lisensi (`cargo-deny`/`npm audit`) |
| Cache Cargo dan npm | Build Android/iOS (aplikasi belum ada; iOS tetap deferred ke runner macOS) |

## 3. Diagram Alur

```mermaid
flowchart LR
    T[push / pull_request] --> R[Job rust<br/>ubuntu-latest]
    T --> W[Job web<br/>ubuntu-latest]
    R --> PG[(PostgreSQL 17 service<br/>lingua_test)]
    R --> R1[fmt --check]
    R1 --> R2[check --workspace]
    R2 --> R3[clippy -D warnings]
    R3 --> R4[test --workspace<br/>TEST_DATABASE_URL]
    W --> W1[npm ci]
    W1 --> W2[lint]
    W2 --> W3[typecheck]
    W3 --> W4[npm test]
    W4 --> W5[next build]
```

Job `rust` dan `web` berjalan paralel dan tidak saling bergantung.

## 4. Detail Job

### 4.1 `rust` (ubuntu-latest)

- `RUSTUP_TOOLCHAIN=stable-x86_64-unknown-linux-gnu` di-set di level job untuk
  meng-override `rust-toolchain.toml` yang mem-pin
  `stable-x86_64-pc-windows-gnu` bagi host referensi. Toolchain Windows GNU
  tidak dapat dijalankan di Linux; kode produksi tetap portabel karena constraint
  GNU/`rust-lld` hanya berlaku untuk host Windows (`.cargo/config.toml` dibatasi
  target `x86_64-pc-windows-gnu`).
- Komponen `rustfmt` dan `clippy` dipasang eksplisit (profil minimal).
- Service container `postgres:17-alpine` dengan database `lingua_test` dan
  healthcheck `pg_isready`; tidak memakai Docker daemon host.
- `TEST_DATABASE_URL` menunjuk service tersebut. Test integrasi (`auth_db.rs`,
  `learning_db.rs`, `account_review_db.rs`) menjalankan migrasi `sqlx::migrate!`,
  `TRUNCATE ... CASCADE`, dan seed `fixtures/seed_dev.sql` sendiri. Tidak ada
  `sqlx::query!` compile-time yang membutuhkan database saat `cargo check`;
  database baru dipakai saat runtime test.
- Langkah berurutan: `cargo fmt --all -- --check`, `cargo check --workspace`,
  `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`. Semua kegagalan menggagalkan job.
- Cache memakai `Swatinem/rust-cache@v2` (key mengikuti `Cargo.lock` dan
  toolchain).

### 4.2 `web` (ubuntu-latest, working-directory `apps/web`)

- Node.js 22 + cache npm berbasis `apps/web/package-lock.json`; `npm ci` dipakai
  agar lockfile dipatuhi.
- Langkah: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
  (`NEXT_TELEMETRY_DISABLED=1`). `npm test` menjalankan Vitest + jsdom + React
  Testing Library (unit/komponen, tanpa browser dan tanpa API; per 2027-01-02:
  4 file, 32 test). Build Next.js 16.5.3 memakai Turbopack dan
  `next/font/google`, sehingga runner membutuhkan akses jaringan keluar.
- E2E Playwright (`npm run test:e2e`) sengaja belum masuk CI karena membutuhkan
  API + PostgreSQL + seed dev yang berjalan; jalankan lokal sebelum merge
  (lihat `docs/10-devops/development-setup.md` §5).
- `NEXT_PUBLIC_API_URL` tidak di-set saat CI; default
  `http://127.0.0.1:8080` hanya di-inline ke bundle dan tidak ada request API
  saat build (semua halaman dinamis/statis dibuat tanpa memanggil API).

## 5. Ekuivalen Lokal

```powershell
# Rust (host referensi)
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$env:PATH = "$env:USERPROFILE\.cargo\bin;D:\mingw64\bin;$env:PATH"
$env:TEST_DATABASE_URL = "postgres://lingua:<password-dari-.env>@127.0.0.1:5432/lingua_test"
& "$env:USERPROFILE\.cargo\bin\cargo.exe" fmt --all -- --check
& "$env:USERPROFILE\.cargo\bin\cargo.exe" check --workspace
& "$env:USERPROFILE\.cargo\bin\cargo.exe" clippy --workspace --all-targets -- -D warnings
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --workspace

# Web
cd apps/web
npm ci
npm run lint
npm run typecheck
npm test
npm run build

# E2E browser (opsional; API :8080 + web :8081 + seed dev harus berjalan)
npm run test:e2e
```

## 6. Security Consideration

- Workflow hanya membaca repo (`permissions: contents: read`), tanpa secrets,
  tanpa langkah deploy, dan tanpa `pull_request_target`.
- Kredensial PostgreSQL di service container adalah kredensial dev yang memang
  publik di repo dan hanya hidup di jaringan job sementara; tidak ada kredensial
  produksi.
- Test tidak melakukan panggilan jaringan eksternal (email memakai
  `InMemoryEmailSender`); satu-satunya akses keluar adalah unduhan crate/npm dan
  font build web.
- `concurrency` membatalkan run lama pada ref yang sama agar tidak menumpuk.

## 7. Acceptance Criteria

- [x] `.github/workflows/ci.yml` ada dan memuat job Rust + web.
- [x] Job Rust memakai PostgreSQL 17 nyata dan `TEST_DATABASE_URL`, bukan skip test.
- [x] Job web menjalankan `npm ci`, lint, typecheck, `npm test`, dan build produksi.
- [x] Workflow tidak memuat secret atau langkah deploy.
- [ ] Run pertama di GitHub Actions berstatus hijau (menunggu branch di-push;
  pada 2027-01-01 perubahan fitur ini masih di working tree lokal).

## 8. Referensi

- `AGENTS.md` §10, §11
- `.github/workflows/ci.yml`
- `docs/10-devops/development-setup.md`
- [ADR-0009](../adr/0009-account-review-exercises.md)
- GitHub Actions docs — <https://docs.github.com/actions>
- `Swatinem/rust-cache` — <https://github.com/Swatinem/rust-cache>
- `actions/setup-node` — <https://github.com/actions/setup-node>
