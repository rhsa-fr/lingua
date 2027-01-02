"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import NumberFlow from "@number-flow/react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  Flame,
  Layers,
  LogIn,
  Play,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { Card, ProgressBar, Skeleton } from "@heroui/react";
import { ButtonLink } from "@/components/button-link";
import { useSession } from "@/components/session-provider";
import { EmptyState, ErrorState } from "@/components/states";
import {
  ApiError,
  describeError,
  me,
  myProgress,
  reviewSummary,
} from "@/lib/api";
import {
  formatDateId,
  languageMeta,
  percentFromBasisPoints,
  statusLabel,
} from "@/lib/format";
import type {
  EnrollmentView,
  MyProgressView,
  ReviewSummaryView,
  UserView,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface DashboardState {
  key: string;
  user?: UserView;
  progress?: MyProgressView;
  review?: ReviewSummaryView;
  error?: string;
}

export function DashboardClient() {
  const { accessToken, ready, clearSession } = useSession();
  const [state, setState] = useState<DashboardState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const requestKey = accessToken ? `${accessToken}:${reloadKey}` : null;

  useEffect(() => {
    if (!ready || !accessToken || !requestKey) return;
    let cancelled = false;

    Promise.all([
      me(accessToken),
      myProgress(accessToken),
      reviewSummary(accessToken),
    ]).then(
      ([profile, stats, review]) => {
        if (cancelled) return;
        setState({ key: requestKey, user: profile, progress: stats, review });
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

  if (!ready) {
    return <DashboardSkeleton />;
  }

  if (!accessToken) {
    return <SignedOutState />;
  }

  const current = state?.key === requestKey ? state : null;

  if (!current) {
    return <DashboardSkeleton />;
  }

  if (current.error || !current.user || !current.progress || !current.review) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 md:px-8">
        <ErrorState
          title="Tidak bisa memuat ringkasan belajar"
          message={current.error ?? "Data profil tidak tersedia."}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </main>
    );
  }

  const { user, progress, review } = current;
  const goalPercent =
    progress.daily_goal_xp > 0
      ? Math.min(
          100,
          Math.round((progress.xp_today / progress.daily_goal_xp) * 100),
        )
      : 0;
  const remaining = Math.max(0, progress.daily_goal_xp - progress.xp_today);
  const completedLessons = progress.enrollments.reduce(
    (sum, enrollment) => sum + enrollment.completed_lessons,
    0,
  );
  const finishedCourses = progress.enrollments.filter(
    (enrollment) =>
      percentFromBasisPoints(enrollment.progress_basis_points) >= 100,
  ).length;
  const nextEnrollment =
    progress.enrollments.find(
      (enrollment) =>
        percentFromBasisPoints(enrollment.progress_basis_points) < 100,
    ) ?? null;
  const allFinished =
    progress.enrollments.length > 0 && finishedCourses === progress.enrollments.length;
  const initial = user.display_name.trim().slice(0, 1).toUpperCase() || "L";
  const gridClass =
    progress.enrollments.length >= 3
      ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      : "grid gap-6 sm:grid-cols-2";

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 md:px-8 md:py-14">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="hidden size-16 shrink-0 items-center justify-center rounded-[1.4rem] border-2 border-grape-deep bg-grape font-display text-3xl font-extrabold text-lime shadow-[0_5px_0_0_#312e81] sm:flex"
          >
            {initial}
          </span>
          <div>
            <span className="-rotate-1 inline-flex items-center gap-1.5 rounded-lg border-2 border-ink/10 bg-sun px-3 py-1 text-[10px] font-extrabold tracking-[0.12em] text-ink uppercase shadow-[0_3px_0_0_#d9a300]">
              <Sparkles className="size-3.5" />
              Ringkasan belajar
            </span>
            <h1 className="mt-3 font-display text-4xl leading-[0.95] font-extrabold tracking-[-0.02em] text-ink sm:text-5xl">
              Halo, {user.display_name}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-medium text-ink-soft">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Compass className="size-4 text-grape" />
                {progress.enrollments.length} kursus diikuti
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-4 text-[#15803d]" />
                {completedLessons} pelajaran selesai
              </span>
            </p>

            <div className="mt-4 grid w-full grid-cols-3 overflow-hidden rounded-2xl border-2 border-line bg-white shadow-[0_4px_0_0_#e6e1f9] sm:inline-flex sm:w-auto sm:items-stretch">
              <div className="flex flex-col items-start gap-1.5 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-2.5 sm:px-3.5">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg sm:size-8",
                    user.status === "active"
                      ? "bg-[#effdf3] text-[#166534]"
                      : "bg-[#fef3c7] text-[#92400e]",
                  )}
                >
                  <BadgeCheck className="size-4" />
                </span>
                <span>
                  <span className="block text-[8px] leading-none font-extrabold tracking-[0.1em] text-ink-soft uppercase sm:text-[9px] sm:tracking-[0.14em]">
                    Status akun
                  </span>
                  <span className="mt-1.5 block text-xs leading-none font-extrabold text-ink sm:text-sm">
                    {statusLabel(user.status)}
                  </span>
                </span>
              </div>
              <div className="flex flex-col items-start gap-1.5 border-l-2 border-dashed border-line px-3 py-2.5 sm:flex-row sm:items-center sm:gap-2.5 sm:px-3.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-grape-soft text-grape sm:size-8">
                  <Layers className="size-4" />
                </span>
                <span>
                  <span className="block text-[8px] leading-none font-extrabold tracking-[0.1em] text-ink-soft uppercase sm:text-[9px] sm:tracking-[0.14em]">
                    Level
                  </span>
                  <span className="mt-1.5 block text-xs leading-none font-extrabold text-ink sm:text-sm">
                    {progress.level}
                  </span>
                </span>
              </div>
              <div className="flex flex-col items-start gap-1.5 border-l-2 border-dashed border-line bg-coral-soft/45 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-2.5 sm:px-3.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-coral-deep sm:size-8">
                  <Flame className="size-4" />
                </span>
                <span>
                  <span className="block text-[8px] leading-none font-extrabold tracking-[0.1em] text-coral-deep/80 uppercase sm:text-[9px] sm:tracking-[0.14em]">
                    Hari beruntun
                  </span>
                  <span className="mt-1.5 block text-xs leading-none font-extrabold text-ink sm:text-sm">
                    {progress.streak.current_days} hari
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ButtonLink href="/review" className="rounded-2xl px-5">
            <RotateCcw className="size-4" />
            Ulangi kosakata
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-extrabold">
              {review.due_count > 0
                ? `${review.due_count} perlu diulang`
                : "Beres"}
            </span>
          </ButtonLink>
          <ButtonLink
            href="/catalog"
            variant="secondary"
            className="rounded-2xl border-2 border-line bg-white px-5 text-ink"
          >
            <Compass className="size-4 text-grape" />
            Katalog kursus
            <ArrowUpRight className="size-4" />
          </ButtonLink>
          <ButtonLink
            href="/settings"
            variant="secondary"
            className="rounded-2xl border-2 border-line bg-white px-4 text-ink"
          >
            <Settings className="size-4 text-grape" />
            Pengaturan
          </ButtonLink>
        </div>
      </div>

      <section
        aria-label="Ringkasan belajar"
        className="mt-8 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]"
      >
        <Card className="clay-card relative overflow-hidden rounded-[2.25rem] bg-grape p-6 text-white sm:p-8">
          <div className="bg-dot-grid-lg pointer-events-none absolute inset-0 text-white/10" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full bg-sun"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-sm font-bold text-white/80">
                <span className="flex size-8 items-center justify-center rounded-xl bg-white/15 text-lime">
                  <Target className="size-4" />
                </span>
                Target harian
              </p>
              <p className="mt-4 font-display text-6xl leading-none font-extrabold sm:text-7xl">
                <NumberFlow value={progress.xp_today} locales="id-ID" />
                <span className="ml-2 font-sans text-xl font-bold text-white/65 sm:text-2xl">
                  / {progress.daily_goal_xp} poin
                </span>
              </p>
            </div>
            <span className="hidden shrink-0 -rotate-2 rounded-full border-2 border-ink/10 bg-white px-3.5 py-1.5 text-xs font-extrabold text-grape-deep shadow-[0_3px_0_0_rgba(31,27,78,0.25)] sm:inline-flex">
              {goalPercent}% tercapai
            </span>
          </div>
          <ProgressBar
            value={goalPercent}
            aria-label="Progres target harian"
            className="relative mt-6"
          >
            <ProgressBar.Track className="h-4 rounded-full bg-white/15">
              <ProgressBar.Fill className="rounded-full bg-lime" />
            </ProgressBar.Track>
          </ProgressBar>
          <p className="relative mt-3 text-sm leading-relaxed font-medium text-white/80">
            {remaining === 0
              ? "Target hari ini sudah tercapai. Pertahankan ritmenya!"
              : `Kurang ${remaining} poin lagi untuk mencapai target hari ini.`}
          </p>
          <div className="relative mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/90">
              <Flame className="size-3.5 text-sun" />
              Terpanjang {progress.streak.longest_days} hari beruntun
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/90">
              <Sparkles className="size-3.5 text-lime" />
              Total {progress.total_xp.toLocaleString("id-ID")} poin
            </span>
          </div>
        </Card>

        <dl className="clay-card relative flex flex-col overflow-hidden rounded-[2.25rem] bg-white p-2">
          <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.12em] text-ink-soft uppercase">
              <ClipboardList className="size-3.5 text-grape" />
              Catatan belajar
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1 text-[10px] font-extrabold text-ink-soft">
              <ShieldCheck className="size-3 text-grape" />
              Sudah tercatat
            </span>
          </div>
          {[
            {
              icon: Sparkles,
              label: "Total poin",
              hint: "Dari pelajaran selesai",
              value: (
                <NumberFlow value={progress.total_xp} locales="id-ID" />
              ),
              tint: "bg-sun text-ink",
            },
            {
              icon: Layers,
              label: "Level",
              hint: "Naik seiring poin bertambah",
              value: <NumberFlow value={progress.level} locales="id-ID" />,
              tint: "bg-grape-soft text-grape",
            },
            {
              icon: Flame,
              label: "Hari beruntun",
              hint: `Terpanjang ${progress.streak.longest_days} hari beruntun`,
              value: (
                <span className="inline-flex items-baseline gap-1">
                  <NumberFlow
                    value={progress.streak.current_days}
                    locales="id-ID"
                  />
                  <span className="font-sans text-sm font-bold text-ink-soft">
                    hari
                  </span>
                </span>
              ),
              tint: "bg-coral-soft text-coral-deep",
            },
            {
              icon: CheckCircle2,
              label: "Pelajaran selesai",
              hint: `${finishedCourses} dari ${progress.enrollments.length} kursus tuntas`,
              value: (
                <NumberFlow value={completedLessons} locales="id-ID" />
              ),
              tint: "bg-lime text-ink",
            },
          ].map((stat, index) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className={cn(
                  "flex flex-1 items-center gap-3 rounded-2xl px-3 py-2.5",
                  index > 0 && "border-t-2 border-dashed border-line/70",
                )}
              >
                <span
                  className={cn(
                    "flex size-10 shrink-0 -rotate-3 items-center justify-center rounded-2xl border-2 border-ink/10 shadow-[0_2px_0_0_rgba(31,27,78,0.12)]",
                    stat.tint,
                  )}
                >
                  <Icon className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <dt className="text-[11px] leading-tight font-extrabold tracking-[0.08em] text-ink-soft uppercase">
                    {stat.label}
                  </dt>
                  <p className="mt-1 truncate text-[11px] leading-tight font-semibold text-ink-soft/80">
                    {stat.hint}
                  </p>
                </div>
                <dd className="shrink-0 font-display text-3xl leading-none font-extrabold text-ink">
                  {stat.value}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section
        aria-label="Ringkasan ulangan kosakata"
        className="clay-card mt-6 flex flex-col gap-4 rounded-[2rem] bg-[#f3f0ff] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-grape/15 bg-white text-grape shadow-[0_3px_0_0_#d8d2f5]">
            <RotateCcw className="size-5" />
          </span>
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-grape-deep">
              Ulangi kosakata · otomatis
            </p>
            <p className="mt-2 font-display text-2xl leading-tight font-extrabold text-ink">
              {review.total_cards === 0
                ? "Kumpulkan kosakata dari pelajaran"
                : review.due_count > 0
                  ? `${review.due_count} kartu siap diulang`
                  : "Latihan kosakata hari ini selesai"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              {review.total_cards === 0
                ? "Selesaikan pelajaran yang punya kosakata, lalu kartunya muncul otomatis di sini."
                : `${review.reviewed_today} dari ${review.daily_limit} kartu diulang hari ini · ${review.total_cards} total kartu${review.suspended_cards > 0 ? ` · ${review.suspended_cards} ditunda` : ""}.`}
            </p>
          </div>
        </div>
        <ButtonLink
          href="/review"
          className="shrink-0 rounded-2xl px-5"
        >
          {review.total_cards === 0
            ? "Buka latihan kosakata"
            : "Mulai ulangi"}
          <ArrowRight className="size-4" />
        </ButtonLink>
      </section>

      {progress.enrollments.length > 0 ? (
        <section
          aria-label="Langkah berikutnya"
          className="clay-card mt-6 flex flex-col gap-4 rounded-[2rem] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div className="flex items-start gap-4">
            <span
              className={cn(
                "flex size-12 shrink-0 items-center justify-center rounded-2xl border-2",
                nextEnrollment
                  ? "border-grape/15 bg-grape-soft text-grape"
                  : "border-[#c9f5d3] bg-[#effdf3] text-[#15803d]",
              )}
            >
              {nextEnrollment ? (
                <Play className="size-5 fill-current" />
              ) : (
                <CheckCircle2 className="size-5" />
              )}
            </span>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[11px] font-extrabold text-ink-soft">
                {nextEnrollment
                  ? "Langkah berikutnya"
                  : allFinished
                    ? "Semua kursus selesai"
                    : "Langkah berikutnya"}
              </span>
              <p className="mt-2 font-display text-2xl leading-tight font-extrabold text-ink">
                {nextEnrollment
                  ? nextEnrollment.course_title
                  : "Kamu sudah menuntaskan semua kursus yang diikuti."}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                {nextEnrollment
                  ? `Lanjutkan dari ${nextEnrollment.completed_lessons} dari ${nextEnrollment.total_lessons} pelajaran yang sudah selesai.`
                  : "Tambahkan kursus baru di katalog untuk melanjutkan kebiasaan belajarmu."}
              </p>
            </div>
          </div>
          {nextEnrollment ? (
            <ButtonLink
              href={`/course/${nextEnrollment.course_id}`}
              className="shrink-0 rounded-2xl px-5"
            >
              {nextEnrollment.completed_lessons > 0
                ? "Lanjutkan belajar"
                : "Mulai pelajaran"}
              <ArrowRight className="size-4" />
            </ButtonLink>
          ) : (
            <ButtonLink href="/catalog" className="shrink-0 rounded-2xl px-5">
              <Plus className="size-4" />
              Tambah kursus
            </ButtonLink>
          )}
        </section>
      ) : null}

      <section className="mt-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
              <BookOpen className="size-3.5 text-grape" />
              Kursus saya
            </span>
            <h2 className="mt-3 font-display text-3xl leading-none font-extrabold text-ink sm:text-4xl">
              Lanjutkan belajarmu
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-grape-soft px-3 py-1 text-xs font-bold text-grape-deep">
                <Compass className="size-3.5" />
                {progress.enrollments.length} kursus diikuti
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/60 px-3 py-1 text-xs font-bold text-ink">
                <CheckCircle2 className="size-3.5" />
                {finishedCourses} selesai
              </span>
            </div>
          </div>
          {progress.enrollments.length > 0 ? (
            <ButtonLink
              href="/catalog"
              variant="secondary"
              size="sm"
              className="rounded-full border-2 border-line bg-white px-4 text-ink"
            >
              <Plus className="size-4" />
              Tambah kursus
            </ButtonLink>
          ) : null}
        </div>

        {progress.enrollments.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Belum ada kursus"
            description="Pilih satu kursus di katalog dan mulai pelajaran pertama. Progres, poin, dan hari beruntun akan muncul di sini."
            action={
              <ButtonLink href="/catalog" size="lg" className="rounded-2xl">
                Buka katalog
                <ArrowRight className="size-5" />
              </ButtonLink>
            }
          />
        ) : (
          <div className={gridClass}>
            {progress.enrollments.map((enrollment, index) => (
              <EnrollmentCard
                key={enrollment.id}
                enrollment={enrollment}
                style={{ animationDelay: `${index * 80}ms` }}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function EnrollmentCard({
  enrollment,
  style,
}: {
  enrollment: EnrollmentView;
  style?: React.CSSProperties;
}) {
  const meta = languageMeta(enrollment.language_code);
  const percent = percentFromBasisPoints(enrollment.progress_basis_points);
  const lastActive = formatDateId(enrollment.last_activity_at);
  const finished = percent >= 100;

  return (
    <Link
      href={`/course/${enrollment.course_id}`}
      style={style}
      className="group block h-full animate-rise rounded-[1.9rem] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
    >
      <Card className="clay-card clay-hover h-full gap-0 overflow-hidden rounded-[1.9rem] p-0">
        <div
          className={cn(
            "relative flex h-24 items-center justify-between overflow-hidden px-5",
            meta.cover,
          )}
        >
          <div className="bg-dot-grid pointer-events-none absolute inset-0 text-current opacity-20" />
          <div className="relative flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold",
                meta.chip,
              )}
            >
              {meta.label}
            </span>
            <span className="rounded-full bg-white/75 px-2.5 py-1 text-[11px] font-extrabold text-ink-soft">
              {finished ? "Selesai" : "Sedang berjalan"}
            </span>
          </div>
          <span
            aria-hidden="true"
            className={cn(
              "relative font-display text-5xl leading-none font-extrabold transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
              meta.glyphText,
            )}
          >
            {meta.glyph}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-2xl leading-tight font-extrabold text-ink">
              {enrollment.course_title}
            </h3>
            <span className="shrink-0 rounded-full bg-grape-soft px-2.5 py-1 font-display text-sm font-extrabold text-grape-deep">
              {percent}%
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold text-ink-soft">
            {enrollment.completed_lessons} dari {enrollment.total_lessons}{" "}
            pelajaran selesai
          </p>
          <ProgressBar
            value={percent}
            aria-label={`Progres ${enrollment.course_title}`}
            className="mt-4"
          >
            <ProgressBar.Track className="h-3 rounded-full bg-grape-soft">
              <ProgressBar.Fill
                className={cn("rounded-full", meta.progress)}
              />
            </ProgressBar.Track>
          </ProgressBar>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-soft">
            {lastActive ? (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 text-grape" />
                Terakhir aktif {lastActive}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-3.5 text-grape" />
              {enrollment.total_lessons} pelajaran
            </span>
          </div>
          <div className="mt-auto pt-5">
            <span className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-ink px-4 text-sm font-bold text-white transition-colors group-hover:bg-grape">
              {finished ? "Ulangi pelajaran" : "Lanjut belajar"}
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}

function SignedOutState() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16 md:px-8">
      <div className="clay-card rounded-[2.25rem] bg-white p-8 text-center">
        <span className="mx-auto flex size-16 items-center justify-center rounded-[1.4rem] border-2 border-line bg-grape-soft text-grape shadow-[0_4px_0_0_#d8d2f5]">
          <LogIn className="size-7" />
        </span>
        <h1 className="mt-5 font-display text-4xl leading-tight font-extrabold text-ink">
          Kamu belum masuk
        </h1>
        <p className="mt-2 text-pretty text-sm leading-relaxed text-ink-soft">
          Masuk untuk melihat progres, poin, dan hari beruntun belajarmu.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <ButtonLink href="/login" size="lg" className="rounded-2xl sm:min-w-36">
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
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[11px] font-bold text-ink-soft">
            <Flame className="size-3.5 text-coral-deep" />
            Poin & hari beruntun
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[11px] font-bold text-ink-soft">
            <BookOpen className="size-3.5 text-grape" />
            Progres kursus
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[11px] font-bold text-ink-soft">
            <Layers className="size-3.5 text-[#075985]" />
            Level
          </span>
        </div>
      </div>
    </main>
  );
}

function DashboardSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 md:px-8 md:py-14">
      <Skeleton className="h-8 w-44 rounded-full" />
      <Skeleton className="mt-4 h-14 w-72 rounded-2xl" />
      <div className="mt-8 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <Skeleton className="h-60 rounded-[2.25rem]" />
        <div className="grid grid-cols-2 gap-4 sm:gap-5">
          <Skeleton className="h-32 rounded-[1.75rem]" />
          <Skeleton className="h-32 rounded-[1.75rem]" />
          <Skeleton className="h-32 rounded-[1.75rem]" />
          <Skeleton className="h-32 rounded-[1.75rem]" />
        </div>
      </div>
      <Skeleton className="mt-6 h-28 rounded-[2rem]" />
      <Skeleton className="mt-12 h-10 w-44 rounded-xl" />
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <Skeleton className="h-64 rounded-[1.9rem]" />
        <Skeleton className="h-64 rounded-[1.9rem]" />
      </div>
    </main>
  );
}
