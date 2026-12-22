"use client";

// Webcam pulse estimate (remote photoplethysmography) for the demo.
// Everything runs on the device: no network calls, nothing is uploaded.
// Method: MediaPipe finds the face, the forehead and both cheeks are averaged
// to one RGB sample per frame, the POS projection turns the three colour
// traces into one pulse signal, and a DFT scan from 45 to 180 bpm picks the
// dominant frequency. A demo estimate only, never a medical measurement.

import { useCallback, useEffect, useRef, useState } from "react";
import type { FaceDetector } from "@mediapipe/tasks-vision";

type Props = {
  onResult?: (bpm: number, confidence: number) => void;
  seconds?: number;
  className?: string;
};

type Phase = "idle" | "loading" | "capturing" | "done" | "error";

type Box = { x: number; y: number; w: number; h: number };

type Sample = { t: number; r: number; g: number; b: number };

type Analysis = { bpm: number; confidence: number };

const YELLOW = "#f4b53f";
const FS = 30;
const VIDEO_W = 640;
const VIDEO_H = 480;
const WEAK_CONFIDENCE = 0.15;
const NO_FACE_MS = 3000;

// ---------- signal processing ----------

function mean(a: number[], from = 0, to = a.length): number {
  let s = 0;
  for (let i = from; i < to; i++) s += a[i];
  return to > from ? s / (to - from) : 0;
}

function std(a: number[]): number {
  const m = mean(a);
  let s = 0;
  for (const v of a) s += (v - m) * (v - m);
  return Math.sqrt(s / Math.max(1, a.length));
}

/** Linear interpolation of irregular samples onto a uniform grid. */
function resample(ts: number[], vs: number[], t0: number, t1: number, fs: number): number[] {
  const out: number[] = [];
  const dt = 1000 / fs;
  let j = 0;
  for (let t = t0; t <= t1; t += dt) {
    while (j < ts.length - 2 && ts[j + 1] < t) j++;
    const ta = ts[j];
    const tb = ts[j + 1] ?? ta;
    const va = vs[j];
    const vb = vs[j + 1] ?? va;
    const k = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0;
    out.push(va + (vb - va) * k);
  }
  return out;
}

/** Centred moving average; the window shrinks at the edges. */
function movingAverage(a: number[], win: number): number[] {
  const half = Math.floor(win / 2);
  const out = new Array<number>(a.length);
  for (let i = 0; i < a.length; i++) {
    const lo = Math.max(0, i - half);
    const hi = Math.min(a.length, i + half + 1);
    out[i] = mean(a, lo, hi);
  }
  return out;
}

/** Remove slow drift (about 1 s moving average), then smooth out frame noise. */
function bandLimit(a: number[]): number[] {
  const trend = movingAverage(a, FS + 1);
  const detrended = a.map((v, i) => v - trend[i]);
  return movingAverage(detrended, 5);
}

/** POS (plane orthogonal to skin) projection over 1.6 s sliding windows. */
function pos(r: number[], g: number[], b: number[]): number[] {
  const n = r.length;
  const L = Math.round(1.6 * FS);
  const H = new Array<number>(n).fill(0);
  if (n < L) return H;
  for (let t = 0; t + L <= n; t++) {
    const mr = mean(r, t, t + L) || 1;
    const mg = mean(g, t, t + L) || 1;
    const mb = mean(b, t, t + L) || 1;
    const s1: number[] = [];
    const s2: number[] = [];
    for (let i = t; i < t + L; i++) {
      const rn = r[i] / mr;
      const gn = g[i] / mg;
      const bn = b[i] / mb;
      s1.push(gn - bn);
      s2.push(-2 * rn + gn + bn);
    }
    const sd2 = std(s2);
    const alpha = sd2 > 1e-9 ? std(s1) / sd2 : 0;
    const h = s1.map((v, i) => v + alpha * s2[i]);
    const hm = mean(h);
    for (let i = 0; i < L; i++) H[t + i] += h[i] - hm;
  }
  return H;
}

