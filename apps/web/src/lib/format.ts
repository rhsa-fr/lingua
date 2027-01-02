export interface LanguageMeta {
  label: string;
  glyph: string;
  /** Cover band background + text colour. */
  cover: string;
  /** Small pill on top of the cover band. */
  chip: string;
  /** Large decorative glyph colour. */
  glyphText: string;
  /** Progress fill colour for this language. */
  progress: string;
}

const LANGUAGE_META: Record<string, LanguageMeta> = {
  ja: {
    label: "Bahasa Jepang",
    glyph: "あ",
    cover: "bg-[#ffe7df] text-[#9a3412]",
    chip: "bg-white/80 text-[#9a3412]",
    glyphText: "text-[#e2552d]",
    progress: "bg-[#ff7a59]",
  },
  ko: {
    label: "Bahasa Korea",
    glyph: "한",
    cover: "bg-[#dff4ff] text-[#075985]",
    chip: "bg-white/80 text-[#075985]",
    glyphText: "text-[#0284c7]",
    progress: "bg-[#38bdf8]",
  },
  ar: {
    label: "Bahasa Arab",
    glyph: "ع",
    cover: "bg-[#dcfce7] text-[#14532d]",
    chip: "bg-white/80 text-[#14532d]",
    glyphText: "text-[#16a34a]",
    progress: "bg-[#22c55e]",
  },
};

const FALLBACK_LANGUAGE: LanguageMeta = {
  label: "Bahasa",
  glyph: "Aa",
  cover: "bg-lilac text-grape-deep",
  chip: "bg-white/80 text-grape-deep",
  glyphText: "text-grape",
  progress: "bg-grape",
};

export function languageMeta(
  code: string | undefined,
  name?: string,
): LanguageMeta {
  const known = code ? LANGUAGE_META[code] : undefined;
  if (known) return known;
  return { ...FALLBACK_LANGUAGE, label: name ?? FALLBACK_LANGUAGE.label };
}

/** Text direction for a target language code, defaulting to `ltr`. */
export function textDirectionFor(code: string | undefined): "ltr" | "rtl" {
  if (!code) return "ltr";
  return ["ar", "he", "fa", "ur", "ps", "yi"].includes(code) ? "rtl" : "ltr";
}

/** BCP-47 locale used by the browser speech synthesizer. */
export function speechLocaleFor(code: string | undefined): string {
  switch (code) {
    case "ja":
      return "ja-JP";
    case "ko":
      return "ko-KR";
    case "ar":
      return "ar-SA";
    case "en":
      return "en-US";
    default:
      return code ?? "id-ID";
  }
}

/** Converts basis points (0..=10000) into a clamped whole percentage. */
export function percentFromBasisPoints(basisPoints: number): number {
  return Math.min(100, Math.max(0, Math.round(basisPoints / 100)));
}

export function formatDateId(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function statusLabel(status: string): string {
  switch (status) {
    case "active":
      return "Aktif";
    case "pending_verification":
      return "Menunggu konfirmasi";
    case "suspended":
      return "Dibekukan sementara";
    default:
      return status;
  }
}
