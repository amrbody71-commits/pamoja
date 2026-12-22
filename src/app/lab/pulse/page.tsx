"use client";

import { useState } from "react";
import { CameraPulse } from "@/components/fx/camera-pulse";

export default function PulseLab() {
  const [last, setLast] = useState<{ bpm: number; confidence: number } | null>(null);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10 text-white" style={{ background: "#0b1714" }}>
      <h1 className="text-xl font-semibold">Pulse reader test</h1>
      <CameraPulse onResult={(bpm, confidence) => setLast({ bpm, confidence })} />
      <p className="text-sm text-white/70">
        {last
          ? `Last result: ${last.bpm} bpm, confidence ${(last.confidence * 100).toFixed(0)}%`
          : "No result yet"}
      </p>
    </main>
  );
}
