import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  ILLUSTRATION_KEYS,
  LessonIllustration,
  fallbackIllustrationKey,
} from "@/components/illustration";

function seedIllustrationKeys(): string[] {
  const seedPath = path.resolve(process.cwd(), "../../fixtures/seed_dev.sql");
  const seed = readFileSync(seedPath, "utf8");
  const keys = new Set<string>();

  for (const match of seed.matchAll(
    /illustration_key\s*=\s*'([a-z0-9]+(?:-[a-z0-9]+)*)'/g,
  )) {
    keys.add(match[1]);
  }
  for (const match of seed.matchAll(
    /"illustration_key"\s*:\s*"([a-z0-9]+(?:-[a-z0-9]+)*)"/g,
  )) {
    keys.add(match[1]);
  }
  for (const statement of seed.split("INSERT INTO vocabulary_entries").slice(1)) {
    const end = statement.indexOf("ON CONFLICT");
    const insert = end === -1 ? statement : statement.slice(0, end);
    const [columns, values] = insert.split("VALUES");
    if (!columns?.includes("illustration_key") || !values) continue;
    for (const match of values.matchAll(
      /'([a-z0-9]+(?:-[a-z0-9]+)*)'\)\s*(?=,|;|$)/gm,
    )) {
      keys.add(match[1]);
    }
  }
  return [...keys].sort();
}

describe("LessonIllustration catalog", () => {
  it("covers every illustration key referenced by the dev seed", () => {
    const seedKeys = seedIllustrationKeys();
    expect(seedKeys.length).toBeGreaterThanOrEqual(10);
    const missing = seedKeys.filter((key) => !ILLUSTRATION_KEYS.includes(key));
    expect(missing).toEqual([]);
  });

  it("renders a labelled inline SVG for every catalog key", () => {
    for (const key of ILLUSTRATION_KEYS) {
      const { unmount } = render(
        <LessonIllustration illustrationKey={key} title={`Scene ${key}`} />,
      );
      const svg = screen.getByRole("img", { name: `Scene ${key}` });
      expect(svg.tagName.toLowerCase()).toBe("svg");
      expect(svg.childNodes.length).toBeGreaterThan(0);
      unmount();
    }
  });

  it("falls back to a keyword scene when the key is unknown", () => {
    render(
      <LessonIllustration
        illustrationKey="unknown-key"
        fallbackText="Terima kasih banyak"
      />,
    );
    const svg = screen.getByRole("img");
    expect(svg.getAttribute("aria-label")).toContain("terima kasih");
  });

  it("marks decorative illustrations as hidden from assistive tech", () => {
    const { container } = render(
      <LessonIllustration illustrationKey="thank-you" decorative />,
    );
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("role")).toBeNull();
  });
});

describe("fallbackIllustrationKey", () => {
  it("maps common beginner phrases to matching scenes", () => {
    expect(fallbackIllustrationKey("Terima kasih, sampai jumpa")).toBe(
      "thank-you",
    );
    expect(fallbackIllustrationKey("Maaf, saya terlambat")).toBe("apology");
    expect(fallbackIllustrationKey("Selamat pagi semua")).toBe("good-morning");
    expect(fallbackIllustrationKey("Nama saya Ahmad")).toBe("name-tag");
    expect(fallbackIllustrationKey("Angka 1 sampai 5")).toBe("number-3");
  });

  it("defaults by language when no keyword matches", () => {
    expect(fallbackIllustrationKey("teks netral", "ar")).toBe("salam");
    expect(fallbackIllustrationKey("teks netral", "ko")).toBe("greeting-wave");
    expect(fallbackIllustrationKey(null, undefined)).toBe("greeting-wave");
  });
});
