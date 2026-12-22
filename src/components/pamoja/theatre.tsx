"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy, MessageCircle } from "lucide-react";
import { theatres, type Slot } from "@/lib/data";
import { cn } from "@/lib/utils";
import { PhoneSheet } from "./phone-sheet";

const statusStyle: Record<Slot["status"], { label: string; cls: string }> = {
  done: { label: "Done", cls: "text-white/40" },
  recovery: { label: "Recovery", cls: "bg-leaf text-white" },
  in: { label: "In theatre", cls: "bg-signal text-ink" },
  next: { label: "Next", cls: "ring-1 ring-white/60 text-white" },
  waiting: { label: "Waiting", cls: "bg-white/10 text-white/70" },
};

function Flap({ text, delay }: { text: string; delay: number }) {
  return (
    <span className="flex gap-[2px]" aria-label={text}>
      {text.split("").map((ch, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "relative grid h-[34px] place-items-center overflow-hidden rounded-[5px] bg-[#0d332b] text-[24px] font-bold leading-none text-signal [perspective:200px]",
            ch === ":" ? "w-[9px] bg-transparent" : "w-[19px]",
          )}
        >
          <span className="condensed tabular inline-block animate-flap" style={{ animationDelay: `${delay + i * 45}ms` }}>
            {ch}
          </span>
          {ch !== ":" ? <span className="absolute inset-x-0 top-1/2 h-px bg-black/40" /> : null}
        </span>
      ))}
    </span>
  );
}

function listText(name: string, slots: Slot[]) {
  return [`*${name}, Saturday 28 Nov*`, ...slots.map((s) => `${s.time}  ${s.patient}, ${s.operation} (${s.surgeon})`), "", "Sent from Pamoja. Full records are in the app."].join("\n");
}

export function TheatreScreen() {
  const names = Object.keys(theatres);
  const [current, setCurrent] = useState(names[1]);
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(false);
  const slots = theatres[current];
  const text = listText(current, slots);

  return (
    <div className="px-4 pb-32 pt-5 sm:pt-[62px]">
      <header className="px-1">
        <p className="text-[13px] font-medium text-mute">Saturday 28 November</p>
        <h1 className="mt-0.5 text-[30px] font-semibold leading-tight tracking-[-0.02em]">Theatre lists</h1>
      </header>

      <div className="mt-4 inline-flex rounded-full bg-surface p-1" role="tablist" aria-label="Choose theatre">
        {names.map((n) => (
          <button
            key={n}
            type="button"
            role="tab"
            aria-selected={current === n}
            onClick={() => setCurrent(n)}
            className={cn("h-9 rounded-full px-4 text-[14px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-scrub/40", current === n ? "bg-ink text-white" : "text-ink-2")}
          >
            {n}
          </button>
        ))}
      </div>

      <section key={current} className="mt-3 overflow-hidden rounded-[28px] bg-scrub p-4 text-white shadow-[0_24px_50px_-24px_rgba(23,77,66,0.8)]" aria-label={`${current} list`}>
        <div className="flex items-baseline justify-between">
          <p className="condensed text-[22px] font-bold tracking-[0.01em] text-signal">{current}</p>
          <p className="text-[12px] font-medium text-white/55">{slots.length} operations</p>
        </div>
        <ol className="mt-3">
          {slots.map((s, i) => {
            const st = statusStyle[s.status];
            return (
              <li key={s.time} className={cn("flex items-center gap-3 border-t border-white/10 py-3", s.status === "done" && "opacity-55")}>
                <Flap text={s.time} delay={i * 120} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold leading-tight">{s.patient}</p>
                  <p className="truncate text-[12.5px] text-white/60">
                    {s.operation}, {s.surgeon}
                  </p>
                </div>
                <span className={cn("flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold", st.cls)}>
                  {s.status === "done" ? <Check className="size-3" strokeWidth={3} /> : null}
                  {s.status === "next" ? <span className="size-1.5 animate-pulse rounded-full bg-signal" /> : null}
                  {st.label}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <button
        type="button"
        onClick={() => setSheet(true)}
        className="mt-3 flex h-13 w-full items-center justify-center gap-2 rounded-[20px] bg-ink py-3.5 text-[15px] font-semibold text-white outline-none transition-colors hover:bg-ink-2 focus-visible:ring-2 focus-visible:ring-signal"
      >
        <MessageCircle className="size-[18px]" /> Share list to WhatsApp
      </button>
      <p className="mt-2 px-2 text-center text-[12.5px] text-mute">The team still gets the list where they already read it. The record stays in Pamoja.</p>

      <PhoneSheet open={sheet} onClose={() => setSheet(false)} title="Share to WhatsApp">
        <div className="rounded-[20px] rounded-tr-[6px] bg-[#d9fdd3] p-3.5 text-[14px] leading-[1.5] text-[#111b21] shadow-sm">
          {text.split("\n").map((l, i) => (
            <p key={i} className={cn(i === 0 && "font-semibold", l === "" && "h-2")}>
              {l.replace(/\*/g, "")}
            </p>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard?.writeText(text).catch(() => {});
              setCopied(true);
              toast("Theatre list copied");
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-surface text-[14.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-scrub/40"
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy text"}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#25d366] text-[14.5px] font-semibold text-[#0b3d1f] outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
            <MessageCircle className="size-4" /> Open WhatsApp
          </a>
        </div>
      </PhoneSheet>
    </div>
  );
}
