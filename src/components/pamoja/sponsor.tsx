import { cn } from "@/lib/utils";

/** Small attribution chips shown at the moment a sponsor's API does the work. */
export function Sponsor({ by, what, sample, className, tone = "light" }: { by: "elevenlabs" | "parallel" | "claude"; what: string; sample?: boolean; className?: string; tone?: "light" | "dark" }) {
  const mark =
    by === "elevenlabs" ? (
      <span aria-hidden className="flex h-3 items-center gap-[2px]">
        <span className="h-3 w-[3px] rounded-sm bg-current" />
        <span className="h-3 w-[3px] rounded-sm bg-current" />
      </span>
    ) : by === "parallel" ? (
      <span aria-hidden className="flex h-3 items-end gap-[2px]">
        <span className="h-3 w-[2px] -skew-x-[20deg] bg-current" />
        <span className="h-3 w-[2px] -skew-x-[20deg] bg-current" />
        <span className="h-3 w-[2px] -skew-x-[20deg] bg-current" />
      </span>
    ) : (
      <span aria-hidden className="text-[11px] leading-none">✳</span>
    );
  const name = by === "elevenlabs" ? "ElevenLabs" : by === "parallel" ? "Parallel" : "Claude";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[11px] font-medium leading-none",
        tone === "light" ? "bg-ink/[0.06] text-ink-2" : "bg-white/12 text-white/80",
        className,
      )}
    >
      {mark}
      <span>
        {what} by <span className="font-semibold">{name}</span>
        {sample ? <span className="opacity-60"> (sample)</span> : null}
      </span>
    </span>
  );
}
