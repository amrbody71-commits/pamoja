"use client";

import { useEffect, useRef, useState } from "react";
import { DOCTOR_MESSAGES, mediaFor, type MessageKey } from "@/lib/doctor-messages";

/**
 * Dr Okello speaking to the patient. Plays VEED's lip-synced video when it exists in /public/media,
 * otherwise his portrait with his ElevenLabs voice. The patient taps to play (browsers need a tap for sound).
 */
export function DoctorMessage({ messageKey, lang, autoPlay = false }: { messageKey: MessageKey; lang: "sw" | "en"; autoPlay?: boolean }) {
  const { audio, video } = mediaFor(messageKey);
  const [hasVideo, setHasVideo] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const text = DOCTOR_MESSAGES[messageKey][lang];

  useEffect(() => {
    let stop = false;
    fetch(video, { method: "HEAD" })
      .then((r) => !stop && setHasVideo(r.ok && (r.headers.get("content-type") ?? "").includes("video")))
      .catch(() => !stop && setHasVideo(false));
    return () => {
      stop = true;
    };
  }, [video]);

  useEffect(() => {
    if (!autoPlay || hasVideo === null) return;
    const el = hasVideo ? videoRef.current : audioRef.current;
    void el?.play().catch(() => {});
  }, [autoPlay, hasVideo]);

  function play() {
    const el = hasVideo ? videoRef.current : audioRef.current;
    if (!el) return;
    if (playing) el.pause();
    else {
      el.currentTime = done ? 0 : el.currentTime;
      void el.play().catch(() => {});
    }
  }

  const events = {
    onPlay: () => {
      setPlaying(true);
      setDone(false);
    },
    onPause: () => setPlaying(false),
    onEnded: () => {
      setPlaying(false);
      setDone(true);
    },
  };

  return (
    <figure className="relative overflow-hidden rounded-[28px] bg-ink text-white shadow-[0_20px_40px_-22px_rgba(15,30,26,0.8)]">
      <div className="relative aspect-[4/4.2] w-full">
        {hasVideo ? (
          <video ref={videoRef} src={video} playsInline preload="auto" poster="/people/okello.webp" className="absolute inset-0 size-full object-cover" {...events} />
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/people/okello.webp"
              alt="Dr Okello"
              className={`absolute inset-0 size-full object-cover transition-transform duration-[2000ms] ${playing ? "scale-[1.04]" : "scale-100"}`}
            />
            <audio ref={audioRef} src={audio} preload="auto" {...events} />
            {playing ? <span aria-hidden className="absolute inset-0 animate-pulse bg-gradient-to-t from-scrub/40 to-transparent" /> : null}
          </>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-4 pt-16">
          <p className="text-[13px] font-semibold text-signal">{lang === "sw" ? "Daktari Okello" : "Dr Okello"}</p>
          <p className="mt-1 text-[16px] font-medium leading-snug">{text}</p>
        </div>
        <button
          type="button"
          onClick={play}
          aria-label={playing ? "Pause the message" : "Play Dr Okello's message"}
          className="absolute right-3 top-3 flex h-11 items-center gap-2 rounded-full bg-white/90 px-4 text-[14px] font-semibold text-ink outline-none backdrop-blur focus-visible:ring-2 focus-visible:ring-signal"
        >
          {playing ? (
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
            </svg>
          )}
          {playing ? (lang === "sw" ? "Simamisha" : "Pause") : done ? (lang === "sw" ? "Sikiliza tena" : "Play again") : lang === "sw" ? "Sikiliza" : "Listen"}
        </button>
      </div>
    </figure>
  );
}
