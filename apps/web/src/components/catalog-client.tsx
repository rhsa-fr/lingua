"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Clock,
  Compass,
  Languages,
  LayoutGrid,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import NumberFlow from "@number-flow/react";
import { Button, Skeleton } from "@heroui/react";
import { ButtonLink } from "@/components/button-link";
import { CourseCard } from "@/components/course-card";
import { useSession } from "@/components/session-provider";
import {
  CourseGridSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/states";
import { courses, describeError, languages } from "@/lib/api";
import { languageMeta } from "@/lib/format";
import type { CourseView, LanguageView } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CatalogState {
  key: string;
  languages: LanguageView[];
  courses: CourseView[];
  error?: string;
}

const SUMMARY_TILES = [
  {
    key: "languages",
    icon: Languages,
    label: "bahasa",
    bg: "bg-grape-soft",
    number: "text-grape",
    bar: "bg-grape",
    iconColor: "text-grape",
  },
  {
    key: "courses",
    icon: BookOpen,
    label: "kursus terbit",
    bg: "bg-[#fff8e1]",
    number: "text-[#b45309]",
    bar: "bg-[#f59e0b]",
    iconColor: "text-[#b45309]",
  },
  {
    key: "lessons",
    icon: ListChecks,
    label: "pelajaran",
    bg: "bg-sky-soft",
    number: "text-[#075985]",
    bar: "bg-[#0ea5e9]",
    iconColor: "text-[#075985]",
  },
  {
    key: "minutes",
    icon: Clock,
    label: "estimasi menit",
    bg: "bg-[#effdf3]",
    number: "text-[#166534]",
    bar: "bg-[#22c55e]",
    iconColor: "text-[#166534]",
  },
] as const;

export function CatalogClient() {
  const { accessToken, ready } = useSession();
  const [state, setState] = useState<CatalogState | null>(null);
  const [activeLanguage, setActiveLanguage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const requestKey = `${ready ? "ready" : "idle"}:${accessToken ?? "guest"}:${reloadKey}`;

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    Promise.all([languages(), courses(null, accessToken)]).then(
      ([languagePage, coursePage]) => {
        if (cancelled) return;
        setState({
          key: requestKey,
          languages: languagePage.items,
          courses: coursePage.items,
        });
      },
      (caught) => {
        if (cancelled) return;
        setState({
          key: requestKey,
          languages: [],
          courses: [],
          error: describeError(caught),
        });
      },
    );

    return () => {
      cancelled = true;
    };
  }, [ready, accessToken, requestKey]);

  const current = state?.key === requestKey ? state : null;

  const languageById = useMemo(
    () =>
      new Map(
        (current?.languages ?? []).map((language) => [
          language.id,
          language,
        ]),
      ),
    [current],
  );

  const countByLanguage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const course of current?.courses ?? []) {
      counts.set(course.language_id, (counts.get(course.language_id) ?? 0) + 1);
    }
    return counts;
  }, [current]);

  const allCourses = current?.courses ?? [];
  const visibleCourses = activeLanguage
    ? allCourses.filter((course) => course.language_id === activeLanguage)
    : allCourses;
  const activeLanguageView = activeLanguage
    ? (languageById.get(activeLanguage) ?? null)
    : null;

  const summaryValues: Record<(typeof SUMMARY_TILES)[number]["key"], number> = {
    languages: current?.languages.length ?? 0,
    courses: allCourses.length,
    lessons: allCourses.reduce((sum, course) => sum + course.lesson_count, 0),
    minutes: allCourses.reduce(
      (sum, course) => sum + (course.estimated_minutes ?? 0),
      0,
    ),
  };

  const visibleLessons = visibleCourses.reduce(
    (sum, course) => sum + course.lesson_count,
    0,
  );

  const gridClass =
    visibleCourses.length >= 3
      ? "grid gap-6 md:grid-cols-2 lg:grid-cols-3"
      : "grid gap-6 md:grid-cols-2";

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 md:px-8 md:py-14">
      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink-soft shadow-[0_3px_0_0_#e6e1f9]">
              <LayoutGrid className="size-3.5 text-grape" />
              Katalog kursus
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/60 px-3 py-1.5 text-[11px] font-extrabold text-ink">
              <ShieldCheck className="size-3.5" />
              Progres tersimpan aman
            </span>
          </div>
          <h1 className="mt-4 font-display text-5xl leading-[0.95] font-extrabold tracking-[-0.02em] text-ink sm:text-6xl">
            Pilih bahasa,{" "}
            <span className="text-grape">mulai petualangan.</span>
          </h1>
          <p className="mt-4 max-w-lg text-pretty leading-relaxed text-ink-soft">
            Pilih bahasa yang bikin kamu penasaran, lalu mulai kursus pertamamu.
            Pelajarannya singkat dan progresnya tercatat.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ButtonLink
            href="/dashboard"
            variant="secondary"
            className="rounded-2xl border-2 border-line bg-white px-5 text-ink"
          >
            <Compass className="size-4 text-grape" />
            Progres saya
            <ArrowUpRight className="size-4" />
          </ButtonLink>
        </div>
      </div>

      <dl className="clay-card relative mt-8 grid overflow-hidden rounded-[2rem] border-2 border-ink/10 bg-white sm:grid-cols-[auto_1fr]">
        <div className="relative flex items-center gap-3 overflow-hidden bg-ink px-5 py-4 text-white sm:flex-col sm:justify-center sm:gap-2.5 sm:px-7 sm:py-6">
          <div
            aria-hidden="true"
            className="bg-dot-grid pointer-events-none absolute inset-0 text-white/10"
          />
          <span className="relative flex size-10 shrink-0 -rotate-6 items-center justify-center rounded-2xl bg-lime text-ink shadow-[0_3px_0_0_#86ad13] sm:size-12">
            <Ticket className="size-5 sm:size-6" />
          </span>
          <div className="relative sm:text-center">
            <p className="font-display text-xl leading-none font-extrabold sm:text-2xl">
              Peta katalog
            </p>
            <p className="mt-1.5 text-[10px] font-extrabold tracking-[0.14em] text-lime uppercase">
              Data terbaru dari Lingua
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4">
          {SUMMARY_TILES.map((tile, index) => {
            const Icon = tile.icon;
            return (
              <div
                key={tile.key}
                className={cn(
                  "relative flex flex-col justify-between overflow-hidden px-4 py-4 sm:px-5",
                  tile.bg,
                  index % 2 === 1 && "border-l-2 border-dashed border-ink/10",
                  index >= 2 && "border-t-2 border-dashed border-ink/10",
                  index >= 1 &&
                    "sm:border-l-2 sm:border-dashed sm:border-ink/10",
                  index >= 2 && "sm:border-t-0",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-[10px] leading-tight font-extrabold tracking-[0.12em] text-ink-soft uppercase sm:text-[11px]">
                    {tile.label}
                  </dt>
                  <span
                    className={cn(
                      "flex size-8 shrink-0 rotate-6 items-center justify-center rounded-xl border-2 border-ink/10 bg-white/80 shadow-[0_2px_0_0_rgba(31,27,78,0.12)]",
                      tile.iconColor,
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                </div>
                <dd
                  className={cn(
                    "mt-4 font-display text-4xl leading-none font-extrabold sm:text-5xl",
                    tile.number,
                  )}
                >
                  {current ? (
                    <NumberFlow
                      value={summaryValues[tile.key]}
                      locales="id-ID"
                    />
                  ) : (
                    <Skeleton className="h-9 w-14 rounded-lg" />
                  )}
                </dd>
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-2.5 h-1.5 w-8 rounded-full",
                    tile.bar,
                  )}
                />
              </div>
            );
          })}
        </div>
      </dl>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        {!current ? (
          <div className="flex flex-wrap gap-2.5">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-12 w-32 rounded-2xl" />
            ))}
          </div>
        ) : current.languages.length > 0 ? (
          <div
            role="group"
            aria-label="Filter bahasa"
            className="flex flex-wrap gap-2.5"
          >
            <button
              type="button"
              aria-pressed={activeLanguage === null}
              onClick={() => setActiveLanguage(null)}
              className={cn(
                "inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 px-4 text-sm font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30",
                activeLanguage === null
                  ? "border-grape-deep bg-grape text-white shadow-[0_4px_0_0_#312e81]"
                  : "border-line bg-white text-ink shadow-[0_4px_0_0_#e6e1f9] hover:-translate-y-0.5 hover:border-grape/30 active:translate-y-1 active:shadow-none",
              )}
            >
              Semua
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-extrabold",
                  activeLanguage === null
                    ? "bg-white/15 text-lime"
                    : "bg-grape-soft text-grape-deep",
                )}
              >
                {allCourses.length}
              </span>
            </button>
            {current.languages.map((language) => {
              const active = activeLanguage === language.id;
              const meta = languageMeta(language.code);
              const count = countByLanguage.get(language.id) ?? 0;
              return (
                <button
                  key={language.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveLanguage(language.id)}
                  className={cn(
                    "inline-flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-4 text-sm font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30",
                    active
                      ? "border-grape-deep bg-grape text-white shadow-[0_4px_0_0_#312e81]"
                      : "border-line bg-white text-ink shadow-[0_4px_0_0_#e6e1f9] hover:-translate-y-0.5 hover:border-grape/30 active:translate-y-1 active:shadow-none",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 items-center justify-center rounded-lg font-display text-base font-extrabold",
                      active
                        ? "bg-white/15 text-white"
                        : "bg-grape-soft text-grape",
                    )}
                  >
                    {meta.glyph}
                  </span>
                  <span dir={language.text_direction}>
                    {language.name_native}
                  </span>
                  <span
                    className={cn(
                      "hidden text-xs font-semibold sm:inline",
                      active ? "text-white/75" : "text-ink-soft",
                    )}
                  >
                    · {language.name_en}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-extrabold",
                      active
                        ? "bg-white/15 text-lime"
                        : "bg-grape-soft text-grape-deep",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <span />
        )}

        {current && !current.error ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-grape-soft px-3.5 py-1.5 text-xs font-bold text-grape-deep">
            <BookOpen className="size-3.5" />
            {visibleCourses.length} kursus tersedia · {visibleLessons} pelajaran
          </span>
        ) : null}
      </div>

      {activeLanguageView ? (
        <div className="clay-card mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[1.6rem] bg-white p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <span
              aria-hidden="true"
              className={cn(
                "flex size-13 shrink-0 items-center justify-center rounded-2xl border-2 border-white font-display text-3xl leading-none font-extrabold shadow-[0_4px_0_0_rgba(31,27,78,0.1)]",
                languageMeta(activeLanguageView.code).cover,
              )}
            >
              <span className={languageMeta(activeLanguageView.code).glyphText}>
                {languageMeta(activeLanguageView.code).glyph}
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="font-display text-2xl leading-none font-extrabold text-ink">
                  {activeLanguageView.name_native}
                </p>
                <span className="rounded-full bg-grape-soft px-2.5 py-0.5 text-[11px] font-extrabold text-grape-deep">
                  {languageMeta(activeLanguageView.code).label}
                </span>
                <span className="rounded-full bg-paper px-2.5 py-0.5 text-[11px] font-bold text-ink-soft">
                  {activeLanguageView.text_direction.toLowerCase() === "rtl"
                    ? "Tulisan kanan ke kiri"
                    : "Tulisan kiri ke kanan"}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-ink-soft">
                Menampilkan kursus Bahasa {activeLanguageView.name_en} yang
                sudah terbit.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="action-pop min-h-11 shrink-0 rounded-2xl border-2 border-line bg-white px-4 font-bold text-ink"
            onPress={() => setActiveLanguage(null)}
          >
            <RefreshCw className="size-4" />
            Tampilkan semua
          </Button>
        </div>
      ) : null}

      <div className="mt-8">
        {current?.error ? (
          <ErrorState
            message={current.error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        ) : !current ? (
          <CourseGridSkeleton count={3} />
        ) : visibleCourses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Belum ada kursus untuk pilihan ini"
            description="Coba pilih bahasa lain atau kembali ke semua kursus yang tersedia."
            action={
              activeLanguage ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="action-pop min-h-11 rounded-2xl border-2 border-line bg-white px-5 font-bold text-ink"
                  onPress={() => setActiveLanguage(null)}
                >
                  Lihat semua kursus
                </Button>
              ) : (
                <Link
                  href="/dashboard"
                  className="font-bold text-grape underline-offset-4 hover:underline"
                >
                  Buka progres saya
                </Link>
              )
            }
          />
        ) : (
          <div className={gridClass}>
            {visibleCourses.map((course, index) => {
              const language = languageById.get(course.language_id);
              return (
                <CourseCard
                  key={course.id}
                  course={course}
                  languageCode={language?.code}
                  languageName={
                    language ? `Bahasa ${language.name_en}` : undefined
                  }
                  className="animate-rise"
                  style={{ animationDelay: `${index * 80}ms` }}
                />
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
