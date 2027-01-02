"use client";

import { Check, RotateCcw, X } from "lucide-react";
import { Button, Input, Label, TextField } from "@heroui/react";
import type { AnswerInput, ExerciseView, PairAnswer } from "@/lib/types";
import { cn } from "@/lib/utils";

export function isAnswered(answer: AnswerInput | undefined): boolean {
  if (!answer) return false;
  if (answer.selected_option_id) return true;
  if (answer.text && answer.text.trim().length > 0) return true;
  if (answer.tokens && answer.tokens.length > 0) return true;
  if (answer.pairs && answer.pairs.length > 0) return true;
  return false;
}

export function AnswerEditor({
  exercise,
  answer,
  onChange,
  languageCode,
  textDirection,
}: {
  exercise: ExerciseView;
  answer: AnswerInput | undefined;
  onChange: (answer: AnswerInput) => void;
  languageCode?: string;
  textDirection?: string;
}) {
  if (exercise.exercise_type === "match_pairs" && exercise.pairs_left.length > 0) {
    return (
      <MatchPairsInput
        exercise={exercise}
        pairs={answer?.pairs ?? []}
        onChange={(pairs) =>
          onChange({ exercise_id: exercise.id, pairs })
        }
        languageCode={languageCode}
        textDirection={textDirection}
      />
    );
  }

  if (exercise.exercise_type === "order_tokens" && exercise.tokens.length > 0) {
    return (
      <TokenOrderInput
        exercise={exercise}
        tokens={answer?.tokens ?? []}
        onChange={(tokens) =>
          onChange({ exercise_id: exercise.id, tokens })
        }
        languageCode={languageCode}
        textDirection={textDirection}
      />
    );
  }

  if (exercise.options.length > 0) {
    return (
      <OptionList
        exercise={exercise}
        selectedId={answer?.selected_option_id}
        onSelect={(optionId) =>
          onChange({
            exercise_id: exercise.id,
            selected_option_id: optionId,
            text: null,
          })
        }
      />
    );
  }

  return (
    <TextField
      name="answer"
      value={answer?.text ?? ""}
      onChange={(value) =>
        onChange({
          exercise_id: exercise.id,
          selected_option_id: null,
          text: value,
        })
      }
      className="mt-5 w-full"
    >
      <Label className="text-sm font-bold text-ink">Jawabanmu</Label>
      <Input
        type="text"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="Tulis jawaban di sini"
        className="h-14 w-full rounded-2xl border-2 border-line bg-white text-lg text-ink shadow-none focus:border-grape"
      />
    </TextField>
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
            <span dir="auto" className="min-w-0 text-pretty">
              {option.label}
            </span>
          </label>
        );
      })}
    </div>
  );
}

