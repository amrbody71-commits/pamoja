"use client";

import { useEffect, useRef } from "react";
import { beatPhase, ecg } from "@/lib/beat";

type EcgProps = {
  bpm: number;
  alive?: boolean;
  color?: string;
  className?: string;
};

const SWEEP_SECONDS = 2.4;
const GAP_PX = 14;
const PAD_PX = 6;
const V_MIN = -0.3;
const V_MAX = 1.0;
const FLAT_COLOR = "#5c6b66";

type Live = { bpm: number; alive: boolean; color: string };

export function Ecg({ bpm, alive = true, color = "#ff5a6e", className }: EcgProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveRef = useRef<Live>({ bpm, alive, color });

  // Latest props are read by the draw loop without restarting it.
  useEffect(() => {
    liveRef.current = { bpm, alive, color };
  });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let width = 1;
    let height = 1;
    let buf = new Float32Array(1).fill(Number.NaN);
    let head = 0; // float cursor x in CSS px
    let lastNow: number | null = null;
    let frame = 0;
    let visible = true;
    let reduced = motionQuery.matches;

    const valueAt = (seconds: number): number => {
      const live = liveRef.current;
      if (live.alive) return ecg(beatPhase(live.bpm, seconds));
      const noise =
        0.012 * Math.sin(seconds * 37.1) +
        0.008 * Math.sin(seconds * 91.7 + 1.3) +
        (Math.random() - 0.5) * 0.01;
      return 0.04 + noise;
    };

    const toY = (v: number): number => {
      const t = (v - V_MIN) / (V_MAX - V_MIN);
      return PAD_PX + (1 - t) * Math.max(1, height - PAD_PX * 2);
    };

    const stroke = (live: Live) => {
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = live.alive ? live.color : FLAT_COLOR;
    };

    // Draws the buffer as segments, skipping NaN columns and the erase gap.
    const drawBuffer = (gapStart: number, gapLen: number) => {
      const live = liveRef.current;
      ctx.clearRect(0, 0, width, height);
      stroke(live);

      const path = new Path2D();
      let pen = false;
      for (let c = 0; c < width; c++) {
        const y = buf[c];
        const ahead = gapLen > 0 ? (c - gapStart + width) % width : width;
        const inGap = gapLen > 0 && ahead > 0 && ahead <= gapLen;
        if (Number.isNaN(y) || inGap) {
          pen = false;
          continue;
        }
        if (pen) path.lineTo(c + 0.5, y);
        else {
          path.moveTo(c + 0.5, y);
          pen = true;
        }
      }

      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 5;
      ctx.stroke(path);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.75;
      ctx.stroke(path);
    };

    const drawHead = (col: number) => {
      const y = buf[col];
      if (Number.isNaN(y)) return;
      const live = liveRef.current;
      const c = live.alive ? live.color : FLAT_COLOR;
      ctx.save();
      ctx.shadowColor = c;
      ctx.shadowBlur = 8;
      ctx.fillStyle = live.alive ? "#ffffff" : c;
      ctx.beginPath();
      ctx.arc(col + 0.5, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawStatic = () => {
      const live = liveRef.current;
      for (let c = 0; c < width; c++) {
        if (live.alive) {
          const phase = (c / width + 0.56) % 1;
          buf[c] = toY(ecg(phase));
        } else {
          buf[c] = toY(valueAt(c * 0.05));
        }
      }
      drawBuffer(0, 0);
    };

    const tick = () => {
      frame = 0;
      if (!visible || reduced) return;
      const now = performance.now() / 1000;
      const speed = width / SWEEP_SECONDS;
      if (lastNow === null) lastNow = now;
      const dt = Math.min(now - lastNow, 0.5);
      lastNow = now;

      const next = head + speed * dt;
      const from = Math.floor(head) + 1;
      const to = Math.min(Math.floor(next), from + width);
      for (let c = from; c <= to; c++) {
        const t = now - (next - c) / speed;
        buf[((c % width) + width) % width] = toY(valueAt(t));
      }
      head = next >= width ? next - width * Math.floor(next / width) : next;

      const col = Math.min(width - 1, Math.floor(head));
      drawBuffer(col, GAP_PX);
      drawHead(col);
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame === 0 && visible && !reduced) {
        lastNow = null;
        frame = requestAnimationFrame(tick);
      }
    };

    const stop = () => {
      if (frame !== 0) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buf = new Float32Array(width).fill(Number.NaN);
      head = 0;
      lastNow = null;
      if (reduced) drawStatic();
    };

    const onMotionChange = () => {
      reduced = motionQuery.matches;
      stop();
      buf.fill(Number.NaN);
      head = 0;
      if (reduced) drawStatic();
      else {
        ctx.clearRect(0, 0, width, height);
        start();
      }
    };

    resize();
    if (reduced) drawStatic();

    const resizeObserver = new ResizeObserver(() => {
      resize();
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    intersectionObserver.observe(container);

    motionQuery.addEventListener("change", onMotionChange);
    start();

    return () => {
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div ref={containerRef} className={`relative ${className ?? ""}`}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
    </div>
  );
}
