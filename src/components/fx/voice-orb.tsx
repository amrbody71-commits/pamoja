"use client";

import { useEffect, useRef } from "react";

type VoiceOrbProps = {
  stream?: MediaStream | null;
  active: boolean;
  size?: number;
  className?: string;
};

const CSS = `
@keyframes vo-morph-a {
  0%, 100% { border-radius: 60% 40% 30% 70% / 60% 30% 70% 40%; }
  33% { border-radius: 30% 60% 70% 40% / 50% 60% 30% 60%; }
  66% { border-radius: 50% 50% 33% 67% / 55% 27% 73% 45%; }
}
@keyframes vo-morph-b {
  0%, 100% { border-radius: 40% 60% 60% 40% / 70% 30% 70% 30%; }
  50% { border-radius: 65% 35% 40% 60% / 35% 65% 40% 60%; }
}
@keyframes vo-morph-c {
  0%, 100% { border-radius: 55% 45% 65% 35% / 45% 55% 45% 55%; }
  25% { border-radius: 35% 65% 45% 55% / 60% 40% 60% 40%; }
  75% { border-radius: 70% 30% 50% 50% / 40% 60% 35% 65%; }
}
@keyframes vo-morph-d {
  0%, 100% { border-radius: 50% 50% 50% 50% / 50% 50% 50% 50%; }
  40% { border-radius: 42% 58% 60% 40% / 58% 42% 55% 45%; }
  70% { border-radius: 60% 40% 45% 55% / 45% 60% 40% 55%; }
}
@keyframes vo-spin {
  from { rotate: 0deg; }
  to { rotate: 360deg; }
}
@keyframes vo-fade {
  0%, 100% { opacity: 0.7; }
  50% { opacity: 1; }
}
.vo-blob {
  position: absolute;
  inset: 0;
  mix-blend-mode: screen;
  will-change: border-radius, rotate;
}
.vo-a { animation: vo-morph-a 9s ease-in-out infinite, vo-spin 22s linear infinite; }
.vo-b { animation: vo-morph-b 7s ease-in-out infinite, vo-spin 17s linear infinite reverse; }
.vo-c { animation: vo-morph-c 11s ease-in-out infinite, vo-spin 28s linear infinite; }
.vo-d { animation: vo-morph-d 5.5s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .vo-blob { animation: vo-fade 4s ease-in-out infinite !important; border-radius: 50% !important; }
  .vo-ring { display: none; }
}
`;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Speech-like loudness in 0..1 for when no stream is available. */
function simulateLoudness(t: number): number {
  const syllable =
    0.5 +
    0.5 * Math.sin(t * 9.1) * Math.sin(t * 3.7 + 0.8) +
    0.25 * Math.sin(t * 15.3 + 2.1);
  const phrase = Math.sin(t * 0.95) + Math.sin(t * 0.41 + 1.3);
  const gate = clamp01((phrase + 0.5) * 1.4); // natural pauses
  const noise = (Math.random() - 0.5) * 0.18;
  return clamp01((syllable * 0.75 + noise) * gate);
}

