"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  Layers,
  Loader2,
  LogIn,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Settings,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Button, Skeleton } from "@heroui/react";
import { toast } from "sonner";
import { ButtonLink } from "@/components/button-link";
import { LessonIllustration } from "@/components/illustration";
import { Notice } from "@/components/notice";
import { SpeakButton } from "@/components/speak-button";
import { useSession } from "@/components/session-provider";
import { EmptyState, ErrorState } from "@/components/states";
import {
  ApiError,
  describeError,
  gradeReview,
  profile,
  resumeReviewCard,
  reviewDue,
  reviewSummary,
  suspendReviewCard,
  suspendedReviewCards,
} from "@/lib/api";
import { formatDateId, languageMeta } from "@/lib/format";
import type {
  ReviewCardView,
  ReviewGradeInput,
  ReviewResultView,
  ReviewSummaryView,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface ReviewLoadState {
  key: string;
  summary?: ReviewSummaryView;
  cards?: ReviewCardView[];
  suspended?: ReviewCardView[];
  showRomanization?: boolean;
  error?: string;
}

interface LastResult {
  term: string;
  result: ReviewResultView;
}

const QUEUE_PAGE_SIZE = 100;

const GRADES: {
  value: ReviewGradeInput;
  label: string;
  hint: string;
  className: string;
}[] = [
  {
    value: "again",
    label: "Ulangi",
    hint: "Belum ingat",
    className:
      "border-[#ffc9c0] bg-[#fff3f1] text-coral-deep hover:bg-[#ffe8e1]",
  },
  {
    value: "hard",
    label: "Sulit",
    hint: "Masih ragu",
    className:
      "border-[#ffe29a] bg-[#fff8e1] text-[#92400e] hover:bg-[#fff1c7]",
  },
  {
    value: "good",
    label: "Bagus",
    hint: "Sudah paham",
    className: "border-grape/25 bg-grape-soft text-grape-deep hover:bg-lilac",
  },
  {
    value: "easy",
    label: "Mudah",
    hint: "Langsung ingat",
    className: "border-lime-deep/30 bg-lime/70 text-ink hover:bg-lime",
  },
];

function intervalDescription(days: number): string {
  if (days <= 0) return "lagi hari ini";
  if (days === 1) return "besok";
  return `dalam ${days} hari`;
}

/** Wall-clock helper kept outside render so the component stays pure. */
function elapsedMsSince(startedAt: number): number | null {
  if (!startedAt) return null;
  return Math.max(0, Math.min(600_000, Date.now() - startedAt));
}

function currentTimeMs(): number {
  return Date.now();
}

async function loadReviewData(token: string) {
  const [summary, due, suspended, userProfile] = await Promise.all([
    reviewSummary(token),
    reviewDue(token, 1, QUEUE_PAGE_SIZE),
    suspendedReviewCards(token, 1, QUEUE_PAGE_SIZE),
    profile(token),
  ]);
  return {
    summary,
    cards: due.items,
    suspended: suspended.items,
    showRomanization: userProfile.show_romanization,
  };
}

export function ReviewClient() {
  const { accessToken, ready, clearSession } = useSession();
  const reduceMotion = useReducedMotion();
  const [loaded, setLoaded] = useState<ReviewLoadState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [grading, setGrading] = useState<ReviewGradeInput | null>(null);
  const [suspending, setSuspending] = useState(false);
  const [resumingId, setResumingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<LastResult | null>(null);
  const revealedAtRef = useRef(0);

  const requestKey = accessToken ? `${accessToken}:${reloadKey}` : null;

  useEffect(() => {
    if (!ready || !accessToken || !requestKey) return;
    let cancelled = false;

    loadReviewData(accessToken).then(
      (data) => {
        if (!cancelled) setLoaded({ key: requestKey, ...data });
      },
      (caught) => {
        if (cancelled) return;
        if (caught instanceof ApiError && caught.status === 401) {
          clearSession();
        } else {
          setLoaded({ key: requestKey, error: describeError(caught) });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [ready, accessToken, requestKey, clearSession]);

  if (!ready) return <ReviewSkeleton />;

  if (!accessToken || !requestKey) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16 md:px-8">
        <div className="clay-card rounded-[2.25rem] bg-white p-8 text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-[1.4rem] border-2 border-line bg-lime/70 text-ink shadow-[0_4px_0_0_#b7d94d]">
            <RotateCcw className="size-7" />
          </span>
          <h1 className="mt-5 font-display text-4xl leading-tight font-extrabold text-ink">
            Masuk untuk mengulang kosakata
          </h1>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-ink-soft">
            Kartu kosakata, jadwal ulangan, dan progres harianmu tersimpan di
            akun Lingua.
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

  const current = loaded?.key === requestKey ? loaded : null;

  if (!current) return <ReviewSkeleton />;

  if (
    current.error ||
    !current.summary ||
    !current.cards ||
    !current.suspended
  ) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 md:px-8">
        <ErrorState
          title="Tidak bisa memuat kartu kosakata"
          message={current.error ?? "Data kartu tidak tersedia."}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </main>
    );
  }

  const summary = current.summary;
  const cards = current.cards;
  const suspended = current.suspended;
  const currentCard = cards[0] ?? null;
  const revealed =
    currentCard !== null && revealedCardId === currentCard.id;
  const remainingQuota = Math.max(
    0,
    summary.daily_limit - summary.reviewed_today,
  );
  const busy = grading !== null || suspending;

  async function handleGrade(grade: ReviewGradeInput) {
    if (!accessToken || !currentCard || grading !== null || !revealed) return;
    const card = currentCard;
    const responseMs = elapsedMsSince(revealedAtRef.current);
    setGrading(grade);
    setActionError(null);
    try {
      const result = await gradeReview(accessToken, card.id, {
        grade,
        response_ms: responseMs,
      });
      setLastResult({ term: card.term, result });
      setRevealedCardId(null);
      revealedAtRef.current = 0;
      setLoaded((previous) => {
        if (!previous || previous.key !== requestKey || !previous.summary) {
          return previous;
        }
        const remainingCards = (previous.cards ?? []).filter(
          (item) => item.id !== card.id,
        );
        return {
          ...previous,
          cards: remainingCards,
          summary: {
            ...previous.summary,
            reviewed_today: result.reviewed_today,
            due_count: result.due_count,
          },
        };
      });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearSession();
      } else {
        setActionError(describeError(caught));
        if (caught instanceof ApiError && caught.status === 409) {
          setRevealedCardId(null);
          setReloadKey((key) => key + 1);
        }
      }
    } finally {
      setGrading(null);
    }
  }

  async function handleSuspend() {
    if (!accessToken || !currentCard || busy) return;
    const card = currentCard;
    setSuspending(true);
    setActionError(null);
    try {
      await suspendReviewCard(accessToken, card.id);
      toast.success("Kartu ditunda. Kamu bisa mengaktifkannya lagi nanti.");
      setRevealedCardId(null);
      setReloadKey((key) => key + 1);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearSession();
      } else {
        setActionError(describeError(caught));
      }
    } finally {
      setSuspending(false);
    }
  }

  async function handleResume(card: ReviewCardView) {
    if (!accessToken || resumingId) return;
    setResumingId(card.id);
    setActionError(null);
    try {
      await resumeReviewCard(accessToken, card.id);
      toast.success("Kartu diaktifkan lagi dan masuk daftar ulangan.");
      setReloadKey((key) => key + 1);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearSession();
      } else {
        setActionError(describeError(caught));
      }
    } finally {
      setResumingId(null);
    }
  }

  function handleReloadQueue() {
    setActionError(null);
    setRevealedCardId(null);
    setReloadKey((key) => key + 1);
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink-soft transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
        >
          <ArrowLeft className="size-4" />
          Kembali ke progres
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-white px-3 py-1.5 text-xs font-bold text-ink-soft">
            <Sparkles className="size-3.5 text-grape" />
            Jadwal otomatis
          </span>
          <ButtonLink
            href="/settings"
            variant="secondary"
            size="sm"
            className="rounded-full border-2 border-line bg-white px-3 text-xs text-ink"
          >
            <Settings className="size-3.5 text-grape" />
            Pengaturan
          </ButtonLink>
        </div>
      </div>

      <header className="mt-5">
        <h1 className="font-display text-4xl leading-[0.95] font-extrabold tracking-[-0.02em] text-ink sm:text-5xl">
          Ulangi kosakata
        </h1>
        <p className="mt-3 max-w-2xl text-pretty leading-relaxed text-ink-soft">
          Ingat arti kosakata dari pelajaran yang sudah kamu selesaikan, buka
          jawabannya, lalu nilai dirimu sendiri. Lingua mengatur kapan kartu
          ini muncul lagi secara otomatis.
        </p>
      </header>

      <section
        aria-label="Ringkasan ulangan hari ini"
        className="mt-7 grid grid-cols-2 gap-3.5 lg:grid-cols-4"
      >
        <SummaryCard
          icon={Clock}
          label="Perlu diulang"
          value={<NumberFlow value={summary.due_count} locales="id-ID" />}
          hint="Siap dikerjakan sekarang"
          tint="bg-sun/80 text-ink"
        />
        <SummaryCard
          icon={CheckCircle2}
          label="Diulang hari ini"
          value={
            <span className="inline-flex items-baseline gap-1">
              <NumberFlow value={summary.reviewed_today} locales="id-ID" />
              <span className="font-sans text-base font-bold text-ink-soft">
                / {summary.daily_limit}
              </span>
            </span>
          }
          hint={
            remainingQuota > 0
              ? `Sisa ${remainingQuota} kartu hari ini`
              : "Batas hari ini tercapai"
          }
          tint="bg-lime text-ink"
        />
        <SummaryCard
          icon={Layers}
          label="Total kartu"
          value={<NumberFlow value={summary.total_cards} locales="id-ID" />}
          hint="Dari kosakata yang dikumpulkan"
          tint="bg-grape-soft text-grape-deep"
        />
        <SummaryCard
          icon={PauseCircle}
          label="Ditunda"
          value={
            <NumberFlow value={summary.suspended_cards} locales="id-ID" />
          }
          hint="Bisa diaktifkan lagi"
          tint="bg-coral-soft text-coral-deep"
        />
      </section>

      {lastResult ? (
        <Notice tone="success" title="Tersimpan" className="mt-6" role="status">
          <span className="inline-flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803d]" />
            <span>
              <span className="font-bold text-ink">{lastResult.term}</span>{" "}
              dijadwalkan {intervalDescription(lastResult.result.interval_days)}
              . Sisa kartu yang perlu diulang:{" "}
              <span className="font-bold text-ink">
                {lastResult.result.due_count}
              </span>
              .
            </span>
          </span>
        </Notice>
      ) : null}

      {actionError ? (
        <Notice tone="danger" className="mt-6">
          {actionError}
        </Notice>
      ) : null}

      <section aria-label="Kartu kosakata" className="mt-6">
        {currentCard ? (
          <article
            key={currentCard.id}
            className="clay-card animate-rise overflow-hidden rounded-[2.25rem] bg-white"
          >
            <div className="relative overflow-hidden bg-grape px-5 py-5 text-white sm:px-8 sm:py-6">
              <div className="bg-dot-grid-lg pointer-events-none absolute inset-0 text-white/10" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-10 size-36 rounded-full bg-sun"
              />
              <div className="relative flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold text-lime">
                    <BookOpen className="size-3.5" />
                    {languageMeta(currentCard.language_code, currentCard.language_name ?? undefined).label}
                  </span>
                  {currentCard.part_of_speech ? (
                    <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/85">
                      {currentCard.part_of_speech}
                    </span>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  isDisabled={busy}
                  onPress={handleSuspend}
                  className="min-h-10 rounded-full border-2 border-white/25 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
                >
                  {suspending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <PauseCircle className="size-3.5" />
                  )}
                  {suspending ? "Menunda..." : "Tunda"}
                </Button>
              </div>

              <div className="relative mt-5 flex flex-col items-center gap-4 sm:mt-6 sm:py-2">
                <div className="animate-float-slow w-36 -rotate-2 overflow-hidden rounded-[1.6rem] border-2 border-white/25 bg-white/95 p-2 shadow-[0_5px_0_0_rgba(31,27,78,0.25)] sm:w-44">
                  <LessonIllustration
                    illustrationKey={currentCard.illustration_key}
                    fallbackText={`${currentCard.term} ${currentCard.definition}`}
                    languageCode={currentCard.language_code}
                    title={`Ilustrasi ${currentCard.term}`}
                    className="block"
                  />
                </div>
                <div className="text-center">
                  <p
                    lang={currentCard.language_code}
                    dir={currentCard.text_direction}
                    className="text-balance font-display text-5xl leading-[1.05] font-extrabold tracking-[-0.02em] text-white sm:text-7xl"
                  >
                    {currentCard.term}
                  </p>
                  {currentCard.reading &&
                  currentCard.reading !== currentCard.term ? (
                    <p
                      lang={currentCard.language_code}
                      dir={currentCard.text_direction}
                      className="mt-2 text-lg font-bold text-white/75"
                    >
                      {currentCard.reading}
                    </p>
                  ) : null}
                  {current.showRomanization && currentCard.romanization ? (
                    <p className="mt-1.5 text-sm font-semibold tracking-wide text-lime">
                      {currentCard.romanization}
                    </p>
                  ) : null}
                  <div className="mt-3 flex justify-center">
                    <SpeakButton
                      text={
                        currentCard.language_code === "ja" &&
                        currentCard.reading
                          ? currentCard.reading
                          : currentCard.term
                      }
                      languageCode={currentCard.language_code}
                      tone="dark"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-8">
              {!revealed ? (
                <div className="text-center">
                  <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-soft">
                    Coba ingat artinya dulu sebelum membuka jawaban. Setelah
                    terbuka, nilai seberapa mudah kamu mengingatnya.
                  </p>
                  <Button
                    type="button"
                    size="lg"
                    fullWidth
                    className="action-pop action-pop-grape mt-5 min-h-13 rounded-2xl bg-grape px-6 text-base font-extrabold text-white sm:w-auto"
                    onPress={() => {
                      revealedAtRef.current = currentTimeMs();
                      setRevealedCardId(currentCard.id);
                    }}
                  >
                    <Eye className="size-5" />
                    Tampilkan arti
                  </Button>
                </div>
              ) : (
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                >
                  <div className="rounded-[1.6rem] border-2 border-[#d6d0fa] bg-paper p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-grape px-2.5 py-1 text-[10px] font-extrabold tracking-[0.12em] text-white uppercase">
                        Arti
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-ink-soft">
                        {currentCard.definition_locale}
                      </span>
                    </div>
                    <p className="mt-3 text-pretty text-xl leading-snug font-extrabold text-ink sm:text-2xl">
                      {currentCard.definition}
                    </p>

                    {currentCard.example_sentence ? (
                      <div className="mt-4 rounded-2xl border-2 border-line bg-white p-3.5">
                        <p className="text-[10px] font-extrabold tracking-[0.12em] text-ink-soft uppercase">
                          Contoh kalimat
                        </p>
                        <p
                          lang={currentCard.language_code}
                          dir={currentCard.text_direction}
                          className="mt-1.5 text-pretty font-bold text-ink"
                        >
                          {currentCard.example_sentence}
                        </p>
                        {currentCard.example_translation ? (
                          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                            {currentCard.example_translation}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-6">
                    <p className="text-center text-sm font-extrabold text-ink">
                      Seberapa mudah kamu mengingatnya?
                    </p>
                    <p className="mt-1 text-center text-xs font-medium text-ink-soft">
                      Pilihanmu menentukan kapan kartu ini muncul lagi.
                    </p>
                    <div
                      role="group"
                      aria-label="Pilih seberapa mudah kamu mengingatnya"
                      className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4"
                    >
                      {GRADES.map((grade) => {
                        const active = grading === grade.value;
                        return (
                          <button
                            key={grade.value}
                            type="button"
                            disabled={busy}
                            onClick={() => handleGrade(grade.value)}
                            className={cn(
                              "flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-3 text-center transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30 disabled:cursor-not-allowed disabled:opacity-60",
                              grade.className,
                              !busy && "hover:-translate-y-0.5 active:translate-y-0.5",
                            )}
                          >
                            <span className="inline-flex items-center gap-1.5 font-display text-xl leading-none font-extrabold">
                              {active ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : null}
                              {grade.label}
                            </span>
                            <span className="text-[11px] font-semibold opacity-75">
                              {active ? "Menyimpan..." : grade.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </article>
        ) : summary.total_cards === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Belum ada kartu kosakata"
            description="Kartu kosakata dibuat otomatis dari kosakata pelajaran saat kamu menyelesaikan pelajaran. Pilih kursus dan selesaikan satu pelajaran untuk mulai mengumpulkan kartu."
            action={
              <ButtonLink href="/catalog" size="lg" className="rounded-2xl">
                Pilih pelajaran
                <ArrowRight className="size-5" />
              </ButtonLink>
            }
          />
        ) : summary.due_count > 0 && remainingQuota <= 0 ? (
          <div className="clay-card rounded-[2.25rem] bg-white p-5 sm:p-8">
            <Notice
              tone="warning"
              title="Batas ulangan harian tercapai"
            >
              {summary.daily_limit === 0
                ? `Batas ulangan harianmu 0, jadi kartu belum ditampilkan. Masih ada ${summary.due_count} kartu yang perlu diulang. Naikkan batasnya di Pengaturan untuk mulai mengulang.`
                : `Kamu sudah mengulang ${summary.reviewed_today} dari ${summary.daily_limit} kartu hari ini. Masih ada ${summary.due_count} kartu yang perlu diulang. Naikkan batas harian di Pengaturan atau lanjutkan besok.`}
            </Notice>
            <div className="mt-5 flex flex-wrap gap-3">
              <ButtonLink href="/settings" className="rounded-2xl px-5">
                <Settings className="size-4" />
                Atur batas harian
              </ButtonLink>
              <Button
                type="button"
                variant="secondary"
                onPress={handleReloadQueue}
                className="action-pop min-h-11 rounded-2xl border-2 border-line bg-white px-5 font-bold text-ink"
              >
                <RotateCcw className="size-4" />
                Muat ulang
              </Button>
            </div>
          </div>
        ) : summary.due_count > 0 ? (
          <div className="clay-card rounded-[2.25rem] bg-white p-5 sm:p-8">
            <Notice tone="info" title="Masih ada kartu yang perlu diulang">
              Ada {summary.due_count} kartu yang siap diulang. Kartu yang termuat
              sudah habis, jadi muat ulang untuk mengambil kartu berikutnya.
            </Notice>
            <Button
              type="button"
              onPress={handleReloadQueue}
              className="action-pop action-pop-grape mt-5 min-h-12 rounded-2xl bg-grape px-5 font-extrabold text-white"
            >
              <RotateCcw className="size-4" />
              Muat kartu berikutnya
            </Button>
          </div>
        ) : (
          <EmptyState
            icon={Trophy}
            title="Latihan hari ini selesai"
            description={`Kamu sudah mengulang ${summary.reviewed_today} kartu hari ini. Tidak ada kartu yang perlu diulang sekarang — kembali lagi saat jadwal berikutnya tiba.`}
            action={
              <div className="flex flex-col gap-3 sm:flex-row">
                <ButtonLink href="/dashboard" className="rounded-2xl px-5">
                  Lihat progres
                </ButtonLink>
                <ButtonLink
                  href="/catalog"
                  variant="secondary"
                  className="rounded-2xl border-2 border-line bg-white px-5 text-ink"
                >
                  Jelajahi kursus
                </ButtonLink>
              </div>
            }
          />
        )}
      </section>

      {suspended.length > 0 ? (
        <section
          aria-labelledby="suspended-heading"
          className="clay-card mt-8 rounded-[2.25rem] bg-white p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-soft px-3 py-1 text-[11px] font-extrabold text-coral-deep">
                <PauseCircle className="size-3.5" />
                Ditunda
              </span>
              <h2
                id="suspended-heading"
                className="mt-2.5 font-display text-2xl leading-tight font-extrabold text-ink sm:text-3xl"
              >
                Kartu yang kamu istirahatkan
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                Kartu ini tidak muncul di daftar sampai kamu aktifkan lagi.
                Jadwal lamanya tetap tersimpan.
              </p>
            </div>
            <span className="rounded-full border-2 border-line bg-paper px-3 py-1 text-xs font-extrabold text-ink-soft">
              {summary.suspended_cards} kartu
            </span>
          </div>

          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {suspended.map((card) => {
              const resuming = resumingId === card.id;
              const dueLabel = formatDateId(card.due_at);
              return (
                <li
                  key={card.id}
                  className="flex flex-col gap-3 rounded-2xl border-2 border-line bg-paper p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-line bg-white p-1">
                      <LessonIllustration
                        illustrationKey={card.illustration_key}
                        fallbackText={`${card.term} ${card.definition}`}
                        languageCode={card.language_code}
                        title={`Ilustrasi ${card.term}`}
                        className="block"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-ink-soft">
                          {languageMeta(card.language_code, card.language_name ?? undefined).label}
                        </span>
                        {card.part_of_speech ? (
                          <span className="text-[10px] font-bold text-ink-soft">
                            {card.part_of_speech}
                          </span>
                        ) : null}
                      </div>
                      <p
                        lang={card.language_code}
                        dir={card.text_direction}
                        className="mt-2 font-display text-2xl leading-tight font-extrabold text-ink"
                      >
                        {card.term}
                      </p>
                      {card.romanization ? (
                        <p className="text-xs font-bold text-grape-deep">
                          {card.romanization}
                        </p>
                      ) : null}
                      <p className="mt-1.5 text-sm leading-snug font-semibold text-ink-soft">
                        {card.definition}
                      </p>
                      {dueLabel ? (
                        <p className="mt-2 text-[11px] font-bold text-ink-soft">
                          Jadwal berikutnya {dueLabel}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    fullWidth
                    isDisabled={resumingId !== null}
                    onPress={() => handleResume(card)}
                    className="action-pop mt-auto min-h-11 rounded-xl border-2 border-line bg-white px-4 font-bold text-ink"
                  >
                    {resuming ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <PlayCircle className="size-4 text-grape" />
                    )}
                    {resuming ? "Mengaktifkan..." : "Aktifkan lagi"}
                  </Button>
                </li>
              );
            })}
          </ul>
          {summary.suspended_cards > suspended.length ? (
            <p className="mt-4 text-xs font-semibold text-ink-soft">
              Menampilkan {suspended.length} dari {summary.suspended_cards}{" "}
              kartu ditunda.
            </p>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
  tint,
}: {
  icon: typeof Clock;
  label: string;
  value: React.ReactNode;
  hint: string;
  tint: string;
}) {
  return (
    <div className="clay-card flex items-center gap-3 rounded-[1.5rem] bg-white p-3.5 sm:p-4">
      <span
        className={cn(
          "flex size-10 shrink-0 -rotate-3 items-center justify-center rounded-2xl border-2 border-ink/10 shadow-[0_2px_0_0_rgba(31,27,78,0.12)]",
          tint,
        )}
      >
        <Icon className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] leading-tight font-extrabold tracking-[0.1em] text-ink-soft uppercase">
          {label}
        </p>
        <p className="mt-1 font-display text-2xl leading-none font-extrabold text-ink">
          {value}
        </p>
        <p className="mt-1 truncate text-[10px] leading-tight font-semibold text-ink-soft">
          {hint}
        </p>
      </div>
    </div>
  );
}

function ReviewSkeleton() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <span role="status" className="sr-only">
        Memuat kartu kosakata...
      </span>
      <Skeleton className="h-6 w-40 rounded-full" />
      <Skeleton className="mt-5 h-12 w-64 rounded-2xl" />
      <Skeleton className="mt-3 h-4 w-full max-w-xl rounded-lg" />
      <div className="mt-7 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-[1.5rem]" />
        ))}
      </div>
      <div className="clay-card mt-6 overflow-hidden rounded-[2.25rem] bg-white">
        <Skeleton className="h-56 rounded-none sm:h-64" />
        <div className="p-5 sm:p-8">
          <Skeleton className="mx-auto h-4 w-2/3 rounded-lg" />
          <Skeleton className="mx-auto mt-5 h-13 w-56 rounded-2xl" />
        </div>
      </div>
    </main>
  );
}
