import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const C = {
  ink: "#1f1b4e",
  grape: "#4f46e5",
  grapeDeep: "#312e81",
  lime: "#c9f158",
  sun: "#ffd43b",
  coral: "#ff7a59",
  sky: "#5cc8ff",
};

const ILLUSTRATION_LABELS: Record<string, string> = {
  "greeting-wave": "Ilustrasi orang melambai dan menyapa",
  salam: "Ilustrasi dua balon sapaan dan bulan sabit",
  "good-morning": "Ilustrasi matahari terbit di pagi hari",
  "good-evening": "Ilustrasi bulan sabit dan rumah di malam hari",
  "goodbye-wave": "Ilustrasi orang melambai sambil membawa koper",
  "stay-well": "Ilustrasi rumah hangat dengan hati",
  "self-intro": "Ilustrasi orang memperkenalkan diri",
  "name-tag": "Ilustrasi kartu nama",
  student: "Ilustrasi pelajar dengan tas dan buku",
  "number-1": "Ilustrasi angka 1",
  "number-2": "Ilustrasi angka 2",
  "number-3": "Ilustrasi angka 3",
  "number-4": "Ilustrasi angka 4",
  "number-5": "Ilustrasi angka 5",
  "thank-you": "Ilustrasi hati dan tangan berterima kasih",
  "excuse-me": "Ilustrasi orang mengangkat tangan untuk permisi",
  please: "Ilustrasi orang memohon dengan sopan",
  apology: "Ilustrasi orang membungkuk meminta maaf",
  okay: "Ilustrasi tanda centang tidak apa-apa",
};

const SCENE_KEYS = new Set(Object.keys(ILLUSTRATION_LABELS));

/** Every illustration key understood by the inline SVG catalog. */
export const ILLUSTRATION_KEYS: readonly string[] = Object.freeze(
  Object.keys(ILLUSTRATION_LABELS),
);

/** Derives a sensible illustration when a block predates illustration keys. */
export function fallbackIllustrationKey(
  text: string | null | undefined,
  languageCode?: string,
): string {
  const lower = (text ?? "").toLowerCase();
  if (/(terima kasih|thank|감사|شكر)/.test(lower)) return "thank-you";
  if (/(maaf|sorry|미안|آسف|apolog)/.test(lower)) return "apology";
  if (/(nama|name|名前|이름|اسمي|ismi)/.test(lower)) return "name-tag";
  if (/(pelajar|student|学生|학생|طالب)/.test(lower)) return "student";
  if (
    /(angka|number|いち|に|さん|よん|ご|하나|둘|셋|넷|다섯|واحد|اثنان|ثلاثة|أربعة|خمسة)/.test(
      lower,
    )
  ) {
    return "number-3";
  }
  if (/(tidak apa-apa|괜찮|okay)/.test(lower)) return "okay";
  if (/(permisi|excuse|عفوا)/.test(lower)) return "excuse-me";
  if (/(tolong|please|من فضلك)/.test(lower)) return "please";
  if (/(pagi|morning|صباح|おはよう)/.test(lower)) return "good-morning";
  if (/(malam|sore|evening|night|مساء|こんばんは)/.test(lower)) return "good-evening";
  if (/(selamat tinggal|selamat jalan|goodbye|안녕히|مع السلامة|さようなら)/.test(lower)) {
    return "goodbye-wave";
  }
  if (/(salam|halo|hello|こんにちは|안녕하세요|السلام|مرحبا)/.test(lower)) {
    return languageCode === "ar" ? "salam" : "greeting-wave";
  }
  return languageCode === "ar" ? "salam" : "greeting-wave";
}

function Sparkle({
  x,
  y,
  s = 1,
  fill = C.sun,
}: {
  x: number;
  y: number;
  s?: number;
  fill?: string;
}) {
  return (
    <path
      d="M0 -10 Q1.5 -1.5 10 0 Q1.5 1.5 0 10 Q-1.5 1.5 -10 0 Q-1.5 -1.5 0 -10 Z"
      transform={`translate(${x} ${y}) scale(${s})`}
      fill={fill}
    />
  );
}

function Frame({
  bg,
  blob,
  children,
}: {
  bg: string;
  blob?: string;
  children: ReactNode;
}) {
  return (
    <>
      <rect x="4" y="4" width="192" height="142" rx="28" fill={bg} />
      {blob ? <circle cx="170" cy="30" r="24" fill={blob} opacity="0.6" /> : null}
      <circle cx="24" cy="124" r="15" fill="#ffffff" opacity="0.45" />
      {children}
    </>
  );
}

