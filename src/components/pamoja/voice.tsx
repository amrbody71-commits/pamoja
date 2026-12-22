"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

function bars(n: number, seed: number) {
  return Array.from({ length: n }, (_, i) => {
    const v = Math.abs(Math.sin(i * 0.9 + seed) * 0.6 + Math.sin(i * 2.3 + seed * 2) * 0.4);
    return 0.18 + v * 0.82;
  });
}

/** A voice note: play button, waveform that fills as it plays, duration. */
export function VoiceNote({ seconds, seed = 1, tone = "dark", src }: { seconds: number; seed?: number; tone?: "dark" | "light"; src?: string }) {
  const heights = useMemo(() => bars(38, seed), [seed]);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const raf = useRef<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    audio.current?.pause();
  }, []);

  function toggle() {
    if (playing) {
      setPlaying(false);
      audio.current?.pause();
      if (raf.current) cancelAnimationFrame(raf.current);
      return;
    }
    setPlaying(true);
    if (src) {
      audio.current = audio.current ?? new Audio(src);
      audio.current.currentTime = 0;
      void audio.current.play().catch(() => {});
    }
    const start = performance.now() - progress * seconds * 1000;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / (seconds * 1000));
      setProgress(p);
      if (p < 1) raf.current = requestAnimationFrame(step);
      else {
        setPlaying(false);
        setProgress(0);
      }
    };
    raf.current = requestAnimationFrame(step);
  }

  const dark = tone === "dark";

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-signal",
          dark ? "bg-signal text-ink" : "bg-scrub text-white",
        )}
      >
        {playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="ml-0.5 size-4" fill="currentColor" />}
      </button>
      <div className="flex h-9 flex-1 items-center gap-[2.5px]" aria-hidden>
        {heights.map((h, i) => {
          const on = i / heights.length < progress;
          return (
            <span
              key={i}
              className="w-[3px] rounded-full transition-colors duration-150"
              style={{
                height: `${h * 100}%`,
                background: on ? "var(--color-signal)" : dark ? "rgba(255,255,255,0.32)" : "rgba(15,30,26,0.22)",
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

/** Live recording bars, animated while the mic is open. */
export function RecordingBars() {
  const heights = useMemo(() => bars(26, 4), []);
  return (
    <div className="flex h-8 flex-1 items-center gap-[3px]" aria-hidden>
      {heights.map((h, i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-flame"
          style={{ height: `${30 + h * 70}%`, animation: `pulse-bar 0.9s ${(i % 7) * 0.09}s ease-in-out infinite alternate` }}
        />
      ))}
      <style>{`@keyframes pulse-bar{from{transform:scaleY(.35)}to{transform:scaleY(1)}}`}</style>
    </div>
  );
}