/** Hann-windowed DFT scan from 45 to 180 bpm in 0.5 bpm steps. */
function dominantRate(sig: number[]): Analysis {
  const n = sig.length;
  const m = mean(sig);
  const w = sig.map((v, i) => (v - m) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))));
  const bpms: number[] = [];
  const power: number[] = [];
  for (let bpm = 45; bpm <= 180; bpm += 0.5) {
    const f = bpm / 60;
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i++) {
      const ang = (2 * Math.PI * f * i) / FS;
      re += w[i] * Math.cos(ang);
      im -= w[i] * Math.sin(ang);
    }
    bpms.push(bpm);
    power.push(re * re + im * im);
  }
  let peak = 0;
  for (let i = 1; i < power.length; i++) if (power[i] > power[peak]) peak = i;
  const total = power.reduce((s, v) => s + v, 0);
  // Peak power counts the peak bin and two bins either side, because a pure
  // tone spreads over neighbouring bins at 0.5 bpm spacing.
  let peakPower = 0;
  for (let i = Math.max(0, peak - 2); i <= Math.min(power.length - 1, peak + 2); i++) peakPower += power[i];
  return { bpm: Math.round(bpms[peak]), confidence: total > 0 ? peakPower / total : 0 };
}

function analyse(samples: Sample[]): Analysis | null {
  if (samples.length < FS * 5) return null;
  const ts = samples.map((s) => s.t);
  const t0 = ts[0] + 1000; // skip the first second while auto exposure settles
  const t1 = ts[ts.length - 1];
  if (t1 - t0 < 4000) return null;
  const r = resample(ts, samples.map((s) => s.r), t0, t1, FS);
  const g = resample(ts, samples.map((s) => s.g), t0, t1, FS);
  const b = resample(ts, samples.map((s) => s.b), t0, t1, FS);
  const sig = bandLimit(pos(r, g, b));
  return dominantRate(sig);
}

// ---------- component ----------

