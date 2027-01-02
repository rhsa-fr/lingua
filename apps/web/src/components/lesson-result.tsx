"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  Layers,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button, ProgressBar } from "@heroui/react";
import { ButtonLink } from "@/components/button-link";
import { isAnswered } from "@/components/exercise-inputs";
import { LessonIllustration } from "@/components/illustration";
import { percentFromBasisPoints } from "@/lib/format";
import type {
  AnswerInput,
  AttemptResultView,
  ExerciseResultView,
  ExerciseView,
  LessonView,
  PairAnswer,
} from "@/lib/types";
import { cn } from "@/lib/utils";

function feedbackLabel(feedback: string | undefined): string {
  switch (feedback) {
    case "correct":
      return "Benar";
    case "partial":
      return "Sebagian benar";
    case "recorded":
      return "Tercatat";
    case "incorrect":
      return "Salah";
    default:
      return "Dinilai";
  }
}

function tokenLabels(exercise: ExerciseView, ids: string[]): string {
  const labels = new Map(exercise.tokens.map((token) => [token.id, token.label]));
  return ids.map((id) => labels.get(id) ?? id).join(" ");
}

function pairLabels(exercise: ExerciseView, pairs: PairAnswer[]): string {
  const left = new Map(
    exercise.pairs_left.map((item) => [item.id, item.label]),
  );
  const right = new Map(
    exercise.pairs_right.map((item) => [item.id, item.label]),
  );
  return pairs
    .map(
      (pair) =>
        `${left.get(pair.left_id) ?? pair.left_id} → ${
          right.get(pair.right_id) ?? pair.right_id
        }`,
    )
    .join(", ");
}

function describeAnswer(
  exercise: ExerciseView,
  answer: AnswerInput | undefined,
): string | null {
  if (!answer) return null;
  if (answer.selected_option_id) {
    return (
      exercise.options.find((option) => option.id === answer.selected_option_id)
        ?.label ?? null
    );
  }
  if (answer.text && answer.text.trim().length > 0) {
    return answer.text.trim();
  }
  if (answer.tokens && answer.tokens.length > 0) {
    return tokenLabels(exercise, answer.tokens);
  }
  if (answer.pairs && answer.pairs.length > 0) {
    return pairLabels(exercise, answer.pairs);
  }
  return null;
}

function describeCorrectAnswer(
  exercise: ExerciseView,
  result: ExerciseResultView | undefined,
): string | null {
  if (!result) return null;
  if (result.correct_option_id) {
    return (
      exercise.options.find(
        (option) => option.id === result.correct_option_id,
      )?.label ?? null
    );
  }
  if (result.correct_tokens.length > 0) {
    return tokenLabels(exercise, result.correct_tokens);
  }
  if (result.correct_pairs.length > 0) {
    return pairLabels(exercise, result.correct_pairs);
  }
  return null;
}

