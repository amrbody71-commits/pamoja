"use client";

import { useEffect, useState } from "react";
import { ParticleHeart } from "@/components/fx/particle-heart";
import { cn } from "@/lib/utils";

/** Opening screen: a heart beats in, the name settles, then the app appears. Tap to skip. */
export function Intro({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<"in" | "out">("in");

  useEffect(() => {
    const out = setTimeout(() => setPhase("out"), 2900);
    const done = setTimeout(onDone, 3500);
    return () => {
      clearTimeout(out);
      clearTimeout(done);
    };
  }, [onDone]);

  return (
    <button
      type="button"
      onClick={onDone}
      aria-label="Skip intro"
      className={cn(
        "absolute inset-0 z-[70] flex flex-col items-center justify-center bg-[#0b1714] text-white transition-opacity duration-500",
        phase === "out" ? "pointer-events-none opacity-0" : "opacity-100",
      )}
      style={{ backgroundImage: "radial-gradient(70% 50% at 50% 42%, #173a32 0%, #0b1714 70%)" }}
    >
      <ParticleHeart bpm={66} alive density={0.85} className="h-[330px] w-[330px]" />
      <p className="-mt-4 animate-rise text-[40px] font-semibold tracking-[-0.03em]" style={{ animationDelay: "700ms" }}>
        Pamoja
      </p>
      <p className="mt-2 animate-rise text-[15px] text-white/60" style={{ animationDelay: "1100ms" }}>
        Every camp leaves. Pamoja stays.
      </p>
    </button>
  );
}
