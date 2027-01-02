"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Volume2 } from "lucide-react";
import { toast } from "sonner";
import { speechLocaleFor } from "@/lib/format";
import { cn } from "@/lib/utils";

const subscribe = () => () => {};
const getSnapshot = () =>
  typeof window !== "undefined" && "speechSynthesis" in window;
const getServerSnapshot = () => false;

/**
 * Pronunciation helper backed by the browser Web Speech API. Renders nothing
 * when the browser has no speech synthesizer, so the UI never shows a dead
 * control. No audio is fetched or uploaded; playback stays on the device.
 */
export function SpeakButton({
  text,
  languageCode,
  tone = "light",
  className,
}: {
  text: string;
  languageCode: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  const supported = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported || text.trim().length === 0) return null;

  function handleSpeak() {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = speechLocaleFor(languageCode);
      utterance.rate = 0.85;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = (event) => {
        setSpeaking(false);
        if (event.error === "interrupted" || event.error === "canceled") {
          return;
        }
        toast.error("Suara untuk bahasa ini belum tersedia di perangkatmu.");
      };
      synth.speak(utterance);
    } catch {
      setSpeaking(false);
      toast.error("Suara untuk bahasa ini belum tersedia di perangkatmu.");
    }
  }

  return (
    <button
      type="button"
      onClick={handleSpeak}
      aria-label={`Dengarkan pengucapan ${text}`}
      className={cn(
        "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-grape/30",
        tone === "dark"
          ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
          : "border-line bg-white text-ink shadow-[0_2px_0_0_#e6e1f9] hover:border-grape/40 hover:text-grape-deep",
        className,
      )}
    >
      <Volume2 className={cn("size-3.5", speaking && "animate-pulse")} />
      {speaking ? "Memutar..." : "Dengarkan"}
    </button>
  );
}