export function LessonResultView({
  lesson,
  outcome,
  answers,
  onRetry,
}: {
  lesson: LessonView;
  outcome: AttemptResultView;
  answers: Record<string, AnswerInput>;
  onRetry: () => void;
}) {
  const percent = Math.round(outcome.score_basis_points / 100);
  const resultByExercise = new Map<string, ExerciseResultView>(
    outcome.exercises.map((item) => [item.exercise_id, item]),
  );
  const enrollment = outcome.enrollment;
  const enrollmentPercent = enrollment
    ? percentFromBasisPoints(enrollment.progress_basis_points)
    : null;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <Link
        href={`/course/${lesson.course_id}`}
        className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink-soft transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
      >
        <ArrowLeft className="size-4" />
        Kembali ke kursus
      </Link>

      <section
        aria-labelledby="result-heading"
        className="clay-card relative mt-5 overflow-hidden rounded-[2.5rem] bg-grape p-5 text-white sm:p-10"
      >
        <div className="bg-dot-grid-lg pointer-events-none absolute inset-0 text-white/10" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 size-56 rounded-full bg-sun sm:-top-20 sm:-right-14 sm:size-60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-12 size-60 rounded-full bg-lime/25"
        />

        <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div>
            <div
              className={cn(
                "-rotate-2 inline-flex items-center gap-2 rounded-xl border-[3px] border-dashed px-4 py-1.5 shadow-[0_4px_0_0_rgba(0,0,0,0.18)]",
                outcome.passed
                  ? "border-lime bg-lime/10 text-lime"
                  : "border-[#ffb4a0] bg-[#ffb4a0]/10 text-[#ffe1d7]",
              )}
            >
              <Award className="size-5" />
              <span className="font-display text-xl leading-none font-extrabold tracking-[0.08em] uppercase">
                {outcome.passed ? "Lulus" : "Belum lulus"}
              </span>
            </div>
            <p className="mt-5 text-sm font-bold text-white/70">
              {lesson.title}
            </p>
            <h1
              id="result-heading"
              className="mt-1 font-display text-4xl leading-[0.95] font-extrabold tracking-[-0.02em] sm:text-5xl"
            >
              {outcome.passed ? "Pelajaran selesai!" : "Hampir sampai!"}
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/80">
              {outcome.passed
                ? `Kamu menjawab ${outcome.correct_count} dari ${outcome.total_exercises} soal dengan benar. Kamu dapat +${outcome.xp_earned} poin.`
                : `Kamu menjawab ${outcome.correct_count} dari ${outcome.total_exercises} soal dengan benar. Butuh skor minimal 70% untuk menyelesaikan pelajaran ini. Kamu tetap dapat +${outcome.xp_earned} poin.`}
            </p>
            <div className="mt-5 inline-flex max-w-md items-center gap-3 rounded-2xl border-2 border-white/15 bg-white/10 p-2 pr-4">
              <span className="w-20 shrink-0 overflow-hidden rounded-xl bg-white/90 p-1">
                <LessonIllustration
                  illustrationKey={outcome.passed ? "thank-you" : "please"}
                  decorative
                  className="block"
                />
              </span>
              <p className="text-xs leading-relaxed font-bold text-white/85">
                {outcome.passed
                  ? "Kerja bagus! Kosakata pelajaran ini sudah masuk daftar ulangan."
                  : "Tidak masalah, coba lagi. Progres dan poinmu tetap tersimpan."}
              </p>
            </div>
          </div>

          <div className="relative mx-auto mt-2 flex flex-col items-center lg:mx-0 lg:mt-0">
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 rounded-full border-2 border-dashed border-white/35"
              />
              <div className="animate-pop flex size-36 rotate-2 flex-col items-center justify-center rounded-full border-4 border-white bg-white text-ink shadow-[0_8px_0_0_rgba(31,27,78,0.25)] sm:size-44">
                <span className="font-display text-6xl leading-none font-extrabold sm:text-7xl">
                  {percent}%
                </span>
                <span className="mt-1 text-xs font-bold text-ink-soft">
                  Skor kamu
                </span>
              </div>
            </div>
            <span className="relative z-10 -mt-3 inline-flex -rotate-2 items-center gap-1.5 rounded-lg border-2 border-ink/10 bg-sun px-3 py-1 text-[11px] font-extrabold text-ink shadow-[0_3px_0_0_#d9a300]">
              <CheckCircle2 className="size-3.5" />
              {outcome.correct_count}/{outcome.total_exercises} benar
            </span>
          </div>
        </div>

        <div className="relative mt-8 grid gap-4 border-t-2 border-white/15 pt-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-stretch">
          <div className="clay-card relative overflow-hidden rounded-[1.75rem] border-2 border-ink/10 bg-lime p-5 text-ink">
            <div
              aria-hidden="true"
              className="bg-dot-grid pointer-events-none absolute inset-0 text-ink/10"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -bottom-10 size-28 rounded-full bg-white/35"
            />
            <span
              aria-hidden="true"
              className="absolute top-1/2 -left-2.5 size-5 -translate-y-1/2 rounded-full bg-grape"
            />
            <span
              aria-hidden="true"
              className="absolute top-1/2 -right-2.5 size-5 -translate-y-1/2 rounded-full bg-grape"
            />
            <p className="relative inline-flex items-center gap-2 rounded-lg border-2 border-ink/10 bg-white/70 px-2.5 py-1 text-[10px] font-extrabold tracking-[0.12em] text-ink/75 uppercase">
              <Sparkles className="size-3.5" />
              Poin didapat
            </p>
            <p className="relative mt-3 font-display text-6xl leading-none font-extrabold sm:text-7xl">
              +{outcome.xp_earned}
            </p>
            <p className="relative mt-2 max-w-52 text-xs leading-relaxed font-bold text-ink/65">
              Langsung tercatat setelah jawabanmu diperiksa.
            </p>
          </div>

          <dl className="flex flex-col justify-center rounded-[1.75rem] border-2 border-white/15 bg-white/10 px-4 py-2 sm:px-5">
            {[
              {
                icon: Layers,
                label: "Total poin",
                hint: `Level ${outcome.level}`,
                value: outcome.total_xp.toLocaleString("id-ID"),
              },
              {
                icon: CheckCircle2,
                label: "Jawaban benar",
                hint: `Dari ${outcome.total_exercises} soal`,
                value: `${outcome.correct_count}/${outcome.total_exercises}`,
              },
              {
                icon: Flame,
                label: "Hari beruntun",
                hint: `Terpanjang ${outcome.longest_streak_days} hari beruntun`,
                value: `${outcome.current_streak_days} hari`,
              },
            ].map((stat, index) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className={cn(
                    "flex flex-1 items-center gap-3 py-2.5",
                    index > 0 && "border-t-2 border-dashed border-white/15",
                  )}
                >
                  <span className="flex size-9 shrink-0 -rotate-3 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-sun">
                    <Icon className="size-4.5" />
                  </span>
                  <dt className="min-w-0 flex-1">
                    <span className="block text-[10px] leading-none font-extrabold tracking-[0.12em] text-white/65 uppercase">
                      {stat.label}
                    </span>
                    <span className="mt-1.5 block text-[11px] leading-none font-semibold text-white/55">
                      {stat.hint}
                    </span>
                  </dt>
                  <dd className="shrink-0 font-display text-2xl leading-none font-extrabold text-white">
                    {stat.value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>

        {enrollment ? (
          <div className="relative mt-5 rounded-2xl border-2 border-white/15 bg-white/10 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold">
              <span className="text-white/80">
                Progres {enrollment.course_title}
              </span>
              <span>
                {enrollment.completed_lessons} dari {enrollment.total_lessons}{" "}
                pelajaran · {enrollmentPercent}%
              </span>
            </div>
            <ProgressBar
              value={enrollmentPercent ?? 0}
              aria-label={`Progres ${enrollment.course_title}`}
              className="mt-3"
            >
              <ProgressBar.Track className="h-3 rounded-full bg-white/15">
                <ProgressBar.Fill className="rounded-full bg-lime" />
              </ProgressBar.Track>
            </ProgressBar>
          </div>
        ) : null}

        <div className="relative mt-7 flex flex-wrap gap-3">
          <Button
            type="button"
            onPress={onRetry}
            className="action-pop min-h-12 rounded-2xl border-2 border-white/60 bg-white/10 px-5 font-bold text-white transition-colors hover:bg-white/20"
            style={{ ["--action-edge" as string]: "rgba(0,0,0,0.28)" }}
          >
            <RotateCcw className="size-4" />
            Ulangi
          </Button>
          <ButtonLink
            href={`/course/${lesson.course_id}`}
            size="lg"
            tone="lime"
            className="rounded-2xl bg-lime px-5 text-base text-ink hover:bg-[#d6f77a]"
          >
            Kembali ke kursus
            <ArrowRight className="size-5" />
          </ButtonLink>
          {outcome.passed ? (
            <>
              <ButtonLink
                href="/review"
                size="lg"
                variant="secondary"
                className="rounded-2xl border-2 border-white/50 bg-white/10 px-5 text-sm text-white hover:bg-white/15"
              >
                Ulangi kosakata
              </ButtonLink>
              <Link
                href="/dashboard"
                className="inline-flex min-h-12 items-center rounded-2xl border-2 border-white/50 px-5 text-sm font-bold text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
              >
                Lihat progres
              </Link>
            </>
          ) : null}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="review-heading">
        <h2
          id="review-heading"
          className="font-display text-3xl leading-none font-extrabold text-ink sm:text-4xl"
        >
          Pembahasan jawaban
        </h2>
        <p className="mt-2 text-sm font-medium text-ink-soft">
          Periksa setiap soal sebelum mengulangi pelajaran.
        </p>

        <ol className="mt-5 space-y-3.5">
          {lesson.exercises.map((exercise, exerciseIndex) => {
            const item = resultByExercise.get(exercise.id);
            const correct = item?.is_correct ?? false;
            const answer = answers[exercise.id];
            const answered = isAnswered(answer);
            const answerText = describeAnswer(exercise, answer);
            const correctText = describeCorrectAnswer(exercise, item);
            const partial =
              !correct && item?.feedback === "partial"
                ? item.awarded_percent
                : null;

            return (
              <li
                key={exercise.id}
                className="clay-card rounded-[1.75rem] bg-white p-5"
              >
                <div className="flex items-start gap-4">
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-2xl border-2",
                      correct
                        ? "border-[#c9f5d3] bg-[#effdf3] text-[#15803d]"
                        : "border-[#ffd6cf] bg-[#fff3f1] text-coral-deep",
                    )}
                  >
                    {correct ? (
                      <CheckCircle2 className="size-5" />
                    ) : (
                      <XCircle className="size-5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span className="text-xs font-bold text-ink-soft">
                        Soal {exerciseIndex + 1}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-bold",
                          correct
                            ? "bg-[#dcfce7] text-[#166534]"
                            : "bg-[#ffe4e6] text-[#be123c]",
                        )}
                      >
                        {feedbackLabel(item?.feedback)}
                        {partial !== null ? ` · ${partial}%` : ""}
                      </span>
                    </div>
                    <p className="mt-2 text-pretty font-bold leading-snug text-ink">
                      {exercise.prompt}
                    </p>
                    <div className="mt-3 space-y-2 text-sm leading-relaxed">
                      {answered && answerText ? (
                        <p className="rounded-xl bg-paper px-3.5 py-2 text-ink-soft">
                          Jawabanmu:{" "}
                          <span dir="auto" className="font-semibold text-ink">
                            {answerText}
                          </span>
                        </p>
                      ) : (
                        <p className="rounded-xl bg-paper px-3.5 py-2 text-ink-soft italic">
                          Tidak dijawab.
                        </p>
                      )}
                      {!correct && correctText ? (
                        <p className="rounded-xl bg-[#effdf3] px-3.5 py-2 text-ink-soft">
                          Jawaban benar:{" "}
                          <span dir="auto" className="font-semibold text-[#15803d]">
                            {correctText}
                          </span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}