function MatchPairsInput({
  exercise,
  pairs,
  onChange,
  languageCode,
  textDirection,
}: {
  exercise: ExerciseView;
  pairs: PairAnswer[];
  onChange: (pairs: PairAnswer[]) => void;
  languageCode?: string;
  textDirection?: string;
}) {
  const mapping = new Map(pairs.map((pair) => [pair.left_id, pair.right_id]));
  const rightLabels = new Map(
    exercise.pairs_right.map((item) => [item.id, item.label]),
  );

  function handleChange(leftId: string, rightId: string) {
    const next = new Map(mapping);
    if (rightId) {
      next.set(leftId, rightId);
    } else {
      next.delete(leftId);
    }
    onChange(
      Array.from(next.entries()).map(([left_id, right_id]) => ({
        left_id,
        right_id,
      })),
    );
  }

  const pairedCount = exercise.pairs_left.filter((left) =>
    mapping.has(left.id),
  ).length;

  return (
    <div className="mt-5">
      <div className="clay-card rounded-[1.5rem] border-[#d6d0fa] bg-paper p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-extrabold text-ink">
            Pasangkan dari kiri ke kanan
          </p>
          <span
            className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-grape-deep"
            aria-live="polite"
          >
            {pairedCount} dari {exercise.pairs_left.length} pasangan
          </span>
        </div>
        <div className="mt-3.5 grid gap-3">
          {exercise.pairs_left.map((left, index) => {
            const selected = mapping.get(left.id) ?? "";
            const selectId = `pair-${exercise.id}-${left.id}`;
            return (
              <div
                key={left.id}
                className="grid gap-2 rounded-2xl border-2 border-line bg-white p-3 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] sm:items-center sm:gap-3"
              >
                <label
                  htmlFor={selectId}
                  className="flex min-h-11 items-center gap-2.5 text-base font-extrabold text-ink"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-lg border-2 border-line bg-paper text-xs font-extrabold text-ink-soft"
                  >
                    {index + 1}
                  </span>
                  <span
                    dir={textDirection ?? "auto"}
                    lang={languageCode}
                    className="min-w-0 break-words"
                  >
                    {left.label}
                  </span>
                </label>
                <select
                  id={selectId}
                  value={selected}
                  onChange={(event) =>
                    handleChange(left.id, event.target.value)
                  }
                  className="min-h-12 w-full rounded-xl border-2 border-line bg-paper px-3 text-base font-bold text-ink transition-colors focus:border-grape focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
                >
                  <option value="">Pilih arti...</option>
                  {exercise.pairs_right.map((right) => {
                    const usedByOther = pairs.some(
                      (pair) =>
                        pair.left_id !== left.id &&
                        pair.right_id === right.id,
                    );
                    return (
                      <option
                        key={right.id}
                        value={right.id}
                        disabled={usedByOther}
                      >
                        {right.label}
                      </option>
                    );
                  })}
                </select>
                {selected ? (
                  <p className="text-xs font-semibold text-ink-soft sm:col-span-2">
                    <span dir={textDirection ?? "auto"} lang={languageCode}>
                      {left.label}
                    </span>{" "}
                    →{" "}
                    <span className="text-grape-deep">
                      {rightLabels.get(selected) ?? selected}
                    </span>
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TokenOrderInput({
  exercise,
  tokens,
  onChange,
  languageCode,
  textDirection,
}: {
  exercise: ExerciseView;
  tokens: string[];
  onChange: (tokens: string[]) => void;
  languageCode?: string;
  textDirection?: string;
}) {
  const labelById = new Map(
    exercise.tokens.map((token) => [token.id, token.label]),
  );
  const used = new Set(tokens);

  function addToken(tokenId: string) {
    if (used.has(tokenId)) return;
    onChange([...tokens, tokenId]);
  }

  function removeAt(index: number) {
    onChange(tokens.filter((_, position) => position !== index));
  }

  return (
    <div className="mt-5 space-y-4">
      <div className="clay-card rounded-[1.5rem] border-[#d6d0fa] bg-paper p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-extrabold text-ink">Susunanmu</p>
          {tokens.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onPress={() => onChange([])}
              className="min-h-9 rounded-full border-2 border-line bg-white px-3 text-xs font-bold text-ink"
            >
              <RotateCcw className="size-3.5 text-grape" />
              Hapus semua
            </Button>
          ) : null}
        </div>

        {tokens.length === 0 ? (
          <p className="mt-3 rounded-2xl border-2 border-dashed border-line-strong bg-white/70 px-4 py-5 text-center text-sm font-semibold text-ink-soft">
            Ketuk kata di bank bawah untuk menyusun jawabanmu.
          </p>
        ) : (
          <ol
            aria-label="Susunan kata jawabanmu"
            className="mt-3 flex min-h-16 flex-wrap items-center gap-2 rounded-2xl border-2 border-line bg-white p-2.5"
          >
            {tokens.map((tokenId, index) => {
              const label = labelById.get(tokenId) ?? tokenId;
              return (
                <li key={`${tokenId}-${index}`}>
                  <button
                    type="button"
                    onClick={() => removeAt(index)}
                    aria-label={`Hapus ${label} dari urutan posisi ${index + 1}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-grape/30 bg-grape-soft px-3 text-base font-extrabold text-grape-deep transition-colors hover:border-grape focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30"
                  >
                    <span className="text-[10px] font-extrabold text-ink-soft">
                      {index + 1}
                    </span>
                    <span dir={textDirection ?? "auto"} lang={languageCode}>
                      {label}
                    </span>
                    <X className="size-3.5" />
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div>
        <p className="text-sm font-extrabold text-ink">Bank kata</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {exercise.tokens.map((token) => {
            const isUsed = used.has(token.id);
            return (
              <button
                key={token.id}
                type="button"
                disabled={isUsed}
                onClick={() => addToken(token.id)}
                aria-label={`Tambahkan ${token.label}`}
                className={cn(
                  "inline-flex min-h-12 min-w-12 items-center justify-center rounded-2xl border-2 px-4 text-base font-extrabold transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30",
                  isUsed
                    ? "cursor-not-allowed border-dashed border-line bg-paper text-ink-soft/45"
                    : "border-line bg-white text-ink shadow-[0_4px_0_0_#e6e1f9] hover:-translate-y-0.5 hover:border-grape/40 active:translate-y-0.5 active:shadow-none",
                )}
              >
                <span dir={textDirection ?? "auto"} lang={languageCode}>
                  {token.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