export function VoiceOrb({ stream = null, active, size = 132, className }: VoiceOrbProps) {
  const scaleRef = useRef<HTMLDivElement>(null);
  const ring0 = useRef<HTMLDivElement>(null);
  const ring1 = useRef<HTMLDivElement>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  // Audio graph: rebuilt whenever the stream changes. Tracks are never stopped here.
  useEffect(() => {
    if (!stream) {
      analyserRef.current = null;
      return;
    }
    const Ctor: typeof AudioContext | undefined =
      typeof window !== "undefined"
        ? (window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        : undefined;
    if (!Ctor) {
      analyserRef.current = null;
      return;
    }
    let ctx: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    try {
      ctx = new Ctor();
      source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0;
      source.connect(analyser);
      analyserRef.current = analyser;
      void ctx.resume().catch(() => undefined);
    } catch {
      analyserRef.current = null;
    }
    return () => {
      analyserRef.current = null;
      try {
        source?.disconnect();
      } catch {
        /* already disconnected */
      }
      if (ctx && ctx.state !== "closed") void ctx.close().catch(() => undefined);
    };
  }, [stream]);

  // Animation loop: writes to refs only.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = mq.matches;
    const onMq = (e: MediaQueryListEvent) => {
      reduced = e.matches;
    };
    mq.addEventListener("change", onMq);

    let buf: Float32Array<ArrayBuffer> | null = null;
    let raf = 0;
    let smooth = 0;
    let mix = 0; // 0 = idle breathing, 1 = live scale
    let lastRipple = -1e9;
    let nextRing = 0;
    let prev = performance.now();
    const t0 = prev;

    const emit = () => {
      const el = nextRing === 0 ? ring0.current : ring1.current;
      nextRing = 1 - nextRing;
      if (!el || typeof el.animate !== "function") return;
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          { transform: "scale(0.8)", opacity: 0.55 },
          { transform: "scale(1.9)", opacity: 0 },
        ],
        { duration: 1300, easing: "cubic-bezier(0.2, 0.6, 0.3, 1)", fill: "none" },
      );
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const t = (now - t0) / 1000;
      const isActive = activeRef.current;

      let raw = 0;
      if (isActive) {
        const analyser = analyserRef.current;
        if (analyser) {
          if (!buf || buf.length !== analyser.fftSize) {
            buf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
          }
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          raw = clamp01(Math.sqrt(sum / buf.length) * 5.5);
        } else {
          raw = simulateLoudness(t);
        }
      }
      // Exponential moving average: fast attack, slower release.
      const k = 1 - Math.exp(-dt * (raw > smooth ? 24 : 7));
      smooth += (raw - smooth) * k;
      mix += ((isActive ? 1 : 0) - mix) * (1 - Math.exp(-dt * 4));

      const breathe = 0.98 + 0.02 * Math.sin(t * ((Math.PI * 2) / 4.5)); // 0.96..1.0
      const live = 1 + smooth * 0.35;
      const scale = reduced ? 1 : breathe + (live - breathe) * mix;
      const el = scaleRef.current;
      if (el) el.style.transform = `scale(${scale.toFixed(4)})`;

      if (!reduced && isActive && smooth > 0.5 && now - lastRipple >= 450) {
        lastRipple = now;
        emit();
      }
    };
    raf = requestAnimationFrame(frame);

    const r0 = ring0.current;
    const r1 = ring1.current;
    return () => {
      cancelAnimationFrame(raf);
      mq.removeEventListener("change", onMq);
      r0?.getAnimations().forEach((a) => a.cancel());
      r1?.getAnimations().forEach((a) => a.cancel());
    };
  }, []);

  const blob = (inset: string, bg: string, blur: number, cls: string) => (
    <div
      className={`vo-blob ${cls}`}
      style={{ inset, background: bg, filter: `blur(${blur}px)` }}
    />
  );

  return (
    <div
      className={`relative isolate inline-flex shrink-0 items-center justify-center ${className ?? ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <style>{CSS}</style>
      <div
        ref={ring0}
        className="vo-ring pointer-events-none absolute rounded-full"
        style={{
          inset: "14%",
          opacity: 0,
          border: "1.5px solid rgba(46,158,104,0.7)",
          boxShadow: "0 0 18px rgba(244,181,63,0.25)",
        }}
      />
      <div
        ref={ring1}
        className="vo-ring pointer-events-none absolute rounded-full"
        style={{
          inset: "14%",
          opacity: 0,
          border: "1.5px solid rgba(46,158,104,0.7)",
          boxShadow: "0 0 18px rgba(244,181,63,0.25)",
        }}
      />
      <div
        ref={scaleRef}
        className="absolute inset-0"
        style={{ transformOrigin: "50% 50%", willChange: "transform" }}
      >
        {blob("10%", "radial-gradient(circle at 40% 40%, #1f6a5a 0%, #174d42 55%, transparent 75%)", size * 0.06, "vo-a")}
        {blob("14%", "radial-gradient(circle at 60% 35%, #2e9e68 0%, #1f6a5a 50%, transparent 72%)", size * 0.05, "vo-b")}
        {blob("22%", "radial-gradient(circle at 45% 60%, #f4b53f 0%, rgba(244,181,63,0.35) 45%, transparent 70%)", size * 0.07, "vo-c")}
        {blob("34%", "radial-gradient(circle at 50% 50%, #2e9e68 0%, rgba(46,158,104,0.4) 50%, transparent 72%)", size * 0.04, "vo-d")}
        <div
          className="vo-blob vo-d"
          style={{
            inset: "42%",
            background: "radial-gradient(circle, #ffffff 0%, rgba(255,255,240,0.85) 35%, transparent 72%)",
            filter: `blur(${Math.max(2, size * 0.03)}px)`,
          }}
        />
      </div>
    </div>
  );
}
