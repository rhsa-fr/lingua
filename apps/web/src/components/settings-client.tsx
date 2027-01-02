"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Globe2,
  KeyRound,
  Loader2,
  LogIn,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button, Input, Label, Skeleton, TextField } from "@heroui/react";
import { toast } from "sonner";
import { ButtonLink } from "@/components/button-link";
import { Notice } from "@/components/notice";
import { PasswordField } from "@/components/password-field";
import { useSession } from "@/components/session-provider";
import { ErrorState } from "@/components/states";
import {
  ApiError,
  changePassword,
  describeError,
  profile,
  updateProfile,
} from "@/lib/api";
import type { ProfileView, UpdateProfileRequest } from "@/lib/types";

const TIMEZONES = [
  "Asia/Jakarta",
  "Asia/Makassar",
  "Asia/Jayapura",
  "Asia/Singapore",
  "Asia/Kuala_Lumpur",
  "Asia/Bangkok",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];

const SELECT_CLASS =
  "min-h-12 w-full rounded-2xl border-2 border-line bg-white px-3 text-base font-semibold text-ink transition-colors focus:border-grape focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30";

const INPUT_CLASS =
  "h-12 w-full rounded-2xl border-2 border-line bg-white text-base text-ink shadow-none focus:border-grape";

interface SettingsState {
  key: string;
  profile?: ProfileView;
  error?: string;
}

export function SettingsClient() {
  const { accessToken, ready, clearSession } = useSession();
  const [state, setState] = useState<SettingsState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = accessToken ? `${accessToken}:${reloadKey}` : null;

  useEffect(() => {
    if (!ready || !accessToken || !requestKey) return;
    let cancelled = false;
    profile(accessToken).then(
      (value) => {
        if (!cancelled) setState({ key: requestKey, profile: value });
      },
      (caught) => {
        if (cancelled) return;
        if (caught instanceof ApiError && caught.status === 401) {
          clearSession();
        } else {
          setState({ key: requestKey, error: describeError(caught) });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [ready, accessToken, requestKey, clearSession]);

  if (!ready) return <SettingsSkeleton />;

  if (!accessToken) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16 md:px-8">
        <div className="clay-card rounded-[2.25rem] bg-white p-8 text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-[1.4rem] border-2 border-line bg-grape-soft text-grape shadow-[0_4px_0_0_#d8d2f5]">
            <SettingsIcon className="size-7" />
          </span>
          <h1 className="mt-5 font-display text-4xl leading-tight font-extrabold text-ink">
            Masuk dulu, yuk
          </h1>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-ink-soft">
            Pengaturan profil, zona waktu, target harian, dan kata sandi
            tersimpan di akunmu.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <ButtonLink
              href="/login"
              size="lg"
              className="rounded-2xl sm:min-w-36"
            >
              <LogIn className="size-4.5" />
              Masuk
            </ButtonLink>
            <ButtonLink
              href="/register"
              variant="secondary"
              size="lg"
              className="rounded-2xl border-2 border-line bg-white text-ink sm:min-w-36"
            >
              Daftar
            </ButtonLink>
          </div>
        </div>
      </main>
    );
  }

  const current = state?.key === requestKey ? state : null;
  if (!current) return <SettingsSkeleton />;
  if (current.error || !current.profile) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 md:px-8">
        <ErrorState
          title="Tidak bisa memuat pengaturan"
          message={current.error ?? "Profil tidak tersedia."}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </main>
    );
  }

  const activeToken = accessToken;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <Link
        href="/dashboard"
        className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink-soft transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
      >
        <ArrowLeft className="size-4" />
        Kembali ke progres
      </Link>

      <header className="mt-4">
        <span className="-rotate-1 inline-flex items-center gap-1.5 rounded-lg border-2 border-ink/10 bg-sun px-3 py-1 text-[10px] font-extrabold tracking-[0.12em] text-ink uppercase shadow-[0_3px_0_0_#d9a300]">
          <SettingsIcon className="size-3.5" />
          Pengaturan akun
        </span>
        <h1 className="mt-3 font-display text-4xl leading-[0.95] font-extrabold tracking-[-0.02em] text-ink sm:text-5xl">
          Profil & pengaturan
        </h1>
        <p className="mt-3 max-w-2xl text-pretty leading-relaxed text-ink-soft">
          Atur identitas belajarmu, zona waktu untuk batas hari target dan hari
          beruntun, batas kartu ulangan harian, serta kata sandi akun.
        </p>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
        <ProfileForm
          key={current.profile.id}
          accessToken={activeToken}
          initial={current.profile}
          onSaved={(updated) =>
            setState((previous) =>
              previous?.key === requestKey
                ? { key: requestKey, profile: updated }
                : previous,
            )
          }
        />
        <PasswordForm accessToken={activeToken} email={current.profile.email} />
      </div>
    </main>
  );
}