export function CameraPulse({ onResult, seconds = 15, className }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [secondsLeft, setSecondsLeft] = useState(seconds);
  const [noFace, setNoFace] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Analysis | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const graphRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<FaceDetector | null>(null);
  const cancelLoopRef = useRef<(() => void) | null>(null);
  const graphTimerRef = useRef<number | null>(null);
  const stoppedRef = useRef(true);
  const onResultRef = useRef(onResult);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  const teardown = useCallback(() => {
    stoppedRef.current = true;
    cancelLoopRef.current?.();
    cancelLoopRef.current = null;
    if (graphTimerRef.current !== null) {
      window.clearInterval(graphTimerRef.current);
      graphTimerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    try {
      detectorRef.current?.close();
    } catch {
      // detector already closed
    }
    detectorRef.current = null;
  }, []);

  useEffect(() => teardown, [teardown]);

  const cancel = useCallback(() => {
    teardown();
    setNoFace(false);
    setPhase("idle");
  }, [teardown]);

  const start = useCallback(async () => {
    teardown();
    stoppedRef.current = false;
    setError("");
    setResult(null);
    setNoFace(false);
    setSecondsLeft(seconds);
    setPhase("loading");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: VIDEO_W, height: VIDEO_H },
      });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setError(
        name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access and try again."
          : name === "NotFoundError"
            ? "No camera was found on this device."
            : "The camera could not be started.",
      );
      setPhase("error");
      return;
    }
    if (stoppedRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    streamRef.current = stream;

    let detector: FaceDetector;
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
      detector = await vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/mediapipe/face.tflite" },
        runningMode: "VIDEO",
        minDetectionConfidence: 0.5,
      });
    } catch {
      if (!stoppedRef.current) {
        teardown();
        setError("The face detector could not be loaded.");
        setPhase("error");
      }
      return;
    }
    if (stoppedRef.current) {
      detector.close();
      return;
    }
    detectorRef.current = detector;

    const video = videoRef.current;
    if (!video) {
      teardown();
      return;
    }
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      // autoplay is allowed because the user pressed a button; ignore interruptions
    }
    if (stoppedRef.current) return;

    setPhase("capturing");

    const samples: Sample[] = [];
    const sampler = document.createElement("canvas");
    sampler.width = 24;
    sampler.height = 12;
    const sctx = sampler.getContext("2d", { willReadFrequently: true });
    const overlay = overlayRef.current;
    const octx = overlay?.getContext("2d") ?? null;

    let smooth: Box | null = null;
    let startTs = 0;
    let lastFaceTs = performance.now();
    let lastDetTs = 0;
    let lastVideoTime = -1;
    let shownLeft = seconds;
    let shownNoFace = false;
    let finished = false;

    const regionsFor = (b: Box): Box[] => [
      { x: b.x + b.w * 0.25, y: b.y + b.h * 0.05, w: b.w * 0.5, h: b.h * 0.2 }, // forehead
      { x: b.x + b.w * 0.1, y: b.y + b.h * 0.55, w: b.w * 0.22, h: b.h * 0.2 }, // left cheek
      { x: b.x + b.w * 0.68, y: b.y + b.h * 0.55, w: b.w * 0.22, h: b.h * 0.2 }, // right cheek
    ];

    const finish = () => {
      if (finished) return;
      finished = true;
      const out = analyse(samples);
      teardown();
      if (!out) {
        setError("Not enough clear signal. Face the camera in good light and try again.");
        setPhase("error");
        return;
      }
      setResult(out);
      setPhase("done");
      onResultRef.current?.(out.bpm, out.confidence);
    };

    const process = (now: number) => {
      if (stoppedRef.current || finished) return;
      if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
      lastVideoTime = video.currentTime;
      const vw = video.videoWidth || VIDEO_W;
      const vh = video.videoHeight || VIDEO_H;

      const ts = now > lastDetTs ? now : lastDetTs + 1;
      lastDetTs = ts;
      const res = detector.detectForVideo(video, ts);
      const bb = res.detections[0]?.boundingBox;

      octx?.clearRect(0, 0, overlay?.width ?? 0, overlay?.height ?? 0);

      if (bb) {
        const raw: Box = { x: bb.originX, y: bb.originY, w: bb.width, h: bb.height };
        smooth = smooth
          ? {
              x: smooth.x + (raw.x - smooth.x) * 0.5,
              y: smooth.y + (raw.y - smooth.y) * 0.5,
              w: smooth.w + (raw.w - smooth.w) * 0.5,
              h: smooth.h + (raw.h - smooth.h) * 0.5,
            }
          : raw;
        lastFaceTs = now;
        if (startTs === 0) startTs = now;

        const regions = regionsFor(smooth);
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let count = 0;
        if (sctx) {
          for (const reg of regions) {
            const sx = Math.max(0, Math.min(vw - 2, reg.x));
            const sy = Math.max(0, Math.min(vh - 2, reg.y));
            const sw = Math.max(2, Math.min(vw - sx, reg.w));
            const sh = Math.max(2, Math.min(vh - sy, reg.h));
            sctx.drawImage(video, sx, sy, sw, sh, 0, 0, sampler.width, sampler.height);
            const px = sctx.getImageData(0, 0, sampler.width, sampler.height).data;
            for (let i = 0; i < px.length; i += 4) {
              sr += px[i];
              sg += px[i + 1];
              sb += px[i + 2];
              count++;
            }
          }
        }
        if (count > 0) samples.push({ t: now, r: sr / count, g: sg / count, b: sb / count });

        if (octx) {
          octx.lineWidth = 2;
          octx.strokeStyle = YELLOW;
          octx.strokeRect(smooth.x, smooth.y, smooth.w, smooth.h);
          octx.setLineDash([6, 4]);
          for (const reg of regions) octx.strokeRect(reg.x, reg.y, reg.w, reg.h);
          octx.setLineDash([]);
        }
      }

      const missing = now - lastFaceTs > NO_FACE_MS;
      if (missing !== shownNoFace) {
        shownNoFace = missing;
        setNoFace(missing);
      }

      if (startTs > 0) {
        const left = Math.max(0, Math.ceil(seconds - (now - startTs) / 1000));
        if (left !== shownLeft) {
          shownLeft = left;
          setSecondsLeft(left);
        }
        if (now - startTs >= seconds * 1000) finish();
      }
    };

    const schedule = () => {
      if (stoppedRef.current || finished) return;
      if ("requestVideoFrameCallback" in video) {
        const h = video.requestVideoFrameCallback(() => {
          process(performance.now());
          schedule();
        });
        cancelLoopRef.current = () => video.cancelVideoFrameCallback(h);
      } else {
        const h = requestAnimationFrame(() => {
          process(performance.now());
          schedule();
        });
        cancelLoopRef.current = () => cancelAnimationFrame(h);
      }
    };
    schedule();

    // Live mini graph of the filtered green channel (inverted so beats point up).
    graphTimerRef.current = window.setInterval(() => {
      const canvas = graphRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const recent = samples.slice(-180).map((s) => s.g);
      if (recent.length < 40) return;
      const f = bandLimit(recent).slice(15, -15);
      let peak = 1e-6;
      for (const v of f) peak = Math.max(peak, Math.abs(v));
      ctx.strokeStyle = YELLOW;
      ctx.lineWidth = 2;
      ctx.beginPath();
      f.forEach((v, i) => {
        const x = (i / (f.length - 1)) * canvas.width;
        const y = canvas.height / 2 - (-v / peak) * (canvas.height / 2 - 4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }, 100);
  }, [seconds, teardown]);

  const showVideo = phase === "loading" || phase === "capturing";
  const progress = Math.min(1, Math.max(0, 1 - secondsLeft / seconds));

  return (
    <div className={`mx-auto flex w-full max-w-md flex-col items-center gap-4 ${className ?? ""}`}>
      <div
        className={`${showVideo ? "block" : "hidden"} relative w-full overflow-hidden rounded-3xl border border-white/15 bg-black`}
        style={{ aspectRatio: `${VIDEO_W} / ${VIDEO_H}` }}
      >
        <div className="absolute inset-0 -scale-x-100">
          <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          <canvas
            ref={overlayRef}
            width={VIDEO_W}
            height={VIDEO_H}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        </div>
        {phase === "capturing" && (
          <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
            <span className="h-2 w-2 rounded-full motion-safe:animate-pulse" style={{ background: YELLOW }} />
            {secondsLeft}s
          </div>
        )}
        {phase === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-sm text-white">
            Starting the camera
          </div>
        )}
      </div>

      {phase === "capturing" && (
        <>
          <canvas ref={graphRef} width={320} height={60} className="h-[60px] w-full max-w-xs rounded-xl bg-white/5" />
          <div className="h-1 w-full max-w-xs overflow-hidden rounded-full bg-white/10">
            <div className="h-full" style={{ width: `${progress * 100}%`, background: YELLOW }} />
          </div>
          <p className="text-center text-sm text-white/80">
            {noFace ? "No face found. Face the camera in good light." : "Hold still and look at the camera"}
          </p>
          <button
            type="button"
            onClick={cancel}
            className="rounded-full border border-white/20 px-4 py-1.5 text-sm text-white/80 hover:bg-white/10"
          >
            Cancel
          </button>
        </>
      )}

      {phase === "idle" && (
        <>
          <button
            type="button"
            onClick={() => void start()}
            className="rounded-full px-6 py-3 text-base font-semibold text-black"
            style={{ background: YELLOW }}
          >
            Read my pulse
          </button>
          <p className="max-w-xs text-center text-xs text-white/60">
            Uses your camera for about {seconds} seconds. Video stays on this device and is never uploaded.
          </p>
        </>
      )}

      {phase === "error" && (
        <>
          <p className="text-center text-sm text-white">{error}</p>
          <button
            type="button"
            onClick={() => void start()}
            className="rounded-full px-5 py-2 text-sm font-semibold text-black"
            style={{ background: YELLOW }}
          >
            Try again
          </button>
        </>
      )}

      {phase === "done" && result && (
        <>
          <p className="text-6xl font-bold text-white">
            {result.bpm} <span className="text-2xl font-medium text-white/70">bpm</span>
          </p>
          <p className="text-sm text-white/70">Camera estimate, not a medical reading</p>
          {result.confidence < WEAK_CONFIDENCE && (
            <p className="text-center text-xs text-white/50">The signal was weak. Try again in brighter, even light.</p>
          )}
          <button
            type="button"
            onClick={() => void start()}
            className="rounded-full px-5 py-2 text-sm font-semibold text-black"
            style={{ background: YELLOW }}
          >
            Try again
          </button>
        </>
      )}
    </div>
  );
}
