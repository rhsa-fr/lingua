"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Languages,
  Layers,
  LogIn,
  Play,
  Sparkles,
} from "lucide-react";
import { Button, ProgressBar, Skeleton } from "@heroui/react";
import { toast } from "sonner";
import { ButtonLink } from "@/components/button-link";
import { Notice } from "@/components/notice";
import { useSession } from "@/components/session-provider";
import { EmptyState, ErrorState } from "@/components/states";
import { courseDetail, describeError, enroll, languages } from "@/lib/api";
import { languageMeta, percentFromBasisPoints } from "@/lib/format";
import type { CourseDetailView } from "@/lib/types";
import { cn } from "@/lib/utils";

interface DetailState {
  key: string;
  data?: CourseDetailView;
  languageCode?: string;
  languageName?: string;
  error?: string;
}

export function CourseDetailClient({ courseId }: { courseId: string }) {
  const { accessToken, ready } = useSession();
  const [state, setState] = useState<DetailState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<{
    key: string;
    message: string;
  } | null>(null);

  const requestKey = `${ready ? "ready" : "idle"}:${courseId}:${accessToken ?? "guest"}:${reloadKey}`;

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    Promise.all([
      courseDetail(courseId, accessToken),
      languages().catch(() => null),
    ]).then(
      ([data, languagePage]) => {
        if (cancelled) return;
        const language = languagePage?.items.find(
          (item) => item.id === data.course.language_id,
        );
        setState({
          key: requestKey,
          data,
          languageCode: language?.code,
          languageName: language ? `Bahasa ${language.name_en}` : undefined,
        });
      },
      (caught) => {
        if (!cancelled) {
          setState({ key: requestKey, error: describeError(caught) });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [ready, courseId, accessToken, requestKey]);

  const current = state?.key === requestKey ? state : null;
  const currentEnrollError =
    enrollError?.key === requestKey ? enrollError.message : null;

  const nextLesson = useMemo(() => {
    if (!current?.data) return null;
    const lessons = current.data.units.flatMap((unit) => unit.lessons);
    return lessons.find((lesson) => !lesson.completed) ?? lessons[0] ?? null;
  }, [current]);

  async function handleEnroll() {
    if (!accessToken || enrolling || !current?.data) return;
    setEnrolling(true);
    setEnrollError(null);
    try {
      await enroll(courseId, accessToken);
      setState((previous) => {
        if (!previous || previous.key !== requestKey || !previous.data) {
          return previous;
        }
        return {
          ...previous,
          data: {
            ...previous.data,
            course: { ...previous.data.course, enrolled: true },
          },
        };
      });
      toast.success("Kursus berhasil diikuti. Selamat belajar!");
    } catch (caught) {
      setEnrollError({ key: requestKey, message: describeError(caught) });
    } finally {
      setEnrolling(false);
    }
  }

  if (!ready || !current) {
    return <CourseSkeleton />;
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <Link
        href="/catalog"
        className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink-soft transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
      >
        <ArrowLeft className="size-4" />
        Kembali ke katalog
      </Link>

      {current.error || !current.data ? (
        <div className="mt-6">
          <ErrorState
            title="Tidak bisa memuat kursus"
            message={current.error ?? "Data kursus tidak tersedia."}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      ) : (
        <CourseBody
          detail={current.data}
          languageCode={current.languageCode}
          languageName={current.languageName}
          signedIn={Boolean(accessToken)}
          enrolling={enrolling}
          enrollError={currentEnrollError}
          nextLessonId={nextLesson?.id ?? null}
          onEnroll={handleEnroll}
        />
      )}
    </main>
  );
}

function CourseBody({
  detail,
  languageCode,
  languageName,
  signedIn,
  enrolling,
  enrollError,
  nextLessonId,
  onEnroll,
}: {
  detail: CourseDetailView;
  languageCode?: string;
  languageName?: string;
  signedIn: boolean;
  enrolling: boolean;
  enrollError: string | null;
  nextLessonId: string | null;
  onEnroll: () => void;
}) {
  const { course, units } = detail;
  const percent = percentFromBasisPoints(course.progress_basis_points);
  const meta = languageMeta(languageCode, languageName);
  const totalLessons = units.reduce(
    (sum, unit) => sum + unit.lessons.length,
    0,
  );
  const totalMinutes =
    course.estimated_minutes ??
    units.reduce(
      (sum, unit) =>
        sum +
        unit.lessons.reduce(
          (lessonSum, lesson) => lessonSum + lesson.estimated_minutes,
          0,
        ),
      0,
    );

  return (
    <>
      <section
        className={cn(
          "clay-card relative mt-5 overflow-hidden rounded-[2.25rem] p-5 sm:p-8 md:p-10",
          meta.cover,
        )}
      >
        <div
          aria-hidden="true"
          className="bg-dot-grid-lg pointer-events-none absolute inset-0 text-current opacity-15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-white/35"
        />

        <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <span
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold",
                meta.chip,
              )}
            >
              {meta.label}
            </span>
            <h1 className="mt-4 font-display text-4xl leading-[0.95] font-extrabold tracking-[-0.02em] sm:text-6xl">
              {course.title}
            </h1>
            {course.subtitle ? (
              <p className="mt-3 text-base leading-relaxed font-semibold opacity-85 sm:text-lg">
                {course.subtitle}
              </p>
            ) : null}
            {course.description ? (
              <p className="mt-2 max-w-xl text-sm leading-relaxed opacity-75">
                {course.description}
              </p>
            ) : null}
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-bold sm:text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5">
                <Layers className="size-4" />
                {units.length} unit
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5">
                <BookOpen className="size-4" />
                {course.lesson_count} pelajaran
              </span>
              {totalMinutes > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5">
                  <Clock className="size-4" />
                  sekitar {totalMinutes} menit
                </span>
              ) : null}
              {course.enrolled && percent >= 100 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-ink">
                  <CheckCircle2 className="size-4" />
                  Kursus selesai
                </span>
              ) : null}
            </div>
          </div>

          <div
            aria-hidden="true"
            className="mx-auto hidden size-44 shrink-0 rotate-3 items-center justify-center rounded-[2.25rem] border-4 border-white/80 bg-white/55 font-display text-8xl leading-none font-extrabold shadow-[0_8px_0_0_rgba(31,27,78,0.12)] lg:flex"
          >
            <span className={meta.glyphText}>{meta.glyph}</span>
          </div>
        </div>

        <div className="relative mt-8 rounded-[1.75rem] border-2 border-white/80 bg-white/90 p-4 shadow-[0_5px_0_0_rgba(31,27,78,0.1)] sm:p-5">
          {course.enrolled ? (
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0 flex-1 md:max-w-md">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold tracking-wide text-ink-soft uppercase">
                      Progres kursus
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-ink">
                      {course.completed_lessons} dari {course.lesson_count}{" "}
                      pelajaran selesai
                    </p>
                  </div>
                  <span className="font-display text-4xl leading-none font-extrabold text-ink">
                    {percent}%
                  </span>
                </div>
                <ProgressBar
                  value={percent}
                  aria-label={`Progres ${course.title}`}
                  className="mt-3"
                >
                  <ProgressBar.Track className="h-3.5 rounded-full bg-grape-soft">
                    <ProgressBar.Fill
                      className={cn("rounded-full", meta.progress)}
                    />
                  </ProgressBar.Track>
                </ProgressBar>
              </div>

              {nextLessonId ? (
                <ButtonLink
                  href={`/lesson/${nextLessonId}`}
                  size="lg"
                  className="shrink-0 rounded-2xl px-6 text-base"
                >
                  {course.completed_lessons > 0
                    ? "Lanjutkan belajar"
                    : "Mulai pelajaran pertama"}
                  <ArrowRight className="size-5" />
                </ButtonLink>
              ) : null}
            </div>
          ) : signedIn ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-2xl leading-tight font-bold text-ink">
                  Siap mulai belajar?
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Ikuti kursus ini dulu supaya jawaban dan progresmu tersimpan.
                </p>
              </div>
              <Button
                type="button"
                size="lg"
                isDisabled={enrolling}
                onPress={onEnroll}
                className="action-pop action-pop-grape min-h-12 shrink-0 rounded-2xl bg-grape px-6 text-base font-extrabold text-white"
              >
                {enrolling ? "Mendaftarkan..." : "Ikuti kursus"}
                <ArrowRight className="size-5" />
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-2xl leading-tight font-bold text-ink">
                  Masuk dulu, yuk.
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Masuk ke akunmu untuk mengikuti kursus dan menyimpan progres
                  belajar.
                </p>
              </div>
              <ButtonLink
                href="/login"
                size="lg"
                className="shrink-0 rounded-2xl px-6 text-base"
              >
                <LogIn className="size-5" />
                Masuk untuk ikut
              </ButtonLink>
            </div>
          )}
        </div>
      </section>

      {enrollError ? (
        <div className="mt-5">
          <Notice tone="danger" title="Gagal mengikuti kursus">
            {enrollError}
          </Notice>
        </div>
      ) : null}

      <section
        aria-label="Ringkasan kursus"
        className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-4"
      >
        {[
          {
            icon: Layers,
            label: "unit",
            value: `${units.length} unit`,
            tile: "bg-grape-soft text-grape border-grape/15",
          },
          {
            icon: BookOpen,
            label: "pelajaran",
            value: `${totalLessons} pelajaran`,
            tile: "bg-[#fff8e1] text-[#b45309] border-[#ffe29a]",
          },
          {
            icon: Clock,
            label: "estimasi waktu",
            value: totalMinutes > 0 ? `± ${totalMinutes} menit` : "Fleksibel",
            tile: "bg-sky-soft text-[#075985] border-[#bfe8ff]",
          },
          {
            icon: Languages,
            label: "bahasa",
            value: meta.label,
            tile: "bg-coral-soft text-coral-deep border-[#ffd2c4]",
          },
        ].map((fact) => {
          const Icon = fact.icon;
          return (
            <div
              key={fact.label}
              className="clay-card flex items-center gap-3 rounded-[1.5rem] bg-white p-3.5 sm:flex-col sm:items-start sm:gap-2.5 sm:p-4"
            >
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl border-2",
                  fact.tile,
                )}
              >
                <Icon className="size-4.5" />
              </span>
              <div>
                <p className="font-display text-xl leading-none font-extrabold text-ink">
                  {fact.value}
                </p>
                <p className="mt-1 text-[11px] font-bold text-ink-soft">
                  {fact.label}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="mt-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
              <Sparkles className="size-3.5 text-grape" />
              Materi kursus
            </span>
            <h2 className="mt-3 font-display text-3xl leading-none font-extrabold text-ink sm:text-4xl">
              Isi kursus
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-grape-soft px-3 py-1 text-xs font-bold text-grape-deep">
                <Layers className="size-3.5" />
                {units.length} unit
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-grape-soft px-3 py-1 text-xs font-bold text-grape-deep">
                <BookOpen className="size-3.5" />
                {totalLessons} pelajaran tersedia
              </span>
            </div>
          </div>
          <span
            className={cn(
              "inline-flex size-12 items-center justify-center rounded-2xl border-2 bg-white text-2xl shadow-[0_4px_0_0_#e6e1f9]",
              "border-line",
              meta.glyphText,
            )}
            aria-hidden="true"
          >
            {meta.glyph}
          </span>
        </div>

        {units.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Kursus ini belum punya unit"
            description="Materi akan muncul di sini setelah unit dan pelajaran diterbitkan."
          />
        ) : (
          <div className="space-y-6">
            {units.map((unit, unitIndex) => {
              const unitMinutes = unit.lessons.reduce(
                (sum, lesson) => sum + lesson.estimated_minutes,
                0,
              );
              return (
                <section
                  key={unit.id}
                  className="clay-card overflow-hidden rounded-[2rem] bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-line/70 bg-paper/60 px-5 py-4 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-grape/15 bg-grape-soft font-display text-base font-extrabold text-grape">
                        {String(unitIndex + 1).padStart(2, "0")}
                      </span>
                      <h3 className="truncate font-display text-2xl leading-none font-extrabold text-ink">
                        {unit.title}
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-soft">
                        <BookOpen className="size-3.5 text-grape" />
                        {unit.lessons.length} pelajaran
                      </span>
                      {unitMinutes > 0 ? (
                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-soft">
                          <Clock className="size-3.5 text-grape" />
                          {unitMinutes} menit
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {unit.lessons.length === 0 ? (
                    <p className="px-5 py-5 text-sm text-ink-soft sm:px-6">
                      Belum ada pelajaran terbit di unit ini.
                    </p>
                  ) : (
                    <ol className="divide-y-2 divide-line/60">
                      {unit.lessons.map((lesson, index) => {
                        const isNext =
                          !lesson.completed && lesson.id === nextLessonId;
                        return (
                          <li key={lesson.id}>
                            <Link
                              href={`/lesson/${lesson.id}`}
                              className={cn(
                                "group flex min-h-16 items-center gap-4 px-5 py-4 transition-colors hover:bg-paper/70 focus-visible:bg-paper/70 focus-visible:outline-none sm:px-6",
                                isNext && "bg-grape-soft/40",
                              )}
                            >
                              <span
                                className={cn(
                                  "flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 text-sm font-extrabold transition-transform duration-200 group-hover:scale-105",
                                  lesson.completed
                                    ? "border-lime-deep/30 bg-lime text-ink shadow-[0_3px_0_0_#86ad13]"
                                    : isNext
                                      ? "border-grape-deep bg-grape text-white shadow-[0_3px_0_0_#312e81]"
                                      : "border-line bg-white text-ink-soft shadow-[0_3px_0_0_#e6e1f9]",
                                )}
                              >
                                {lesson.completed ? (
                                  <CheckCircle2 className="size-5" />
                                ) : isNext ? (
                                  <Play className="size-4.5 fill-current" />
                                ) : (
                                  String(index + 1).padStart(2, "0")
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-base font-bold text-ink transition-colors group-hover:text-grape">
                                  {lesson.title}
                                </p>
                                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-soft">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="size-3.5 text-grape" />
                                    {lesson.estimated_minutes} menit
                                  </span>
                                  {isNext ? (
                                    <span className="rounded-full bg-grape px-2 py-0.5 text-[10px] font-extrabold text-lime sm:hidden">
                                      Berikutnya
                                    </span>
                                  ) : !lesson.completed ? (
                                    <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-bold text-ink-soft sm:hidden">
                                      Belum dimulai
                                    </span>
                                  ) : null}
                                </p>
                              </div>
                              {lesson.completed ? (
                                <span className="hidden shrink-0 rounded-full bg-[#dcfce7] px-3 py-1 text-xs font-bold text-[#166534] sm:inline-flex">
                                  Selesai
                                </span>
                              ) : isNext ? (
                                <span className="hidden shrink-0 rounded-full bg-grape-soft px-3 py-1 text-xs font-extrabold text-grape-deep sm:inline-flex">
                                  Berikutnya
                                </span>
                              ) : (
                                <span className="hidden shrink-0 rounded-full bg-paper px-3 py-1 text-xs font-bold text-ink-soft sm:inline-flex">
                                  Belum dimulai
                                </span>
                              )}
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper text-ink-soft transition-all duration-200 group-hover:bg-grape group-hover:text-white">
                                <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

function CourseSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <Skeleton className="h-6 w-40 rounded-full" />
      <div className="clay-card mt-5 rounded-[2.25rem] bg-white p-8">
        <Skeleton className="h-7 w-28 rounded-full" />
        <Skeleton className="mt-4 h-14 w-2/3 rounded-2xl" />
        <Skeleton className="mt-4 h-4 w-1/2 rounded-lg" />
        <Skeleton className="mt-4 h-4 w-3/4 rounded-lg" />
        <Skeleton className="mt-8 h-28 w-full rounded-3xl" />
      </div>
      <Skeleton className="mt-12 h-9 w-40 rounded-xl" />
      <div className="mt-6 space-y-5">
        <Skeleton className="h-48 rounded-[2rem]" />
        <Skeleton className="h-48 rounded-[2rem]" />
      </div>
    </main>
  );
}
