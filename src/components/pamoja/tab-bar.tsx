"use client";

import { CalendarClock, ChartNoAxesColumn, LayoutGrid, MessageCircle, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStore, type Tab } from "@/lib/store";

const items: { tab: Tab; label: string; Icon: typeof MessageCircle }[] = [
  { tab: "patients", label: "Patients", Icon: MessageCircle },
  { tab: "theatre", label: "Theatre", Icon: CalendarClock },
  { tab: "network", label: "Network", Icon: UsersRound },
  { tab: "report", label: "Report", Icon: ChartNoAxesColumn },
  { tab: "apps", label: "Apps", Icon: LayoutGrid },
];

/** A standard phone tab bar: every tab shows its icon and name, the current one in the app's green. */
export function TabBar() {
  const { tab, go, openPatient, apps } = useStore();
  if (openPatient) return null;
  return (
    <nav aria-label="Main" className="absolute inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-surface/90 pb-6 pt-1.5 backdrop-blur-xl">
      <div className="flex justify-around px-2">
        {items
          .filter((i) => i.tab === "apps" || apps[i.tab] !== false)
          .map(({ tab: t, label, Icon }) => {
            const active = t === tab;
            return (
              <button
                key={t}
                type="button"
                onClick={() => go(t)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex w-16 flex-col items-center gap-0.5 rounded-lg py-1 text-[10.5px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-scrub/40",
                  active ? "text-scrub" : "text-mute hover:text-ink-2",
                )}
              >
                <Icon className="size-6" strokeWidth={active ? 2.2 : 1.8} />
                {label}
              </button>
            );
          })}
      </div>
    </nav>
  );
}
