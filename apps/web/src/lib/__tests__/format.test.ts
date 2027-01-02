import { describe, expect, it } from "vitest";
import {
  formatDateId,
  languageMeta,
  percentFromBasisPoints,
  speechLocaleFor,
  textDirectionFor,
} from "@/lib/format";

describe("languageMeta", () => {
  it("exposes Arabic metadata including native glyph", () => {
    const meta = languageMeta("ar");
    expect(meta.label).toBe("Bahasa Arab");
    expect(meta.glyph).toBe("ع");
    expect(meta.progress).toBe("bg-[#22c55e]");
  });

  it("falls back to the API-provided name for unknown languages", () => {
    expect(languageMeta("xx", "Bahasa Uji")).toMatchObject({
      label: "Bahasa Uji",
      glyph: "Aa",
    });
  });
});

describe("textDirectionFor", () => {
  it.each(["ar", "he", "fa", "ur", "ps", "yi"])(
    "marks %s as right-to-left",
    (code) => {
      expect(textDirectionFor(code)).toBe("rtl");
    },
  );

  it.each(["ja", "ko", "en", "id", undefined])(
    "defaults %s to left-to-right",
    (code) => {
      expect(textDirectionFor(code)).toBe("ltr");
    },
  );
});

describe("speechLocaleFor", () => {
  it("maps supported target languages to BCP-47 locales", () => {
    expect(speechLocaleFor("ja")).toBe("ja-JP");
    expect(speechLocaleFor("ko")).toBe("ko-KR");
    expect(speechLocaleFor("ar")).toBe("ar-SA");
    expect(speechLocaleFor("en")).toBe("en-US");
    expect(speechLocaleFor(undefined)).toBe("id-ID");
  });
});

describe("formatting helpers", () => {
  it("clamps basis points into a whole percentage", () => {
    expect(percentFromBasisPoints(3250)).toBe(33);
    expect(percentFromBasisPoints(25000)).toBe(100);
    expect(percentFromBasisPoints(-10)).toBe(0);
  });

  it("formats ISO dates as Indonesian short dates", () => {
    expect(formatDateId("2027-01-02T10:00:00Z")).toContain("2027");
    expect(formatDateId("bukan-tanggal")).toBeNull();
    expect(formatDateId(null)).toBeNull();
  });
});
