"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { CAMP } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Initials } from "./triage";

const filters = [
  { key: "all", label: "All" },
  { key: "theatre", label: "In theatre" },
  { key: "waiting", label: "Waiting" },
  { key: "followup", label: "Follow-up" },
] as const;

/** The camp's chats, laid out like the messaging apps doctors already use: a plain list, newest first. */
export function PatientsScreen() {
  const { patients, open } = useStore();
  const [filter, setFilter] = useState<(typeof filters)[number]["key"]>("all");
  const [q, setQ] = useState("");

  const list = useMemo(
    () =>
      patients.filter(
        (p) => (filter === "all" || p.status === filter) && (q === "" || `${p.name} ${p.operation} ${p.village}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [patients, filter, q],
  );

  return (
    <div className="min-h-full bg-surface pb-32 pt-5 sm:pt-[58px]">
      <header className="flex items-center justify-between px-4">
        <div>
          <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em]">Mwanza camp</h1>
          <p className="text-[13.5px] text-mute">
            Day {CAMP.day} of {CAMP.days}
          </p>
        </div>
        <Initials name="Daniel Okello" hue="#0f1e1a" size={38} photo="/people/okello.webp" />
      </header>

      <label className="mx-4 mt-3 flex h-9 items-center gap-2 rounded-[10px] bg-[rgba(118,118,128,0.12)] px-2.5 text-[16px] text-mute focus-within:ring-2 focus-within:ring-scrub/30">
        <Search className="size-4" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search patients" className="h-full flex-1 bg-transparent text-ink outline-none placeholder:text-mute" />
      </label>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Filter patients">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "h-8 shrink-0 rounded-full px-3.5 text-[14px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-scrub/40",
              filter === f.key ? "bg-scrub-50 text-scrub" : "bg-[#f1f3f2] text-ink-2 hover:bg-[#e8ebe9]",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="mt-2">
        {list.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => open(p.id)} className="flex w-full items-center gap-3 pl-4 text-left outline-none transition-colors hover:bg-[#f6f7f6] focus-visible:bg-[#f1f3f2]">
              <Initials name={p.name} hue={p.hue} triage={p.triage} photo={p.photo} size={52} />
              <span className="min-w-0 flex-1 border-b border-ink/[0.08] py-3 pr-4">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[16.5px] font-semibold">{p.name}</span>
                  <span className={cn("shrink-0 text-[13px]", p.unread ? "font-medium text-leaf" : "text-mute")}>{p.time}</span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="truncate text-[14.5px] text-mute">{p.summary}</span>
                  {p.unread ? <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-leaf px-1.5 text-[12px] font-semibold text-white">{p.unread}</span> : null}
                </span>
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 ? <li className="px-4 py-8 text-center text-[14px] text-mute">No patients match. Clear the search to see everyone.</li> : null}
      </ul>
    </div>
  );
}
