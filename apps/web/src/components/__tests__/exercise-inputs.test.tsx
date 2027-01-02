import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AnswerEditor, isAnswered } from "@/components/exercise-inputs";
import type { ExerciseView } from "@/lib/types";

function exercise(overrides: Partial<ExerciseView>): ExerciseView {
  return {
    id: "ex-1",
    exercise_type: "multiple_choice",
    prompt: "Pilih jawaban",
    points: 1,
    options: [],
    tokens: [],
    pairs_left: [],
    pairs_right: [],
    ...overrides,
  };
}

describe("isAnswered", () => {
  it("detects every answer shape and rejects empty input", () => {
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered({ exercise_id: "ex-1" })).toBe(false);
    expect(isAnswered({ exercise_id: "ex-1", text: "   " })).toBe(false);
    expect(isAnswered({ exercise_id: "ex-1", text: "salam" })).toBe(true);
    expect(
      isAnswered({ exercise_id: "ex-1", selected_option_id: "opt-1" }),
    ).toBe(true);
    expect(isAnswered({ exercise_id: "ex-1", tokens: ["t1"] })).toBe(true);
    expect(
      isAnswered({
        exercise_id: "ex-1",
        pairs: [{ left_id: "l1", right_id: "r1" }],
      }),
    ).toBe(true);
  });
});

describe("AnswerEditor direction handling", () => {
  it("marks option labels with dir=auto for mixed scripts", () => {
    const item = exercise({
      options: [
        { id: "o1", label: "مع السلامة", sort_order: 1 },
        { id: "o2", label: "Terima kasih", sort_order: 2 },
      ],
    });
    render(
      <AnswerEditor
        exercise={item}
        answer={undefined}
        onChange={() => {}}
        languageCode="ar"
        textDirection="rtl"
      />,
    );

    const arabic = screen.getByText("مع السلامة");
    expect(arabic).toHaveAttribute("dir", "auto");
    const radio = screen.getByRole("radio", { name: /مع السلامة/ });
    fireEvent.click(radio);
  });

  it("applies RTL language attributes to token buttons and emits token ids", () => {
    const onChange = vi.fn();
    const item = exercise({
      id: "ex-tokens",
      exercise_type: "order_tokens",
      prompt: "Susun kalimat",
      tokens: [
        { id: "t1", label: "مرحبا" },
        { id: "t2", label: "أنا" },
      ],
    });
    render(
      <AnswerEditor
        exercise={item}
        answer={undefined}
        onChange={onChange}
        languageCode="ar"
        textDirection="rtl"
      />,
    );

    const token = screen.getByRole("button", { name: "Tambahkan مرحبا" });
    const tokenLabel = token.querySelector("span[dir]");
    expect(tokenLabel).toHaveAttribute("dir", "rtl");
    expect(tokenLabel).toHaveAttribute("lang", "ar");

    fireEvent.click(token);
    expect(onChange).toHaveBeenCalledWith({
      exercise_id: "ex-tokens",
      tokens: ["t1"],
    });
  });

  it("applies RTL attributes to match-pairs labels and reports selections", () => {
    const onChange = vi.fn();
    const item = exercise({
      id: "ex-pairs",
      exercise_type: "match_pairs",
      prompt: "Pasangkan",
      pairs_left: [
        { id: "l1", label: "السلام عليكم" },
        { id: "l2", label: "شكرا" },
      ],
      pairs_right: [
        { id: "r1", label: "Halo / salam" },
        { id: "r2", label: "Terima kasih" },
      ],
    });
    render(
      <AnswerEditor
        exercise={item}
        answer={undefined}
        onChange={onChange}
        languageCode="ar"
        textDirection="rtl"
      />,
    );

    const leftLabel = screen.getByText("السلام عليكم");
    expect(leftLabel).toHaveAttribute("dir", "rtl");
    expect(leftLabel).toHaveAttribute("lang", "ar");

    const select = screen.getByLabelText(/السلام عليكم/);
    fireEvent.change(select, { target: { value: "r1" } });
    expect(onChange).toHaveBeenCalledWith({
      exercise_id: "ex-pairs",
      pairs: [{ left_id: "l1", right_id: "r1" }],
    });
  });
});
