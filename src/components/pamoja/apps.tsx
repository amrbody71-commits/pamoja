"use client";

import { BookOpen, CalendarClock, ChartNoAxesColumn, ClipboardList, HeartHandshake, MessageCircle, NotebookPen, ScanLine, UsersRound, CalendarDays } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const APPS = [
  { key: "patients", name: "Patients", desc: "Chats that become records", Icon: MessageCircle, ready: true },
  { key: "theatre", name: "Theatre", desc: "Lists and the WHO checklist", Icon: CalendarClock, ready: true },
  { key: "network", name: "Network", desc: "Cases and advice after the camp", Icon: UsersRound, ready: true },
  { key: "report", name: "Report", desc: "Impact report for funders", Icon: ChartNoAxesColumn, ready: true },
  { key: "mm", name: "M&M review", desc: "Learn from every complication", Icon: ClipboardList, ready: false },
  { key: "logbook", name: "Logbook", desc: "Every case you have done", Icon: BookOpen, ready: false },
  { key: "journal", name: "Journal", desc: "Notes and how you are doing", Icon: NotebookPen, ready: false },
  { key: "rota", name: "Rota", desc: "Who is on, which theatre", Icon: CalendarDays, ready: false },
  { key: "instruments", name: "Instrument count", desc: "Count the tray from a photo", Icon: ScanLine, ready: false },
  { key: "library", name: "Library", desc: "Scan textbook pages and protocols", Icon: HeartHandshake, ready: false },
];

export function AppsScreen() {
  const { apps, toggleApp } = useStore();
  return (
    <div className="px-4 pb-32 pt-5 sm:pt-[62px]">
      <header className="px-1">
        <p className="text-[13px] font-medium text-mute">Choose what this camp uses</p>
        <h1 className="mt-0.5 text-[30px] font-semibold leading-tight tracking-[-0.02em]">Apps</h1>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {APPS.map(({ key, name, desc, Icon, ready }) => (
          <div key={key} className={cn("flex min-h-[132px] flex-col rounded-[24px] bg-surface p-3.5", !ready && "bg-surface/60")}>
            <div className="flex items-start justify-between">
              <span className={cn("grid size-10 place-items-center rounded-2xl", ready ? "bg-scrub text-white" : "bg-canvas text-mute")}>
                <Icon className="size-[19px]" />
              </span>
              {ready ? (
                <Switch checked={apps[key]} onCheckedChange={() => toggleApp(key)} disabled={key === "patients"} aria-label={`Use ${name}`} />
              ) : (
                <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-semibold text-mute">Soon</span>
              )}
            </div>
            <p className={cn("mt-auto pt-3 text-[15px] font-semibold leading-tight", !ready && "text-ink-2")}>{name}</p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-mute">{desc}</p>
          </div>
        ))}
      </div>

      <section className="mt-3 rounded-[24px] bg-surface p-4" aria-label="Camp settings">
        <p className="text-[15px] font-semibold">This camp</p>
        <dl className="mt-2 text-[13.5px]">
          {[
            ["Host hospital", "Owns all patient data"],
            ["Languages", "English, Swahili"],
            ["Patient messages", "SMS and voice, any phone"],
            ["Weak signal", "Notes queue and send later (soon)"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-t border-line/70 py-2.5 first:border-t-0">
              <dt className="text-mute">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
