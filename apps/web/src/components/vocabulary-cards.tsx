"use client";

import { motion, useReducedMotion } from "motion/react";
import { LessonIllustration } from "@/components/illustration";
import { SpeakButton } from "@/components/speak-button";
import type { VocabularyItemView } from "@/lib/types";

/**
 * Structured vocabulary cards used by lesson blocks. Each card pairs an inline
 * SVG scene with the term, pronunciation hints, meaning, example and optional
 * device speech. Motion is skipped when the user prefers reduced motion.
 */
export function VocabularyShowcase({
  items,
  languageCode,
  textDirection,
  showRomanization = true,
}: {
  items: VocabularyItemView[];
  languageCode: string;
  textDirection: string;
  showRomanization?: boolean;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {items.map((item, index) => {
        const speakText =
          languageCode === "ja" && item.reading ? item.reading : item.term;
        return (
          <motion.li
            key={item.id}
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.3,
              delay: Math.min(index, 5) * 0.05,
              ease: "easeOut",
            }}
            className="clay-card flex flex-col rounded-[1.4rem] border-2 border-line bg-white p-3.5"
          >
            <div className="overflow-hidden rounded-[1.1rem] bg-paper p-2">
              <LessonIllustration
                illustrationKey={item.illustration_key}
                fallbackText={`${item.term} ${item.definition}`}
                languageCode={languageCode}
                title={`Ilustrasi ${item.term}`}
                className="mx-auto max-w-[196px]"
              />
            </div>

            <div className="mt-3 flex flex-1 flex-col text-center">
              <div dir={textDirection} lang={languageCode}>
                <p className="font-display text-2xl leading-tight font-extrabold break-words text-ink">
                  {item.term}
                </p>
                {item.reading && item.reading !== item.term ? (
                  <p className="mt-0.5 text-sm font-bold text-ink-soft">
                    {item.reading}
                  </p>
                ) : null}
              </div>

              {showRomanization && item.romanization ? (
                <p className="mt-1 text-xs font-bold tracking-wide text-grape-deep">
                  {item.romanization}
                </p>
              ) : null}

              <p className="mt-2 text-base leading-snug font-extrabold text-ink">
                {item.definition}
              </p>

              {item.part_of_speech ? (
                <div className="mt-2 flex justify-center">
                  <span className="rounded-full bg-grape-soft px-2.5 py-0.5 text-[10px] font-extrabold text-grape-deep">
                    {item.part_of_speech}
                  </span>
                </div>
              ) : null}

              {item.example_sentence ? (
                <div className="mt-3 rounded-xl border-2 border-line bg-paper p-2.5 text-start">
                  <p
                    dir={textDirection}
                    lang={languageCode}
                    className="text-sm leading-snug font-bold text-ink"
                  >
                    {item.example_sentence}
                  </p>
                  {item.example_translation ? (
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                      {item.example_translation}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-auto flex justify-center pt-3">
                <SpeakButton text={speakText} languageCode={languageCode} />
              </div>
            </div>
          </motion.li>
        );
      })}
    </ul>
  );
}