function ProfileForm({
  accessToken,
  initial,
  onSaved,
}: {
  accessToken: string;
  initial: ProfileView;
  onSaved: (updated: ProfileView) => void;
}) {
  const [displayName, setDisplayName] = useState(initial.display_name);
  const [bio, setBio] = useState(initial.bio ?? "");
  const [countryCode, setCountryCode] = useState(initial.country_code ?? "");
  const [birthYear, setBirthYear] = useState(
    initial.birth_year ? String(initial.birth_year) : "",
  );
  const [timezone, setTimezone] = useState(initial.timezone);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    String(initial.daily_goal_minutes),
  );
  const [newCardsPerDay, setNewCardsPerDay] = useState(
    String(initial.new_cards_per_day),
  );
  const [reviewCardsPerDay, setReviewCardsPerDay] = useState(
    String(initial.review_cards_per_day),
  );
  const [uiLocale, setUiLocale] = useState(initial.ui_locale);
  const [theme, setTheme] = useState(initial.theme);
  const [reducedMotion, setReducedMotion] = useState(initial.reduced_motion);
  const [audioAutoplay, setAudioAutoplay] = useState(initial.audio_autoplay);
  const [showRomanization, setShowRomanization] = useState(
    initial.show_romanization,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const timezoneOptions = TIMEZONES.includes(timezone)
    ? TIMEZONES
    : [timezone, ...TIMEZONES];
  const localeOptions = ["id", "en-US"].includes(uiLocale)
    ? ["id", "en-US"]
    : [uiLocale, "id", "en-US"];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setSaved(null);

    const name = displayName.trim();
    if (!name) {
      setError("Nama tampilan tidak boleh kosong.");
      return;
    }
    const country = countryCode.trim().toUpperCase();
    if (country && !/^[A-Z]{2}$/.test(country)) {
      setError("Kode negara harus dua huruf, contoh ID.");
      return;
    }
    let birthYearValue: number | null = null;
    if (birthYear.trim()) {
      const parsed = Number.parseInt(birthYear, 10);
      if (!Number.isFinite(parsed) || parsed < 1900 || parsed > 2100) {
        setError("Tahun lahir harus di antara 1900 dan 2100.");
        return;
      }
      birthYearValue = parsed;
    }
    const goal = Number.parseInt(dailyGoalMinutes, 10);
    if (!Number.isFinite(goal) || goal < 5 || goal > 240) {
      setError("Target harian harus di antara 5 dan 240 menit.");
      return;
    }
    const newCards = Number.parseInt(newCardsPerDay, 10);
    if (!Number.isFinite(newCards) || newCards < 0 || newCards > 500) {
      setError("Kartu baru per hari harus di antara 0 dan 500.");
      return;
    }
    const reviewCards = Number.parseInt(reviewCardsPerDay, 10);
    if (!Number.isFinite(reviewCards) || reviewCards < 0 || reviewCards > 1000) {
      setError("Batas kartu ulangan per hari harus di antara 0 dan 1000.");
      return;
    }

    const payload: UpdateProfileRequest = {
      display_name: name,
      bio: bio.trim() ? bio.trim() : null,
      country_code: country || null,
      birth_year: birthYearValue,
      timezone,
      daily_goal_minutes: goal,
      new_cards_per_day: newCards,
      review_cards_per_day: reviewCards,
      ui_locale: uiLocale,
      theme,
      reduced_motion: reducedMotion,
      audio_autoplay: audioAutoplay,
      show_romanization: showRomanization,
    };

    setSaving(true);
    try {
      const updated = await updateProfile(accessToken, payload);
      setDisplayName(updated.display_name);
      setBio(updated.bio ?? "");
      setCountryCode(updated.country_code ?? "");
      setBirthYear(updated.birth_year ? String(updated.birth_year) : "");
      setTimezone(updated.timezone);
      setDailyGoalMinutes(String(updated.daily_goal_minutes));
      setNewCardsPerDay(String(updated.new_cards_per_day));
      setReviewCardsPerDay(String(updated.review_cards_per_day));
      setUiLocale(updated.ui_locale);
      setTheme(updated.theme);
      setReducedMotion(updated.reduced_motion);
      setAudioAutoplay(updated.audio_autoplay);
      setShowRomanization(updated.show_romanization);
      onSaved(updated);
      setSaved("Profil dan pengaturan berhasil disimpan.");
      toast.success("Pengaturan tersimpan");
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <section className="clay-card rounded-[2rem] bg-white p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-line bg-grape-soft text-grape">
            <UserRound className="size-5" />
          </span>
          <div>
            <h2 className="font-display text-2xl leading-tight font-extrabold text-ink">
              Profil
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Ditampilkan di halaman progres dan dipakai untuk menyapa kamu.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <TextField
            name="display_name"
            value={displayName}
            onChange={setDisplayName}
            isRequired
            className="w-full sm:col-span-2"
          >
            <Label className="text-sm font-bold text-ink">Nama tampilan</Label>
            <Input
              autoComplete="nickname"
              maxLength={80}
              placeholder="Nama panggilanmu"
              className={INPUT_CLASS}
            />
          </TextField>

          <TextField
            name="email"
            value={initial.email}
            isReadOnly
            className="w-full sm:col-span-2"
          >
            <Label className="text-sm font-bold text-ink">Email akun</Label>
            <Input
              type="email"
              readOnly
              className="h-12 w-full rounded-2xl border-2 border-line bg-paper text-base text-ink-soft shadow-none"
            />
          </TextField>

          <TextField
            name="country_code"
            value={countryCode}
            onChange={setCountryCode}
            className="w-full"
          >
            <Label className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Globe2 className="size-4 text-grape" />
              Kode negara (opsional)
            </Label>
            <Input
              autoComplete="country"
              maxLength={2}
              placeholder="ID"
              className={INPUT_CLASS}
            />
          </TextField>

          <TextField
            name="birth_year"
            value={birthYear}
            onChange={setBirthYear}
            className="w-full"
          >
            <Label className="text-sm font-bold text-ink">
              Tahun lahir (opsional)
            </Label>
            <Input
              type="number"
              inputMode="numeric"
              min={1900}
              max={2100}
              placeholder="2000"
              className={INPUT_CLASS}
            />
          </TextField>

          <div className="w-full sm:col-span-2">
            <label
              htmlFor="profile-bio"
              className="block text-sm font-bold text-ink"
            >
              Bio (opsional)
            </label>
            <textarea
              id="profile-bio"
              name="bio"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Ceritakan tujuan belajarmu atau hal yang bikin semangat."
              className="mt-1.5 w-full resize-y rounded-2xl border-2 border-line bg-white px-3.5 py-3 text-base leading-relaxed text-ink transition-colors focus:border-grape focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
            />
            <p className="mt-1 text-xs text-ink-soft">
              {bio.length}/1000 karakter
            </p>
          </div>
        </div>
      </section>

      <section className="clay-card rounded-[2rem] bg-white p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-line bg-lime/70 text-ink">
            <BookOpenCheck className="size-5" />
          </span>
          <div>
            <h2 className="font-display text-2xl leading-tight font-extrabold text-ink">
              Ritme belajar
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Zona waktu menentukan kapan hari belajarmu berganti untuk target,
              poin harian, dan jadwal ulangan.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="w-full sm:col-span-2">
            <label
              htmlFor="profile-timezone"
              className="flex items-center gap-1.5 text-sm font-bold text-ink"
            >
              <Clock className="size-4 text-grape" />
              Zona waktu
            </label>
            <select
              id="profile-timezone"
              name="timezone"
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              className={`${SELECT_CLASS} mt-1.5`}
            >
              {timezoneOptions.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="profile-goal"
              className="block text-sm font-bold text-ink"
            >
              Target belajar harian (menit)
            </label>
            <input
              id="profile-goal"
              name="daily_goal_minutes"
              type="number"
              inputMode="numeric"
              min={5}
              max={240}
              value={dailyGoalMinutes}
              onChange={(event) => setDailyGoalMinutes(event.target.value)}
              className={`${SELECT_CLASS} mt-1.5`}
            />
            <p className="mt-1 text-xs text-ink-soft">Antara 5 dan 240 menit.</p>
          </div>

          <div>
            <label
              htmlFor="profile-theme"
              className="block text-sm font-bold text-ink"
            >
              Tema tampilan
            </label>
            <select
              id="profile-theme"
              name="theme"
              value={theme}
              onChange={(event) => setTheme(event.target.value)}
              className={`${SELECT_CLASS} mt-1.5`}
            >
              <option value="system">Ikuti perangkat</option>
              <option value="light">Terang</option>
              <option value="dark">Gelap</option>
            </select>
            <p className="mt-1 text-xs text-ink-soft">
              Disimpan di akunmu.
            </p>
          </div>

          <div>
            <label
              htmlFor="profile-new-cards"
              className="block text-sm font-bold text-ink"
            >
              Kartu kosakata baru per hari
            </label>
            <input
              id="profile-new-cards"
              name="new_cards_per_day"
              type="number"
              inputMode="numeric"
              min={0}
              max={500}
              value={newCardsPerDay}
              onChange={(event) => setNewCardsPerDay(event.target.value)}
              className={`${SELECT_CLASS} mt-1.5`}
            />
            <p className="mt-1 text-xs text-ink-soft">Antara 0 dan 500 kartu.</p>
          </div>

          <div>
            <label
              htmlFor="profile-review-cards"
              className="block text-sm font-bold text-ink"
            >
              Batas kartu diulang per hari
            </label>
            <input
              id="profile-review-cards"
              name="review_cards_per_day"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000}
              value={reviewCardsPerDay}
              onChange={(event) => setReviewCardsPerDay(event.target.value)}
              className={`${SELECT_CLASS} mt-1.5`}
            />
            <p className="mt-1 text-xs text-ink-soft">
              Jumlah kartu yang diulang berhenti di batas ini setiap hari.
            </p>
          </div>

          <div>
            <label
              htmlFor="profile-locale"
              className="block text-sm font-bold text-ink"
            >
              Bahasa antarmuka
            </label>
            <select
              id="profile-locale"
              name="ui_locale"
              value={uiLocale}
              onChange={(event) => setUiLocale(event.target.value)}
              className={`${SELECT_CLASS} mt-1.5`}
            >
              {localeOptions.map((locale) => (
                <option key={locale} value={locale}>
                  {locale === "id" ? "Bahasa Indonesia" : locale}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-ink-soft">
              Pilihan ini tersimpan; tampilan web saat ini berbahasa Indonesia.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-2.5">
          <PreferenceToggle
            checked={showRomanization}
            onChange={setShowRomanization}
            title="Tampilkan romanisasi"
            description="Tulisan Latin pengucapan (mis. watashi) di kartu kosakata."
          />
          <PreferenceToggle
            checked={audioAutoplay}
            onChange={setAudioAutoplay}
            title="Putar audio otomatis"
            description="Putar audio pelajaran otomatis saat tersedia."
          />
          <PreferenceToggle
            checked={reducedMotion}
            onChange={setReducedMotion}
            title="Kurangi animasi"
            description="Mengurangi efek gerak di luar pengaturan perangkatmu."
          />
        </div>
      </section>

      {saved ? (
        <Notice tone="success" role="status">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="size-4 text-[#15803d]" />
            {saved}
          </span>
        </Notice>
      ) : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-ink-soft">
          Perubahan berlaku di semua perangkat setelah disimpan.
        </p>
        <Button
          type="submit"
          size="lg"
          isDisabled={saving}
          className="action-pop action-pop-grape min-h-12 rounded-2xl bg-grape px-6 text-base font-extrabold text-white"
        >
          {saving ? (
            <>
              <Loader2 className="size-5 animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              <Save className="size-5" />
              Simpan pengaturan
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

function PreferenceToggle({
  checked,
  onChange,
  title,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  title: string;
  description: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-line bg-paper p-3.5 transition-colors hover:border-grape/40 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-grape/30">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-[#4f46e5]"
      />
      <span>
        <span className="block text-sm font-extrabold text-ink">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
          {description}
        </span>
      </span>
    </label>
  );
}

function PasswordForm({
  accessToken,
  email,
}: {
  accessToken: string;
  email: string;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setSaved(null);
    if (newPassword.length < 12) {
      setError("Kata sandi baru minimal 12 karakter.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Ulangi kata sandi baru belum sama.");
      return;
    }
    setSaving(true);
    try {
      await changePassword(accessToken, {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      setSaved(
        "Kata sandi berhasil diubah. Perangkat lain sudah otomatis keluar; perangkat ini tetap masuk.",
      );
      toast.success("Kata sandi diperbarui");
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="clay-card rounded-[2rem] bg-white p-5 sm:p-6"
      noValidate
    >
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-line bg-coral-soft text-coral-deep">
          <KeyRound className="size-5" />
        </span>
        <div>
          <h2 className="font-display text-2xl leading-tight font-extrabold text-ink">
            Keamanan
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            Ganti kata sandi untuk <span className="font-bold">{email}</span>.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <PasswordField
          label="Kata sandi saat ini"
          name="current_password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
          placeholder="Kata sandi yang sekarang"
        />
        <PasswordField
          label="Kata sandi baru"
          name="new_password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          placeholder="Minimal 12 karakter"
          minLength={12}
          description="Minimal 12 karakter."
        />
        <PasswordField
          label="Ulangi kata sandi baru"
          name="confirm_password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          placeholder="Tulis ulang kata sandi baru"
          minLength={12}
        />
      </div>

      {saved ? (
        <Notice tone="success" className="mt-4" role="status">
          {saved}
        </Notice>
      ) : null}
      {error ? (
        <Notice tone="danger" className="mt-4">
          {error}
        </Notice>
      ) : null}

      <Button
        type="submit"
        fullWidth
        isDisabled={saving}
        className="action-pop action-pop-coral mt-5 min-h-12 rounded-2xl bg-coral px-5 text-base font-extrabold text-ink"
      >
        {saving ? (
          <>
            <Loader2 className="size-5 animate-spin" />
            Memperbarui...
          </>
        ) : (
          <>
            <ShieldCheck className="size-5" />
            Ubah kata sandi
          </>
        )}
      </Button>
      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed font-semibold text-ink-soft">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-grape" />
        Perangkat lain otomatis keluar setelah kata sandi berubah.
      </p>
    </form>
  );
}

function SettingsSkeleton() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <Skeleton className="h-6 w-36 rounded-full" />
      <Skeleton className="mt-4 h-12 w-64 rounded-2xl" />
      <Skeleton className="mt-3 h-4 w-full max-w-xl rounded-lg" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-6">
          <Skeleton className="h-80 rounded-[2rem]" />
          <Skeleton className="h-96 rounded-[2rem]" />
        </div>
        <Skeleton className="h-96 rounded-[2rem]" />
      </div>
    </main>
  );
}