function Person({
  x,
  y,
  shirt = C.grape,
  skin = "#f6c9a8",
  hair = C.ink,
}: {
  x: number;
  y: number;
  shirt?: string;
  skin?: string;
  hair?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-28 44 C-26 18 -14 10 0 10 C14 10 26 18 28 44 Z" fill={shirt} />
      <circle cx="0" cy="-10" r="20" fill={skin} />
      <path
        d="M-20 -14 C-18 -35 18 -35 20 -14 C12 -22 -8 -23 -20 -14 Z"
        fill={hair}
      />
      <circle cx="-7" cy="-8" r="2.2" fill={C.ink} />
      <circle cx="7" cy="-8" r="2.2" fill={C.ink} />
      <path
        d="M-6 0 Q0 6 6 0"
        stroke={C.ink}
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

function NumberScene({ n }: { n: number }) {
  const bgs = ["#fff1f2", "#fff7ed", "#fefce8", "#ecfdf5", "#eff6ff"];
  const accents = ["#fb7185", "#fb923c", "#eab308", "#34d399", "#60a5fa"];
  const count = Math.min(5, Math.max(1, n));
  const rowWidth = (count - 1) * 20;
  return (
    <Frame bg={bgs[count - 1]} blob="#ffffff">
      <circle cx="100" cy="68" r="42" fill="#ffffff" opacity="0.82" />
      <text
        x="100"
        y="91"
        textAnchor="middle"
        fontSize="66"
        fontWeight="900"
        fontFamily="system-ui, -apple-system, sans-serif"
        fill={C.ink}
      >
        {count}
      </text>
      {Array.from({ length: count }).map((_, index) => (
        <circle
          key={index}
          cx={100 - rowWidth / 2 + index * 20}
          cy="128"
          r="6"
          fill={accents[count - 1]}
        />
      ))}
      <Sparkle x={34} y={34} s={0.75} fill={accents[(count - 1) % 5]} />
      <Sparkle x={168} y={112} s={0.6} fill={C.sun} />
    </Frame>
  );
}

const SCENES: Record<string, () => ReactNode> = {
  "greeting-wave": () => (
    <Frame bg="#eef2ff" blob="#ffd43b">
      <Sparkle x={30} y={38} s={0.9} />
      <Sparkle x={176} y={94} s={0.7} fill={C.coral} />
      <rect x="18" y="22" width="56" height="30" rx="15" fill="#ffffff" />
      <path d="M34 50 L30 60 L44 50 Z" fill="#ffffff" />
      <circle cx="32" cy="37" r="3" fill={C.grape} />
      <circle cx="46" cy="37" r="3" fill={C.grape} />
      <circle cx="60" cy="37" r="3" fill={C.grape} />
      <Person x={78} y={74} shirt={C.grape} />
      <path
        d="M100 88 Q124 78 128 56"
        stroke={C.grape}
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="129" cy="50" r="8" fill="#f6c9a8" />
      <path
        d="M138 40 Q146 46 142 57"
        stroke={C.sun}
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M146 33 Q158 42 152 58"
        stroke={C.sun}
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
    </Frame>
  ),
  salam: () => (
    <Frame bg="#ecfdf5" blob="#a7f3d0">
      <path d="M152 18 A14 14 0 1 0 166 42 A11 11 0 1 1 152 18 Z" fill="#fbbf24" />
      <Sparkle x={34} y={28} s={0.6} fill="#34d399" />
      <path
        d="M100 46 C90 38 80 44 84 53 C87 59 100 66 100 66 C100 66 113 59 116 53 C120 44 110 38 100 46 Z"
        fill={C.coral}
      />
      <rect x="18" y="62" width="70" height="46" rx="22" fill="#ffffff" />
      <path d="M42 106 L38 122 L58 107 Z" fill="#ffffff" />
      <circle cx="40" cy="80" r="3.5" fill={C.ink} />
      <circle cx="56" cy="80" r="3.5" fill={C.ink} />
      <path
        d="M42 90 Q48 96 54 90"
        stroke={C.ink}
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <rect x="112" y="72" width="70" height="46" rx="22" fill="#d1fae5" />
      <path d="M140 116 L146 130 L156 114 Z" fill="#d1fae5" />
      <circle cx="136" cy="90" r="3.5" fill={C.ink} />
      <circle cx="152" cy="90" r="3.5" fill={C.ink} />
      <path
        d="M136 100 Q144 106 152 100"
        stroke={C.ink}
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </Frame>
  ),
  "good-morning": () => (
    <Frame bg="#fff7e0" blob="#ffe08a">
      {Array.from({ length: 12 }).map((_, index) => (
        <line
          key={index}
          x1="100"
          y1="28"
          x2="100"
          y2="19"
          transform={`rotate(${index * 30} 100 62)`}
          stroke="#fbbf24"
          strokeWidth="4"
          strokeLinecap="round"
        />
      ))}
      <circle cx="100" cy="62" r="24" fill="#ffd43b" />
      <circle cx="92" cy="58" r="3" fill={C.ink} />
      <circle cx="108" cy="58" r="3" fill={C.ink} />
      <path
        d="M92 68 Q100 75 108 68"
        stroke={C.ink}
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <g fill="#ffffff">
        <circle cx="40" cy="44" r="9" />
        <circle cx="52" cy="40" r="11" />
        <circle cx="64" cy="45" r="8" />
        <rect x="36" y="46" width="34" height="9" rx="4.5" />
      </g>
      <path
        d="M12 128 Q58 102 104 124 Q148 106 188 126 L188 136 Q188 142 180 142 L20 142 Q12 142 12 134 Z"
        fill="#86efac"
      />
      <Sparkle x={166} y={38} s={0.7} />
    </Frame>
  ),
  "good-evening": () => (
    <Frame bg="#e0e7ff" blob="#c7d2fe">
      <path d="M140 22 A22 22 0 1 0 164 56 A17 17 0 1 1 140 22 Z" fill="#fbbf24" />
      <Sparkle x={36} y={34} s={0.65} fill="#fde68a" />
      <Sparkle x={166} y={88} s={0.5} fill="#fde68a" />
      <Sparkle x={68} y={24} s={0.5} fill="#ffffff" />
      <path
        d="M12 136 Q56 108 100 128 Q142 110 188 132 L188 138 Q188 142 180 142 L20 142 Q12 142 12 136 Z"
        fill="#818cf8"
      />
      <rect x="56" y="82" width="60" height="48" rx="5" fill="#4338ca" />
      <path d="M48 86 L86 56 L124 86 Z" fill="#3730a3" />
      <rect x="70" y="92" width="17" height="17" rx="4" fill="#fde68a" />
      <path d="M78.5 92 V109 M70 100.5 H87" stroke="#4338ca" strokeWidth="2" />
      <rect x="96" y="104" width="14" height="26" rx="3" fill="#c7d2fe" />
      <rect x="108" y="58" width="9" height="22" rx="2" fill="#3730a3" />
      <circle cx="112.5" cy="53" r="4" fill="#ffffff" opacity="0.65" />
    </Frame>
  ),
  "goodbye-wave": () => (
    <Frame bg="#f0f9ff" blob="#fde68a">
      <Sparkle x={30} y={34} s={0.7} />
      <Person x={68} y={72} shirt={C.coral} />
      <path
        d="M90 86 Q112 78 114 58"
        stroke={C.coral}
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="115" cy="52" r="7.5" fill="#f6c9a8" />
      <path
        d="M124 42 Q131 48 128 58"
        stroke={C.sun}
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M132 35 Q143 44 138 60"
        stroke={C.sun}
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
      <g transform="translate(128 92) rotate(4)">
        <path
          d="M14 10 Q14 -2 22 -2 Q30 -2 30 10"
          stroke={C.grapeDeep}
          strokeWidth="4"
          fill="none"
        />
        <rect x="0" y="10" width="44" height="34" rx="8" fill={C.grape} />
        <rect x="5" y="18" width="14" height="7" rx="3.5" fill={C.sun} />
        <circle cx="10" cy="44" r="3" fill={C.ink} />
        <circle cx="34" cy="44" r="3" fill={C.ink} />
      </g>
    </Frame>
  ),
  "stay-well": () => (
    <Frame bg="#fefce8" blob="#fde68a">
      <rect x="128" y="46" width="12" height="24" rx="3" fill="#ffffff" />
      <path
        d="M134 38 C130 33 124 35 127 41 C128 44 134 48 134 48 C134 48 140 44 141 41 C144 35 138 33 134 38 Z"
        fill={C.coral}
        opacity="0.8"
      />
      <circle cx="140" cy="27" r="5" fill="#ffffff" opacity="0.75" />
      <path d="M48 80 L100 40 L152 80 Z" fill={C.coral} />
      <rect x="60" y="80" width="80" height="52" rx="6" fill="#ffffff" />
      <rect x="92" y="104" width="18" height="28" rx="4" fill={C.grape} />
      <circle cx="106" cy="118" r="1.8" fill={C.sun} />
      <path
        d="M100 100 C90 92 84 96 88 104 C91 109 100 114 100 114 C100 114 109 109 112 104 C116 96 110 92 100 100 Z"
        fill={C.sun}
      />
      <path
        d="M34 132 Q34 112 30 102"
        stroke="#16a34a"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cx="24" cy="106" rx="9" ry="5" transform="rotate(-28 24 106)" fill="#4ade80" />
      <ellipse cx="40" cy="114" rx="9" ry="5" transform="rotate(24 40 114)" fill="#4ade80" />
      <Sparkle x={166} y={36} s={0.6} />
    </Frame>
  ),
  "self-intro": () => (
    <Frame bg="#f5f3ff" blob="#ddd6fe">
      <Person x={64} y={74} shirt={C.grape} />
      <path
        d="M44 92 Q52 84 62 90"
        stroke={C.grape}
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M58 92 Q64 90 68 96"
        stroke="#f6c9a8"
        strokeWidth="8"
        strokeLinecap="round"
        fill="none"
      />
      <rect x="112" y="30" width="68" height="54" rx="16" fill="#ffffff" />
      <path d="M124 82 L116 96 L136 84 Z" fill="#ffffff" />
      <circle cx="130" cy="48" r="9" fill="#ddd6fe" />
      <circle cx="130" cy="46" r="3.5" fill={C.grape} />
      <path d="M124 54 Q130 49 136 54 Z" fill={C.grape} />
      <rect x="144" y="42" width="26" height="4" rx="2" fill="#c4b5fd" />
      <rect x="144" y="52" width="20" height="4" rx="2" fill="#e0dbff" />
      <rect x="124" y="66" width="44" height="4" rx="2" fill="#e9e5ff" />
      <Sparkle x={170} y={98} s={0.6} fill={C.coral} />
      <Sparkle x={28} y={36} s={0.6} />
    </Frame>
  ),
  "name-tag": () => (
    <Frame bg="#fff7ed" blob="#fed7aa">
      <path d="M70 10 L98 42" stroke={C.grape} strokeWidth="4" strokeLinecap="round" />
      <path d="M130 10 L102 42" stroke={C.grape} strokeWidth="4" strokeLinecap="round" />
      <g transform="rotate(-4 100 76)">
        <rect x="56" y="40" width="88" height="76" rx="14" fill="#ffffff" />
        <rect x="90" y="32" width="20" height="14" rx="5" fill={C.grape} />
        <circle cx="100" cy="42" r="3" fill="#ffffff" />
        <circle cx="84" cy="68" r="15" fill="#e0e7ff" />
        <circle cx="84" cy="65" r="5.5" fill={C.grape} />
        <path d="M75 79 Q84 71 93 79 Z" fill={C.grape} />
        <rect x="108" y="58" width="24" height="5" rx="2.5" fill="#c7d2fe" />
        <rect x="108" y="70" width="18" height="5" rx="2.5" fill="#dbeafe" />
        <rect x="72" y="92" width="56" height="5" rx="2.5" fill="#fed7aa" />
      </g>
      <Sparkle x={164} y={118} s={0.7} fill={C.coral} />
      <Sparkle x={32} y={38} s={0.7} />
    </Frame>
  ),
  student: () => (
    <Frame bg="#ecfeff" blob="#a5f3fc">
      <rect x="16" y="84" width="28" height="42" rx="10" fill={C.coral} />
      <rect x="21" y="96" width="14" height="12" rx="4" fill="#ffffff" opacity="0.35" />
      <Person x={56} y={72} shirt="#0ea5e9" />
      <path d="M44 82 Q50 88 50 98" stroke="#0369a1" strokeWidth="4" fill="none" />
      <g transform="translate(110 84)">
        <rect x="0" y="30" width="62" height="14" rx="5" fill={C.grape} />
        <rect x="4" y="20" width="58" height="14" rx="5" fill={C.sun} />
        <rect x="2" y="10" width="54" height="14" rx="5" fill={C.lime} />
        <path d="M10 17 H44 M12 27 H50 M8 37 H52" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      </g>
      <Sparkle x={174} y={40} s={0.7} />
      <Sparkle x={32} y={34} s={0.55} fill={C.coral} />
    </Frame>
  ),
  "thank-you": () => (
    <Frame bg="#fff1f2" blob="#fecdd3">
      <Sparkle x={34} y={40} s={0.8} fill="#fb7185" />
      <Sparkle x={168} y={42} s={0.7} />
      <Sparkle x={162} y={108} s={0.5} fill={C.coral} />
      <path
        d="M100 108 C56 80 52 54 72 44 C86 37 97 47 100 55 C103 47 114 37 128 44 C148 54 144 80 100 108 Z"
        fill="#fb7185"
      />
      <path
        d="M78 56 Q74 64 80 72"
        stroke="#ffffff"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M34 118 Q50 96 74 100 Q88 103 84 115 Q64 130 42 130 Q32 130 34 118 Z"
        fill="#f6c9a8"
      />
      <path
        d="M166 118 Q150 96 126 100 Q112 103 116 115 Q136 130 158 130 Q168 130 166 118 Z"
        fill="#f6c9a8"
      />
    </Frame>
  ),
  "excuse-me": () => (
    <Frame bg="#f0fdf4" blob="#bbf7d0">
      <Person x={72} y={76} shirt="#f59e0b" />
      <path
        d="M92 92 Q116 86 122 66"
        stroke="#f59e0b"
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="124" cy="58" r="8" fill="#f6c9a8" />
      <rect x="18" y="24" width="40" height="34" rx="14" fill="#ffffff" />
      <path d="M52 54 L64 64 L48 58 Z" fill="#ffffff" />
      <text
        x="38"
        y="49"
        textAnchor="middle"
        fontSize="22"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        fill={C.coral}
      >
        !
      </text>
      <path d="M20 112 H34 M16 122 H30" stroke={C.grape} strokeWidth="4" strokeLinecap="round" />
      <Sparkle x={166} y={104} s={0.6} />
    </Frame>
  ),
  please: () => (
    <Frame bg="#fdf2f8" blob="#fbcfe8">
      <Person x={86} y={72} shirt={C.grape} />
      <ellipse cx="82" cy="102" rx="7" ry="12" transform="rotate(18 82 102)" fill="#f6c9a8" />
      <ellipse cx="94" cy="102" rx="7" ry="12" transform="rotate(-18 94 102)" fill="#f6c9a8" />
      <path
        d="M152 46 C148 41 142 43 145 49 C146 52 152 56 152 56 C152 56 158 52 159 49 C162 43 156 41 152 46 Z"
        fill={C.coral}
      />
      <Sparkle x={36} y={40} s={0.75} />
      <Sparkle x={162} y={98} s={0.55} fill="#f472b6" />
    </Frame>
  ),
  apology: () => (
    <Frame bg="#eff6ff" blob="#bfdbfe">
      <g transform="rotate(18 84 92)">
        <Person x={78} y={76} shirt="#60a5fa" />
      </g>
      <path
        d="M34 64 Q26 78 30 94"
        stroke="#93c5fd"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M44 60 Q38 74 42 88"
        stroke="#bfdbfe"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M118 52 Q128 62 122 72 Q114 64 118 52 Z"
        fill="#38bdf8"
      />
      <Sparkle x={156} y={38} s={0.6} />
      <Sparkle x={162} y={112} s={0.5} fill={C.sky} />
    </Frame>
  ),
  okay: () => (
    <Frame bg="#ecfdf5" blob="#a7f3d0">
      <circle cx="100" cy="74" r="42" fill="#ffffff" />
      <circle
        cx="100"
        cy="74"
        r="42"
        fill="none"
        stroke="#86efac"
        strokeWidth="6"
        strokeDasharray="6 8"
        strokeLinecap="round"
      />
      <path
        d="M78 76 L93 92 L126 56"
        stroke="#16a34a"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Sparkle x={34} y={38} s={0.7} fill="#34d399" />
      <Sparkle x={166} y={110} s={0.65} />
    </Frame>
  ),
};

export function LessonIllustration({
  illustrationKey,
  fallbackText,
  languageCode,
  title,
  decorative = false,
  className,
}: {
  illustrationKey?: string | null;
  fallbackText?: string | null;
  languageCode?: string;
  title?: string;
  decorative?: boolean;
  className?: string;
}) {
  const resolved =
    illustrationKey && SCENE_KEYS.has(illustrationKey)
      ? illustrationKey
      : fallbackIllustrationKey(fallbackText, languageCode);
  const label =
    title ??
    (resolved.startsWith("number-")
      ? `Ilustrasi angka ${resolved.slice(7)}`
      : ILLUSTRATION_LABELS[resolved]);

  return (
    <svg
      viewBox="0 0 200 150"
      className={cn("h-auto w-full select-none", className)}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      {resolved.startsWith("number-") ? (
        <NumberScene n={Number(resolved.slice(7)) || 1} />
      ) : (
        (SCENES[resolved] ?? SCENES["greeting-wave"])()
      )}
    </svg>
  );
}
