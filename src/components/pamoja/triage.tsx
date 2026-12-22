import { cn } from "@/lib/utils";
import type { Triage } from "@/lib/data";

export const triageColor: Record<Triage, string> = {
  red: "var(--color-flame)",
  amber: "var(--color-signal)",
  green: "var(--color-leaf)",
  none: "#b8c2bd",
};

// Plain words for how urgent a patient is, so anyone can read the traffic light.
export const triageLabel: Record<Triage, string> = {
  red: "Urgent",
  amber: "Soon",
  green: "Can wait",
  none: "Not decided",
};

export function Initials({ name, hue, triage, size = 46, className, photo }: { name: string; hue: string; triage?: Triage; size?: number; className?: string; photo?: string }) {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center rounded-full font-semibold text-white", className)} style={{ width: size, height: size, background: hue, fontSize: size * 0.34 }}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="absolute inset-0 size-full rounded-full object-cover" />
      ) : (
        initials
      )}
      {triage ? (
        <span
          aria-label={`Urgency: ${triageLabel[triage]}`}
          className="absolute -bottom-0.5 -right-0.5 rounded-full border-[2.5px] border-white"
          style={{ width: size * 0.34, height: size * 0.34, background: triageColor[triage] }}
        />
      ) : null}
    </span>
  );
}
