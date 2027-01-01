"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Clock,
  Globe2,
  ListChecks,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Button, Skeleton } from "@heroui/react";
import { courses, describeError, languages } from "@/lib/api";
import { languageMeta } from "@/lib/format";
import type { CourseView, LanguageView } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ShowcaseState {
  key: string;
  languages: LanguageView[];
  courses: CourseView[];
  error?: string;
}

function directionLabel(direction: string): string {
  return direction.toLowerCase() === "rtl" ? "RTL" : "LTR";
}

export function LanguageShowcase() {
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<ShowcaseState | null>(null);
  const requestKey = String(reloadKey);

  useEffect(() => {
    let cancelled = false;

    Promise.all([languages(), courses(null, null)]).then(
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
  }, [requestKey]);

  const current = state?.key === requestKey ? state : null;

  if (!current) {
    return (
      <div aria-hidden="true" className="grid gap-5 md:grid-cols-2">
        {[0, 1].map((item) => (
          <div key={item} className="clay-card rounded-[2rem] bg-white p-6">
            <div className="flex items-center gap-4">
              <Skeleton className="size-16 rounded-[1.3rem]" />
              <div className="flex-1">
                <Skeleton className="h-8 w-40 rounded-xl" />
                <Skeleton className="mt-2 h-4 w-28 rounded-lg" />
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <Skeleton className="h-8 w-28 rounded-full" />
              <Skeleton className="h-8 w-28 rounded-full" />
            </div>
            <Skeleton className="mt-5 h-11 w-full rounded-2xl" />
          </div>
        ))}
      </div>
    );
  }

  if (current.error) {
    return (
      <div
        role="alert"
        className="clay-card flex flex-col gap-3 rounded-[1.75rem] bg-[#fff3f1] p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="inline-flex items-center gap-2.5 text-sm font-semibold text-ink">
          <AlertCircle className="size-5 shrink-0 text-coral-deep" />
          Daftar bahasa belum bisa dimuat: {current.error}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="action-pop min-h-11 shrink-0 rounded-full border-2 border-line bg-white px-4 font-bold text-ink"
          onPress={() => setReloadKey((key) => key + 1)}
        >
          <RefreshCw className="size-4" />
          Coba lagi
        </Button>
      </div>
    );
  }

  if (current.languages.length === 0) {
    return (
      <div className="clay-card rounded-[1.75rem] bg-white p-8 text-center">
        <p className="font-display text-2xl font-extrabold text-ink">
          Belum ada bahasa yang terbit
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          Bahasa dan kursus baru akan muncul di sini setelah diterbitkan.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {current.languages.map((language, index) => {
        const meta = languageMeta(language.code);
        const displayName =
          meta.label !== "Bahasa"
            ? meta.label
            : `Bahasa ${language.name_en}`;
        const languageCourses = current.courses.filter(
          (course) => course.language_id === language.id,
        );
        const lessonTotal = languageCourses.reduce(
          (sum, course) => sum + course.lesson_count,
          0,
        );
        const minuteTotal = languageCourses.reduce(
          (sum, course) => sum + (course.estimated_minutes ?? 0),
          0,
        );

        return (
          <article
            key={language.id}
            className="clay-card clay-hover relative flex animate-rise flex-col overflow-hidden rounded-[2rem] bg-white p-5 sm:p-6"
            style={{ animationDelay: `${index * 90}ms` }}
          >
            <div
              aria-hidden="true"
              className="bg-dot-grid pointer-events-none absolute top-0 right-0 h-28 w-40 text-grape/10"
            />
            <div className="relative flex items-start gap-4">
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-16 shrink-0 items-center justify-center rounded-[1.3rem] border-2 border-white font-display text-4xl leading-none font-extrabold shadow-[0_4px_0_0_rgba(31,27,78,0.1)]",
                  meta.cover,
                )}
              >
                <span className={meta.glyphText}>{meta.glyph}</span>
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-grape-soft px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-grape-deep uppercase">
                    {language.code}
                  </span>
                  <span className="rounded-full bg-paper px-2.5 py-0.5 text-[11px] font-bold text-ink-soft">
                    {directionLabel(language.text_direction)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#effdf3] px-2.5 py-0.5 text-[11px] font-bold text-[#15803d]">
                    <Sparkles className="size-3" />
                    {languageCourses.length} kursus
                  </span>
                </div>
                <h3
                  dir={language.text_direction}
                  className="mt-2 font-display text-3xl leading-none font-extrabold text-ink"
                >
                  {language.name_native}
                </h3>
                <p className="mt-1 text-sm font-semibold text-ink-soft">
                  {displayName}
                </p>
              </div>
            </div>

            <div className="relative mt-5 flex flex-wrap gap-2 text-xs font-bold text-ink-soft">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5">
                <BookOpen className="size-3.5 text-grape" />
                {languageCourses.length} kursus terbit
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5">
                <ListChecks className="size-3.5 text-grape" />
                {lessonTotal} pelajaran
              </span>
              {minuteTotal > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5">
                  <Clock className="size-3.5 text-grape" />± {minuteTotal} menit
                </span>
              ) : null}
            </div>

            {languageCourses.length > 0 ? (
              <ul className="relative mt-4 grid gap-1.5">
                {languageCourses.slice(0, 2).map((course) => (
                  <li
                    key={course.id}
                    className="flex items-center gap-2 rounded-xl bg-paper/70 px-3 py-2 text-sm font-bold text-ink"
                  >
                    <Globe2 className="size-3.5 shrink-0 text-grape" />
                    <span className="truncate">{course.title}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="relative mt-4 rounded-xl bg-paper/70 px-3 py-2 text-sm font-medium text-ink-soft">
                Kursus untuk bahasa ini belum diterbitkan.
              </p>
            )}

            <div className="relative mt-5 flex items-center justify-between gap-3 border-t-2 border-line/70 pt-4">
              <span className="text-xs font-semibold text-ink-soft">
                Pilih kursus {language.name_native} di katalog.
              </span>
              <Link
                href="/catalog"
                className="action-pop inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-line bg-white px-3.5 text-sm font-extrabold text-ink transition-colors hover:bg-grape-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
              >
                Lihat katalog
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
