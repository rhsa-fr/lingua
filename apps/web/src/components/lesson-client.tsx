"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Headphones,
  Info,
  Keyboard,
  Languages,
  ListChecks,
  LogIn,
  Mic,
  Puzzle,
  TextCursorInput,
  TriangleAlert,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Button, ProgressBar, Skeleton } from "@heroui/react";
import { toast } from "sonner";
import { ButtonLink } from "@/components/button-link";
import { AnswerEditor, isAnswered } from "@/components/exercise-inputs";
import { LessonIllustration } from "@/components/illustration";
import { LessonResultView } from "@/components/lesson-result";
import { Notice } from "@/components/notice";
import { VocabularyShowcase } from "@/components/vocabulary-cards";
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
import { languageMeta } from "@/lib/format";
import type {
  AnswerInput,
  AttemptResultView,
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
    instruction: "Latihan bicara ini dicatat dan belum dinilai otomatis.",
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
  const { accessToken, ready, clearSession } = useSession();
  const reduceMotion = useReducedMotion();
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
      if (exercise.exercise_type === "match_pairs") {
        if (answer.pairs && answer.pairs.length > 0) {
          payload.push({ exercise_id: exercise.id, pairs: answer.pairs });
        }
      } else if (exercise.exercise_type === "order_tokens") {
        if (answer.tokens && answer.tokens.length > 0) {
          payload.push({ exercise_id: exercise.id, tokens: answer.tokens });
        }
      } else if (answer.selected_option_id) {
        payload.push({
          exercise_id: exercise.id,
          selected_option_id: answer.selected_option_id,
        });
      } else if (answer.text && answer.text.trim().length > 0) {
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
      } else if (caught instanceof ApiError && caught.status === 401) {
        clearSession();
        setSubmitError("Kamu sudah keluar otomatis. Silakan masuk lagi.");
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
      <LessonResultView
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
  const vocabularyBlocks = data.blocks.filter(
    (block) => block.vocabulary.length > 0,
  );
  const noteBlocks = data.blocks.filter(
    (block) =>
      Boolean(block.text) &&
      !(block.block_type === "vocabulary_list" && block.vocabulary.length > 0),
  );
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
            <Languages className="size-3.5 text-grape" />
            {languageMeta(data.language_code).label}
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
        <motion.section
          aria-label="Catatan pelajaran"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className="clay-card mt-6 rounded-[1.75rem] border-[#ffe29a] bg-[#fff8e1] p-5 text-sm leading-relaxed text-ink shadow-[0_4px_0_0_#ffe9b5]"
        >
          <p className="inline-flex items-center gap-2 font-display text-lg font-bold text-ink">
            <span className="flex size-7 items-center justify-center rounded-lg bg-white text-[#b45309]">
              <Info className="size-4" />
            </span>
            {vocabularyBlocks.length > 0
              ? "Catatan & kosakata"
              : "Catatan singkat"}
          </p>
          <div className="mt-3 space-y-3 text-ink-soft">
            {noteBlocks.map((block, blockIndex) => (
              <div key={blockIndex} className="flex items-start gap-3.5">
                <span className="w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[#ffe9b5] bg-white p-1 sm:w-24">
                  <LessonIllustration
                    illustrationKey={block.illustration_key}
                    fallbackText={block.text}
                    languageCode={data.language_code}
                    title={`Ilustrasi catatan: ${data.title}`}
                    className="block"
                  />
                </span>
                <p className="min-w-0 pt-1 text-pretty">{block.text}</p>
              </div>
            ))}
          </div>
        </motion.section>
      ) : null}

      {vocabularyBlocks.map((block, blockIndex) => (
        <motion.section
          key={blockIndex}
          aria-label="Kosakata pelajaran"
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05, ease: "easeOut" }}
          className="clay-card mt-6 rounded-[2rem] border-[#c7e8ff] bg-[#f1f9ff] p-5 shadow-[0_4px_0_0_#d8efff] sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 font-display text-xl font-bold text-ink">
              <span className="flex size-8 items-center justify-center rounded-xl bg-white text-[#0369a1]">
                <BookOpen className="size-4" />
              </span>
              Kosakata baru
            </p>
            <span className="rounded-full border-2 border-line bg-white px-3 py-1 text-xs font-extrabold text-ink-soft">
              {block.vocabulary.length} kata
            </span>
          </div>
          <VocabularyShowcase
            items={block.vocabulary}
            languageCode={data.language_code}
            textDirection={data.text_direction}
          />
        </motion.section>
      ))}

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
              <motion.div
                key={exercise.id}
                initial={reduceMotion ? false : { opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              >
                <fieldset className="min-w-0">
                  <legend className="w-full text-pretty font-display text-2xl leading-tight font-extrabold text-ink sm:text-3xl">
                    {exercise.prompt}
                  </legend>
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                    {currentMeta.instruction}
                  </p>

                  <AnswerEditor
                    exercise={exercise}
                    answer={answers[exercise.id]}
                    onChange={(answer) => setAnswer(exercise.id, answer)}
                    languageCode={data.language_code}
                    textDirection={data.text_direction}
                  />
                </fieldset>
              </motion.div>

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
                        Ikuti kursus dulu agar jawabanmu bisa diperiksa dan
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
                      {submitting ? "Memeriksa..." : "Kirim jawaban"}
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
