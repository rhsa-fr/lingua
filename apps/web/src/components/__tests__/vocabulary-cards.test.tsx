import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { VocabularyShowcase } from "@/components/vocabulary-cards";
import type { VocabularyItemView } from "@/lib/types";

class FakeUtterance {
  text: string;
  lang = "";
  rate = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

const arabicItem: VocabularyItemView = {
  id: "vocab-ar-1",
  term: "السلام عليكم",
  reading: null,
  romanization: "as-salamu alaykum",
  part_of_speech: "ungkapan",
  definition: "halo / salam",
  definition_locale: "id",
  example_sentence: "السلام عليكم، كيف حالك؟",
  example_translation: "Halo, apa kabarmu?",
  illustration_key: "salam",
};

const japaneseItem: VocabularyItemView = {
  id: "vocab-ja-1",
  term: "今日は",
  reading: "こんにちは",
  romanization: "konnichiwa",
  part_of_speech: "ungkapan",
  definition: "halo / selamat siang",
  definition_locale: "id",
  example_sentence: "今日は、元気ですか？",
  example_translation: "Halo, apa kabar?",
  illustration_key: "greeting-wave",
};

function installSpeechMock() {
  const spoken: FakeUtterance[] = [];
  const cancel = vi.fn();
  const speak = vi.fn((utterance: FakeUtterance) => {
    spoken.push(utterance);
  });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: { speak, cancel },
  });
  return { spoken, speak, cancel };
}

beforeEach(() => {
  Reflect.deleteProperty(window, "speechSynthesis");
});

afterEach(() => {
  Reflect.deleteProperty(window, "speechSynthesis");
});

describe("VocabularyShowcase", () => {
  it("renders structured Arabic vocabulary with RTL direction and illustration", () => {
    render(
      <VocabularyShowcase
        items={[arabicItem]}
        languageCode="ar"
        textDirection="rtl"
      />,
    );

    const term = screen.getByText("السلام عليكم");
    const rtlWrapper = term.closest('[dir="rtl"]');
    expect(rtlWrapper).not.toBeNull();
    expect(rtlWrapper).toHaveAttribute("lang", "ar");
    expect(screen.getByText("as-salamu alaykum")).toBeInTheDocument();
    expect(screen.getByText("halo / salam")).toBeInTheDocument();
    expect(screen.getByText("ungkapan")).toBeInTheDocument();

    const example = screen.getByText("السلام عليكم، كيف حالك؟");
    expect(example).toHaveAttribute("dir", "rtl");
    expect(example).toHaveAttribute("lang", "ar");
    expect(screen.getByText("Halo, apa kabarmu?")).toBeInTheDocument();

    expect(
      screen.getByRole("img", { name: "Ilustrasi السلام عليكم" }),
    ).toBeInTheDocument();
  });

  it("hides the listen button when the browser has no speech synthesis", () => {
    render(
      <VocabularyShowcase
        items={[arabicItem]}
        languageCode="ar"
        textDirection="rtl"
      />,
    );
    expect(
      screen.queryByRole("button", { name: /Dengarkan/ }),
    ).not.toBeInTheDocument();
  });

  it("speaks the term with the Arabic locale on click", () => {
    const { spoken, speak, cancel } = installSpeechMock();
    render(
      <VocabularyShowcase
        items={[arabicItem]}
        languageCode="ar"
        textDirection="rtl"
      />,
    );

    const button = screen.getByRole("button", {
      name: "Dengarkan pengucapan السلام عليكم",
    });
    fireEvent.click(button);

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(spoken[0].text).toBe("السلام عليكم");
    expect(spoken[0].lang).toBe("ar-SA");
    expect(spoken[0].rate).toBe(0.85);
    expect(button).toHaveTextContent("Dengarkan");
  });

  it("uses the kana reading for Japanese speech and shows speaking state", () => {
    const { spoken } = installSpeechMock();
    window.speechSynthesis.speak = vi.fn(
      (utterance: SpeechSynthesisUtterance) => {
        const fake = utterance as unknown as FakeUtterance;
        spoken.push(fake);
        fake.onstart?.();
      },
    );

    render(
      <VocabularyShowcase
        items={[japaneseItem]}
        languageCode="ja"
        textDirection="ltr"
      />,
    );

    const button = screen.getByRole("button", {
      name: "Dengarkan pengucapan こんにちは",
    });
    fireEvent.click(button);

    expect(spoken[0].text).toBe("こんにちは");
    expect(spoken[0].lang).toBe("ja-JP");
    expect(button).toHaveTextContent("Memutar...");

    act(() => {
      spoken[0].onend?.();
    });
    expect(button).toHaveTextContent("Dengarkan");
  });

  it("respects showRomanization=false", () => {
    render(
      <VocabularyShowcase
        items={[arabicItem]}
        languageCode="ar"
        textDirection="rtl"
        showRomanization={false}
      />,
    );
    expect(screen.queryByText("as-salamu alaykum")).not.toBeInTheDocument();
    expect(screen.getByText("halo / salam")).toBeInTheDocument();
  });

  it("keeps cards readable when reduced motion is requested", () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      render(
        <VocabularyShowcase
          items={[arabicItem]}
          languageCode="ar"
          textDirection="rtl"
        />,
      );
      expect(screen.getByText("السلام عليكم")).toBeInTheDocument();
      expect(
        screen.getByRole("img", { name: "Ilustrasi السلام عليكم" }),
      ).toBeInTheDocument();
    } finally {
      window.matchMedia = original;
    }
  });
});
