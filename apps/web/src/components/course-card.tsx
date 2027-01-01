import Link from "next/link";
import { ArrowUpRight, BookOpen, CheckCircle2, Clock, Play } from "lucide-react";
import { Card, ProgressBar } from "@heroui/react";
import { languageMeta, percentFromBasisPoints } from "@/lib/format";
import type { CourseView } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CourseCard({
  course,
  languageCode,
  languageName,
  className,
  style,
}: {
  course: CourseView;
  languageCode?: string;
  languageName?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const meta = languageMeta(languageCode, languageName);
  const percent = percentFromBasisPoints(course.progress_basis_points);

  return (
    <Link
      href={`/course/${course.id}`}
      style={style}
      className={cn(
        "group block h-full rounded-[1.9rem] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30",
        className,
      )}
    >
      <Card className="clay-card clay-hover h-full gap-0 overflow-hidden rounded-[1.9rem] p-0">
        <div
          className={cn(
            "relative h-36 shrink-0 overflow-hidden px-5 pt-5 sm:h-40",
            meta.cover,
          )}
        >
          <div
            aria-hidden="true"
            className="bg-dot-grid pointer-events-none absolute inset-0 text-current opacity-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -bottom-12 size-36 rounded-full bg-white/35"
          />
          <div className="relative flex items-start justify-between gap-3">
            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold backdrop-blur-sm",
                meta.chip,
              )}
            >
              {meta.label}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "font-display text-6xl leading-none font-extrabold transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 sm:text-7xl",
                meta.glyphText,
              )}
            >
              {meta.glyph}
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <h3 className="font-display text-[1.75rem] leading-[1.05] font-extrabold text-ink">
            {course.title}
          </h3>
          {course.subtitle ? (
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">
              {course.subtitle}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold text-ink-soft">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-grape-soft px-2.5 py-1">
              <BookOpen className="size-3.5 text-grape" />
              {course.lesson_count} pelajaran
            </span>
            {course.estimated_minutes ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-grape-soft px-2.5 py-1">
                <Clock className="size-3.5 text-grape" />
                {course.estimated_minutes} menit
              </span>
            ) : null}
            {course.enrolled ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1",
                  percent >= 100
                    ? "bg-lime text-ink"
                    : "bg-[#fff8e1] text-[#b45309]",
                )}
              >
                {percent >= 100 ? (
                  <CheckCircle2 className="size-3.5" />
                ) : (
                  <Play className="size-3.5" />
                )}
                {percent >= 100 ? "Selesai" : "Sedang berjalan"}
              </span>
            ) : null}
          </div>

          <div className="mt-auto pt-6">
            {course.enrolled ? (
              <div className="rounded-2xl bg-paper/80 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold text-ink-soft">
                  <span>{percent}% selesai</span>
                  <span>
                    {course.completed_lessons} dari {course.lesson_count}{" "}
                    pelajaran
                  </span>
                </div>
                <ProgressBar
                  value={percent}
                  aria-label={`Progres ${course.title}`}
                >
                  <ProgressBar.Track className="h-3 rounded-full bg-white">
                    <ProgressBar.Fill
                      className={cn("rounded-full", meta.progress)}
                    />
                  </ProgressBar.Track>
                </ProgressBar>
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-grape">
                  Buka kursus
                  <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>
            ) : (
              <span className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-ink px-4 text-sm font-bold text-white transition-colors duration-200 group-hover:bg-grape">
                Mulai kursus
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
}
