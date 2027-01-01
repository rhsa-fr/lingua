import { cn } from "@/lib/utils";

/**
 * Lingua's original SVG buddy: a rounded clay cat reading a bilingual book.
 * Purely decorative, so it is hidden from assistive technology.
 */
export function Mascot({
  className,
  bubble = "Aa",
}: {
  className?: string;
  bubble?: string | null;
}) {
  return (
    <svg
      viewBox="0 0 300 250"
      aria-hidden="true"
      className={cn("h-auto w-full overflow-visible", className)}
    >
      <defs>
        <linearGradient id="mascot-face" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFDF5" />
          <stop offset="100%" stopColor="#FFF3D6" />
        </linearGradient>
      </defs>

      <g className="animate-float">
        <path
          d="M34 34 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 z"
          fill="#FFD43B"
          stroke="#1F1B4E"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </g>
      <g className="animate-float-slow">
        <circle
          cx="26"
          cy="140"
          r="7"
          fill="#5CC8FF"
          stroke="#1F1B4E"
          strokeWidth="3"
        />
        <path
          d="M254 176 q10 -12 20 0"
          fill="none"
          stroke="#FF7A59"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M40 196 l5 8 8 5 -8 5 -5 8 -5 -8 -8 -5 8 -5 z"
          fill="#C9F158"
          stroke="#1F1B4E"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </g>

      {/* Ears */}
      <path
        d="M78 96 L58 38 Q55 28 67 31 L118 55 Z"
        fill="#4F46E5"
        stroke="#312E81"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M83 80 L72 48 L101 62 Z" fill="#FFD43B" />
      <path
        d="M214 96 L234 38 Q237 28 225 31 L174 55 Z"
        fill="#4F46E5"
        stroke="#312E81"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M209 80 L220 48 L191 62 Z" fill="#FFD43B" />

      {/* Head */}
      <rect
        x="46"
        y="62"
        width="200"
        height="166"
        rx="78"
        fill="#4F46E5"
        stroke="#312E81"
        strokeWidth="5"
      />
      {/* Soft highlight on clay forehead */}
      <path
        d="M92 88 q22 -14 48 -12"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.28"
        strokeWidth="8"
        strokeLinecap="round"
      />

      {/* Face */}
      <ellipse cx="146" cy="150" rx="70" ry="54" fill="url(#mascot-face)" />
      <circle cx="120" cy="140" r="11" fill="#1F1B4E" />
      <circle cx="172" cy="140" r="11" fill="#1F1B4E" />
      <circle cx="124" cy="136" r="3.5" fill="#FFFFFF" />
      <circle cx="176" cy="136" r="3.5" fill="#FFFFFF" />
      <ellipse cx="101" cy="160" rx="10" ry="6" fill="#FF7A59" opacity="0.7" />
      <ellipse cx="191" cy="160" rx="10" ry="6" fill="#FF7A59" opacity="0.7" />
      <path d="M141 149 h10 l-5 6 z" fill="#FF7A59" />
      <path
        d="M133 162 q13 12 26 0"
        fill="none"
        stroke="#1F1B4E"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Bilingual book */}
      <path
        d="M70 196 q39 -12 76 4 q37 -16 76 -4 v30 q-39 -12 -76 4 q-37 -16 -76 -4 z"
        fill="#FFFFFF"
        stroke="#312E81"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M146 200 v30"
        stroke="#312E81"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M92 212 h28 M92 220 h20"
        stroke="#E3DDF8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M172 212 h28 M180 220 h20"
        stroke="#E3DDF8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle
        cx="74"
        cy="211"
        r="13"
        fill="#4F46E5"
        stroke="#312E81"
        strokeWidth="4"
      />
      <circle
        cx="218"
        cy="211"
        r="13"
        fill="#4F46E5"
        stroke="#312E81"
        strokeWidth="4"
      />

      {/* Speech bubble sits on top like a sticker */}
      {bubble ? (
        <g className="animate-float-slow">
          <circle cx="196" cy="52" r="4" fill="#C9F158" />
          <circle cx="204" cy="44" r="2.5" fill="#C9F158" />
          <rect
            x="212"
            y="8"
            width="82"
            height="48"
            rx="18"
            fill="#C9F158"
            stroke="#1F1B4E"
            strokeWidth="4"
          />
          <text
            x="253"
            y="40"
            textAnchor="middle"
            fontSize="23"
            fontWeight="800"
            fill="#1F1B4E"
            fontFamily="var(--font-baloo), system-ui, sans-serif"
          >
            {bubble}
          </text>
        </g>
      ) : null}
    </svg>
  );
}
