"use client";

import { ParticleHeart } from "@/components/fx/particle-heart";
import { Ecg } from "@/components/fx/ecg";
import { cn } from "@/lib/utils";

const GRID =
  "repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 22px), repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 22px)";

/** A dark bedside-monitor panel: holographic heart, the numbers, and a live ECG strip. */
export function VitalsMonitor({
  bpm,
  alive,
  name,
  bp,
  note,
  size = "card",
  className,
}: {
  bpm: number;
  alive: boolean;
  name: string;
  bp?: string;
  note?: string;
  size?: "card" | "stage";
  className?: string;
}) {
  const stage = size === "stage";
  return (
    <div
      className={cn("relative overflow-hidden bg-[#0b1714] text-white", stage ? "h-[330px] w-[420px] rounded-[34px]" : "h-[188px] w-full rounded-[22px]", className)}
      style={{ backgroundImage: `${GRID}, radial-gradient(120% 90% at 30% 40%, #173a32 0%, #0b1714 70%)` }}
      aria-label={alive ? `${name}, pulse ${bpm} beats per minute` : `${name}, no reading yet`}
    >
      <ParticleHeart bpm={bpm} alive={alive} density={stage ? 1 : 0.55} className={stage ? "absolute -left-6 top-1 h-[270px] w-[270px]" : "absolute -left-3 top-0 h-[150px] w-[150px]"} />

      <div className={cn("absolute right-0 top-0 flex flex-col items-end", stage ? "p-6" : "p-3.5")}>
        <p className={cn("font-medium text-white/55", stage ? "text-[13px]" : "text-[11px]")}>{name}</p>
        <p className={cn("tabular font-semibold leading-none tracking-[-0.03em] transition-colors duration-700", alive ? "text-[#ff6f80]" : "text-white/30", stage ? "mt-2 text-[64px]" : "mt-1 text-[40px]")}>
          {alive ? bpm : "--"}
          <span className={cn("ml-1 font-medium tracking-normal text-white/45", stage ? "text-[16px]" : "text-[12px]")}>bpm</span>
        </p>
        {bp ? (
          <p className={cn("tabular font-semibold text-white/85", stage ? "mt-3 text-[22px]" : "mt-1.5 text-[15px]")}>
            {bp}
            <span className={cn("ml-1 font-medium text-white/45", stage ? "text-[13px]" : "text-[11px]")}>mmHg</span>
          </p>
        ) : null}
        {note ? <p className={cn("mt-2 max-w-[170px] text-right leading-snug text-white/45", stage ? "text-[12.5px]" : "text-[10.5px]")}>{note}</p> : null}
      </div>

      <div className={cn("absolute inset-x-0 bottom-0", stage ? "px-6 pb-5" : "px-3 pb-3")}>
        <Ecg bpm={bpm} alive={alive} className={stage ? "h-16 w-full" : "h-10 w-full"} />
      </div>
    </div>
  );
}
