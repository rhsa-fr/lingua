"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Headphones,
  Info,
  Keyboard,
  Languages,
  Layers,
  ListChecks,
  LogIn,
  Mic,
  Puzzle,
  RotateCcw,
  Sparkles,
  TextCursorInput,
  TriangleAlert,
  UserPlus,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  Button,
  Input,
  Label,
  ProgressBar,
  Skeleton,
  TextField,
} from "@heroui/react";
import { toast } from "sonner";
import { ButtonLink } from "@/components/button-link";
import { Notice } from "@/components/notice";
import { useSession } from "@/components/session-provider";
import { EmptyState, ErrorState } from "@/components/states";
import {
  ApiError,
  courseDetail,
  describeError,
  enroll,
  lesson,
  submitAttempt,
} from "@/lib/api";
import { percentFromBasisPoints } from "@/lib/format";
import type {
  AnswerInput,
  AttemptResultView,
  ExerciseResultView,
  ExerciseView,
  LessonView,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const EXERCISE_META: Record<
  string,
  { label: string; instruction: string; icon: LucideIcon }
> = {
  multiple_choice: {
    label: "Pilihan ganda",
    instruction: "Pilih satu jawaban yang paling tepat.",
    icon: ListChecks,
  },
  type_answer: {
    label: "Isian singkat",
    instruction: "Tulis jawabanmu di kolom isian, lalu tekan Lanjut.",
    icon: Keyboard,
  },
  translate: {
    label: "Terjemahan",
    instruction: "Tulis terjemahan yang tepat untuk kalimat berikut.",
    icon: Languages,
  },
  fill_blank: {
    label: "Isi rumpang",
    instruction: "Lengkapi bagian kalimat yang kosong.",
    icon: TextCursorInput,
  },
  listen_select: {
    label: "Simak pilihan",
    instruction: "Pilih jawaban yang sesuai dengan materi.",
    icon: Headphones,
  },
  match_pairs: {
    label: "Cocokkan pasangan",
    instruction: "Pilih pasangan jawaban yang sesuai.",
    icon: Puzzle,
  },
  order_tokens: {
    label: "Susun kalimat",
    instruction: "Susun kalimat dengan urutan yang benar.",
    icon: ArrowDownUp,
  },
  speak_repeat: {
    label: "Ucapkan",
    instruction: "Latihan tutur ini dicatat dan belum dinilai otomatis.",
    icon: Mic,
  },
};

const FALLBACK_EXERCISE_META = {
  label: "Latihan",
  instruction: "Jawab pertanyaan berikut dengan baik.",
  icon: ListChecks,
};

function exerciseMeta(type: string) {
  return EXERCISE_META[type] ?? FALLBACK_EXERCISE_META;
}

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

function isAnswered(answer: AnswerInput | undefined): boolean {
  if (!answer) return false;
  if (answer.selected_option_id) return true;
  return Boolean(answer.text && answer.text.trim().length > 0);
}

function celebratePass() {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  import("canvas-confetti")
    .then(({ default: confetti }) => {
      confetti({
        particleCount: 110,
        spread: 78,
        startVelocity: 44,
        origin: { y: 0.62 },
        scalar: 0.9,
        colors: ["#4f46e5", "#c9f158", "#ffd43b", "#ff7a59", "#5cc8ff"],
        disableForReducedMotion: true,
      });
    })
    .catch(() => {
      // Celebration is purely decorative; ignore load failures.
    });
}

interface LessonLoadState {
  key: string;
  data?: LessonView;
  error?: string;
}

export function LessonClient({ lessonId }: { lessonId: string }) {
  const { accessToken, ready } = useSession();
  const [loaded, setLoaded] = useState<LessonLoadState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerInput>>({});
  const [result, setResult] = useState<AttemptResultView | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [enrolledState, setEnrolledState] = useState<{
    key: string;
    enrolled: boolean;
  } | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const loadKey = `${lessonId}:${reloadKey}`;

  useEffect(() => {
    let cancelled = false;

    lesson(lessonId).then(
      (value) => {
        if (cancelled) return;
        setLoaded({ key: loadKey, data: value });
        setIndex(0);
        setAnswers({});
        setResult(null);
        setSubmitError(null);
        setEnrollError(null);
      },
      (caught) => {
        if (cancelled) return;
        setLoaded({ key: loadKey, error: describeError(caught) });
      },
    );

    return () => {
      cancelled = true;
    };
  }, [lessonId, loadKey]);

  const current = loaded?.key === loadKey ? loaded : null;
  const data = current?.data ?? null;
  const error = current?.error ?? null;

  const enrollKey =
    ready && accessToken && data ? `${data.id}:${accessToken}` : null;
  const enrolled =
    enrollKey && enrolledState?.key === enrollKey
      ? enrolledState.enrolled
      : null;

  useEffect(() => {
    if (!enrollKey || !accessToken || !data) return;
    let cancelled = false;

    courseDetail(data.course_id, accessToken).then(
      (detail) => {
        if (!cancelled) {
          setEnrolledState({ key: enrollKey, enrolled: detail.course.enrolled });
        }
      },
      () => {
        // Enrollment state is a convenience hint; submission still validates
        // on the server and handles the conflict there.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [enrollKey, accessToken, data]);

  function setAnswer(exerciseId: string, answer: AnswerInput) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [exerciseId]: answer,
    }));
    setSubmitError(null);
  }

  function handleReset() {
    setIndex(0);
    setAnswers({});
    setResult(null);
    setSubmitError(null);
    setEnrollError(null);
  }

  async function handleEnroll() {
    if (!accessToken || !data || !enrollKey || enrolling) return;
    setEnrolling(true);
    setEnrollError(null);
    try {
      await enroll(data.course_id, accessToken);
      setEnrolledState({ key: enrollKey, enrolled: true });
      setSubmitError(null);
      toast.success("Kursus berhasil diikuti. Kamu siap mengerjakan latihan!");
    } catch (caught) {
      setEnrollError(describeError(caught));
    } finally {
      setEnrolling(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || submitting || result) return;
    const exercises = data.exercises;
    if (exercises.length === 0) return;

    if (index < exercises.length - 1) {
      setIndex((currentIndex) =>
        Math.min(currentIndex + 1, exercises.length - 1),
      );
      return;
    }

    if (!accessToken) return;
    setSubmitting(true);
    setSubmitError(null);

    const payload: AnswerInput[] = [];
    for (const exercise of exercises) {
      const answer = answers[exercise.id];
      if (!isAnswered(answer)) continue;
      if (answer.selected_option_id) {
        payload.push({
          exercise_id: exercise.id,
          selected_option_id: answer.selected_option_id,
        });
      } else if (answer.text) {
        payload.push({ exercise_id: exercise.id, text: answer.text });
      }
    }

    try {
      const outcome = await submitAttempt(data.id, accessToken, {
        answers: payload,
      });
      setResult(outcome);
      if (outcome.passed) celebratePass();
      if (enrollKey) {
        setEnrolledState({ key: enrollKey, enrolled: true });
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        if (enrollKey) {
          setEnrolledState({ key: enrollKey, enrolled: false });
        }
        setSubmitError(
          "Kamu perlu mengikuti kursus ini sebelum mengirim jawaban.",
        );
      } else {
        setSubmitError(describeError(caught));
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!data && error) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 md:px-8">
        <ErrorState
          title="Tidak bisa memuat pelajaran"
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </main>
    );
  }

  if (!data) {
    return <LessonSkeleton />;
  }

  if (result) {
    return (
      <ResultView
        lesson={data}
        outcome={result}
        answers={answers}
        onRetry={handleReset}
      />
    );
  }

  const exercises = data.exercises;
  const total = exercises.length;
  const currentIndex = Math.min(index, Math.max(total - 1, 0));
  const exercise = exercises[currentIndex];
  const isLast = currentIndex === total - 1;
  const answeredCount = exercises.filter((item) =>
    isAnswered(answers[item.id]),
  ).length;
  const unanswered = total - answeredCount;
  const progressPercent = total > 0 ? ((currentIndex + 1) / total) * 100 : 0;
  const noteBlocks = data.blocks.filter((block) => block.text);
  const currentMeta = exercise
    ? exerciseMeta(exercise.exercise_type)
    : FALLBACK_EXERCISE_META;
  const TypeIcon = currentMeta.icon;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/course/${data.course_id}`}
          className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink-soft transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
        >
          <ArrowLeft className="size-4" />
          Kembali ke kursus
        </Link>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink-soft">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-white px-3 py-1.5">
            <Clock className="size-3.5 text-grape" />
            {data.estimated_minutes} menit
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-white px-3 py-1.5">
            <BookOpen className="size-3.5 text-grape" />
            {total} soal
          </span>
        </div>
      </div>

      <header className="mt-5">
        <h1 className="font-display text-4xl leading-[0.98] font-extrabold tracking-[-0.02em] text-ink sm:text-5xl">
          {data.title}
        </h1>
        {data.summary ? (
          <p className="mt-3 max-w-xl text-pretty leading-relaxed text-ink-soft">
            {data.summary}
          </p>
        ) : null}
      </header>

      {noteBlocks.length > 0 ? (
        <section
          aria-label="Catatan pelajaran"
          className="clay-card mt-6 rounded-[1.75rem] border-[#ffe29a] bg-[#fff8e1] p-5 text-sm leading-relaxed text-ink shadow-[0_4px_0_0_#ffe9b5]"
        >
          <p className="inline-flex items-center gap-2 font-display text-lg font-bold text-ink">
            <span className="flex size-7 items-center justify-center rounded-lg bg-white text-[#b45309]">
              <Info className="size-4" />
            </span>
            Catatan singkat
          </p>
          <div className="mt-2.5 space-y-2 text-ink-soft">
            {noteBlocks.map((block, blockIndex) => (
              <p key={blockIndex} className="text-pretty">
                {block.text}
              </p>
            ))}
          </div>
        </section>
      ) : null}

      {total === 0 || !exercise ? (
        <div className="mt-8">
          <EmptyState
            icon={BookOpen}
            title="Belum ada soal yang terbit"
            description="Pelajaran ini belum punya latihan yang bisa dikerjakan. Kembali ke kursus untuk memilih pelajaran lain."
            action={
              <ButtonLink
                href={`/course/${data.course_id}`}
                className="rounded-2xl"
              >
                Kembali ke kursus
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <>
          {ready && !accessToken ? (
            <Notice tone="info" title="Kamu belum masuk" className="mt-6">
              Masuk untuk mengirim jawaban dan menyimpan progres belajarmu.{" "}
              <Link
                href="/login"
                className="font-bold text-grape underline-offset-4 hover:underline"
              >
                Masuk di sini
              </Link>
              .
            </Notice>
          ) : null}

          <section
            aria-label="Latihan pelajaran"
            className="clay-card mt-6 rounded-[2.25rem] bg-white p-5 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-extrabold text-ink-soft">
                Soal {currentIndex + 1} dari {total}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-grape-soft px-3 py-1 text-xs font-bold text-grape-deep">
                  <TypeIcon className="size-3.5" />
                  {currentMeta.label}
                </span>
                <span className="rounded-full bg-paper px-3 py-1 text-xs font-extrabold text-ink-soft">
                  {Math.round(progressPercent)}%
                </span>
              </div>
            </div>
            <ProgressBar
              value={progressPercent}
              aria-label="Progres pengerjaan soal"
              className="mt-3"
            >
              <ProgressBar.Track className="h-3.5 rounded-full bg-grape-soft">
                <ProgressBar.Fill className="rounded-full bg-grape" />
              </ProgressBar.Track>
            </ProgressBar>

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                <ListChecks className="size-3.5 text-grape" />
                Lompat ke soal
              </span>
              <div
                role="group"
                aria-label="Navigasi soal"
                className="flex flex-wrap gap-1.5"
              >
                {exercises.map((item, itemIndex) => {
                  const answered = isAnswered(answers[item.id]);
                  const active = itemIndex === currentIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setIndex(itemIndex)}
                      aria-label={`Soal ${itemIndex + 1}${answered ? ", sudah dijawab" : ", belum dijawab"}`}
                      aria-current={active ? "step" : undefined}
                      className={cn(
                        "flex size-11 items-center justify-center rounded-xl border-2 text-sm font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30 sm:size-9",
                        active
                          ? "border-grape-deep bg-grape text-white shadow-[0_3px_0_0_#312e81]"
                          : answered
                            ? "border-lime-deep/40 bg-lime text-ink hover:-translate-y-0.5"
                            : "border-line bg-white text-ink-soft hover:-translate-y-0.5 hover:border-grape/40 hover:text-ink",
                      )}
                    >
                      {answered && !active ? (
                        <Check className="size-4" strokeWidth={3} />
                      ) : (
                        itemIndex + 1
                      )}
                    </button>
                  );
                })}
              </div>
              <span className="hidden items-center gap-2 text-[11px] font-bold text-ink-soft sm:inline-flex">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-lime" />
                  Terjawab
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-grape" />
                  Sekarang
                </span>
              </span>
            </div>

            <form onSubmit={handleSubmit} className="mt-7" noValidate>
              <fieldset key={exercise.id} className="min-w-0">
                <legend className="w-full text-pretty font-display text-2xl leading-tight font-extrabold text-ink sm:text-3xl">
                  {exercise.prompt}
                </legend>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {currentMeta.instruction}
                </p>

                {exercise.options.length > 0 ? (
                  <OptionList
                    exercise={exercise}
                    selectedId={answers[exercise.id]?.selected_option_id}
                    onSelect={(optionId) =>
                      setAnswer(exercise.id, {
                        exercise_id: exercise.id,
                        selected_option_id: optionId,
                        text: null,
                      })
                    }
                  />
                ) : (
                  <TextField
                    name="answer"
                    value={answers[exercise.id]?.text ?? ""}
                    onChange={(value) =>
                      setAnswer(exercise.id, {
                        exercise_id: exercise.id,
                        selected_option_id: null,
                        text: value,
                      })
                    }
                    className="mt-5 w-full"
                  >
                    <Label className="text-sm font-bold text-ink">
                      Jawabanmu
                    </Label>
                    <Input
                      type="text"
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      enterKeyHint={isLast ? "send" : "next"}
                      placeholder="Tulis jawaban di sini"
                      className="h-14 w-full rounded-2xl border-2 border-line bg-white text-lg text-ink shadow-none focus:border-grape"
                    />
                  </TextField>
                )}
              </fieldset>

              {ready && accessToken && enrolled === false ? (
                <div className="mt-6 flex flex-col gap-4 rounded-2xl border-2 border-[#ffe29a] bg-[#fff8e1] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#ffe9b5] bg-white text-[#b45309]">
                      <Info className="size-4.5" />
                    </span>
                    <div>
                      <p className="font-display text-xl leading-tight font-bold text-ink">
                        Kursus ini belum kamu ikuti
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                        Ikuti kursus dulu agar jawabanmu bisa dinilai dan
                        disimpan ke progres.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    isDisabled={enrolling}
                    onPress={handleEnroll}
                    className="action-pop action-pop-grape min-h-11 shrink-0 rounded-2xl bg-grape px-4 font-bold text-white"
                  >
                    <UserPlus className="size-4" />
                    {enrolling ? "Mendaftarkan..." : "Ikuti kursus"}
                  </Button>
                </div>
              ) : null}

              {enrollError ? (
                <Notice tone="danger" className="mt-4">
                  {enrollError}
                </Notice>
              ) : null}

              {submitError ? (
                <Notice tone="danger" className="mt-4">
                  {submitError}
                </Notice>
              ) : null}

              {isLast && unanswered > 0 ? (
                <p className="mt-5 inline-flex items-start gap-2 text-xs leading-relaxed font-medium text-ink-soft">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#b45309]" />
                  {unanswered} soal belum dijawab dan akan dihitung salah jika
                  kamu kirim sekarang.
                </p>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-line/70 pt-5">
                {currentIndex > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onPress={() =>
                      setIndex((currentIndexValue) =>
                        Math.max(0, currentIndexValue - 1),
                      )
                    }
                    className="action-pop min-h-12 rounded-2xl border-2 border-line bg-white px-5 font-bold text-ink"
                  >
                    <ArrowLeft className="size-4" />
                    Sebelumnya
                  </Button>
                ) : (
                  <span aria-hidden="true" />
                )}

                {isLast ? (
                  !accessToken ? (
                    <ButtonLink
                      href="/login"
                      size="lg"
                      className="rounded-2xl px-5 text-base"
                    >
                      <LogIn className="size-5" />
                      Masuk untuk kirim jawaban
                    </ButtonLink>
                  ) : (
                    <Button
                      type="submit"
                      size="lg"
                      isDisabled={submitting || enrolled === false}
                      className="action-pop action-pop-grape min-h-12 rounded-2xl bg-grape px-6 text-base font-extrabold text-white"
                    >
                      {submitting ? "Menilai..." : "Kirim jawaban"}
                      {!submitting ? (
                        <CheckCircle2 className="size-5" />
                      ) : null}
                    </Button>
                  )
                ) : (
                  <Button
                    type="submit"
                    size="lg"
                    className="action-pop action-pop-grape min-h-12 rounded-2xl bg-grape px-6 text-base font-extrabold text-white"
                  >
                    Lanjut
                    <ArrowRight className="size-5" />
                  </Button>
                )}
              </div>
            </form>
          </section>
        </>
      )}
    </main>
  );
}

function OptionList({
  exercise,
  selectedId,
  onSelect,
}: {
  exercise: ExerciseView;
  selectedId: string | null | undefined;
  onSelect: (optionId: string) => void;
}) {
  return (
    <div className="mt-5 grid gap-2.5">
      {exercise.options.map((option, optionIndex) => {
        const selected = selectedId === option.id;
        return (
          <label
            key={option.id}
            className={cn(
              "flex min-h-14 cursor-pointer items-center gap-3.5 rounded-2xl border-2 px-4 py-3.5 text-base font-bold transition-all duration-200 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-grape/30 active:scale-[0.99]",
              selected
                ? "border-grape bg-grape-soft text-ink shadow-[0_4px_0_0_rgba(79,70,229,0.28)]"
                : "border-line bg-white text-ink hover:-translate-y-0.5 hover:border-grape/40 hover:shadow-[0_4px_0_0_#e6e1f9]",
            )}
          >
            <input
              type="radio"
              name={`exercise-${exercise.id}`}
              value={option.id}
              checked={selected}
              onChange={() => onSelect(option.id)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-xl border-2 text-sm font-extrabold transition-colors",
                selected
                  ? "border-grape bg-grape text-white"
                  : "border-line bg-paper text-ink-soft",
              )}
            >
              {selected ? (
                <Check className="size-4" strokeWidth={3} />
              ) : (
                String.fromCharCode(65 + optionIndex)
              )}
            </span>
            <span className="min-w-0 text-pretty">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function ResultView({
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
                ? `Kamu menjawab ${outcome.correct_count} dari ${outcome.total_exercises} soal dengan benar. XP +${outcome.xp_earned} sudah masuk ke akunmu.`
                : `Kamu menjawab ${outcome.correct_count} dari ${outcome.total_exercises} soal dengan benar. Butuh skor minimal 70% untuk menyelesaikan pelajaran ini. XP +${outcome.xp_earned} tetap dicatat.`}
            </p>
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
              XP didapat
            </p>
            <p className="relative mt-3 font-display text-6xl leading-none font-extrabold sm:text-7xl">
              +{outcome.xp_earned}
            </p>
            <p className="relative mt-2 max-w-52 text-xs leading-relaxed font-bold text-ink/65">
              Langsung tercatat setelah jawabanmu dinilai server.
            </p>
          </div>

          <dl className="flex flex-col justify-center rounded-[1.75rem] border-2 border-white/15 bg-white/10 px-4 py-2 sm:px-5">
            {[
              {
                icon: Layers,
                label: "Total XP",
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
                label: "Streak",
                hint: `Terpanjang ${outcome.longest_streak_days} hari`,
                value: `${outcome.current_streak_days} hari`,
              },
            ].map((stat, index) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className={cn(
                    "flex flex-1 items-center gap-3 py-2.5",
                    index > 0 &&
                      "border-t-2 border-dashed border-white/15",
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
            <Link
              href="/dashboard"
              className="inline-flex min-h-12 items-center rounded-2xl border-2 border-white/50 px-5 text-sm font-bold text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
            >
              Lihat progres
            </Link>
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
            const selectedOption = answer?.selected_option_id
              ? exercise.options.find(
                  (option) => option.id === answer.selected_option_id,
                )
              : undefined;
            const correctOption = item?.correct_option_id
              ? exercise.options.find(
                  (option) => option.id === item.correct_option_id,
                )
              : undefined;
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
                      {answered ? (
                        <p className="rounded-xl bg-paper px-3.5 py-2 text-ink-soft">
                          Jawabanmu:{" "}
                          <span className="font-semibold text-ink">
                            {selectedOption?.label ?? answer?.text}
                          </span>
                        </p>
                      ) : (
                        <p className="rounded-xl bg-paper px-3.5 py-2 text-ink-soft italic">
                          Tidak dijawab.
                        </p>
                      )}
                      {!correct && correctOption ? (
                        <p className="rounded-xl bg-[#effdf3] px-3.5 py-2 text-ink-soft">
                          Jawaban benar:{" "}
                          <span className="font-semibold text-[#15803d]">
                            {correctOption.label}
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

function LessonSkeleton() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-8 md:py-12">
      <Skeleton className="h-6 w-40 rounded-full" />
      <Skeleton className="mt-6 h-12 w-2/3 rounded-2xl" />
      <Skeleton className="mt-4 h-4 w-1/2 rounded-lg" />
      <Skeleton className="mt-6 h-24 rounded-[1.75rem]" />
      <div className="clay-card mt-6 rounded-[2.25rem] bg-white p-5 sm:p-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-28 rounded-lg" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <Skeleton className="mt-4 h-3.5 w-full rounded-full" />
        <Skeleton className="mt-7 h-8 w-3/4 rounded-xl" />
        <Skeleton className="mt-3 h-4 w-1/2 rounded-lg" />
        <div className="mt-5 space-y-2.5">
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
        </div>
      </div>
    </main>
  );
}
