"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { REPORT_STATS, villages, type Funder } from "@/lib/data";
import { BORDERS, LAKES, MAP_H, MAP_W, project } from "@/lib/geo";
import { report, watchFunding, type ReadSource, type Source } from "@/lib/api";
import { money, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Sponsor } from "./sponsor";

const CAMP_AT: [number, number] = [32.917, -2.516];
const LEFT = new Set(["Sengerema", "Geita", "Kahama", "Misungwi"]);

function LakeMap() {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...villages.map((v) => v.patients));
  return (
    <figure className="relative overflow-hidden rounded-[28px] bg-scrub">
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="block w-full" role="img" aria-label="Map of where the camp's patients live around Lake Victoria">
        <defs>
          <pattern id="lake-lines" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
            <line x1="0" y1="0" x2="0" y2="7" stroke="#ffffff" strokeOpacity="0.09" strokeWidth="2" />
          </pattern>
        </defs>
        {LAKES.map((d, i) => (
          <g key={i}>
            <path d={d} fill="#0d3b33" />
            <path d={d} fill="url(#lake-lines)" />
            <path d={d} fill="none" stroke="#5f9c8f" strokeOpacity=".55" strokeWidth="1" />
          </g>
        ))}
        {BORDERS.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="#ffffff" strokeOpacity=".22" strokeWidth="1" strokeDasharray="3 4" />
        ))}
        {villages.map((v) => {
          const [x, y] = project(v.lon, v.lat);
          const [cx, cy] = project(CAMP_AT[0], CAMP_AT[1]);
          return <line key={`l-${v.name}`} x1={cx} y1={cy} x2={x} y2={y} stroke="#f4b53f" strokeOpacity=".2" strokeWidth="1" />;
        })}
        {villages.map((v) => {
          const [x, y] = project(v.lon, v.lat);
          const r = 3.5 + (v.patients / max) * 8;
          const rate = v.followed / v.patients;
          const color = rate >= 0.85 ? "#2e9e68" : "#f4b53f";
          const left = LEFT.has(v.name);
          const on = hover === v.name;
          return (
            <g key={v.name} onMouseEnter={() => setHover(v.name)} onMouseLeave={() => setHover(null)} className="cursor-default">
              <circle cx={x} cy={y} r={r + 4} fill={color} opacity=".2" />
              <circle cx={x} cy={y} r={r} fill={color} stroke="#0f1e1a" strokeOpacity=".35" />
              <text x={left ? x - r - 5 : x + r + 5} y={y + 3.5} textAnchor={left ? "end" : "start"} fontSize="10.5" fontWeight="600" fill="#ffffff" fillOpacity={on ? 1 : 0.75}>
                {v.name}
                {on ? ` ${v.followed}/${v.patients}` : ""}
              </text>
            </g>
          );
        })}
        {(() => {
          const [x, y] = project(CAMP_AT[0], CAMP_AT[1]);
          return (
            <g aria-label="Camp in Mwanza">
              <circle cx={x} cy={y} r="5" fill="#f4b53f" stroke="#0f1e1a" strokeWidth="2" />
              <text x={x} y={y - 22} textAnchor="middle" fontSize="11" fontWeight="700" fill="#f4b53f">
                Camp
              </text>
            </g>
          );
        })()}
        {(() => {
          const [x, y] = project(32.75, -1.45);
          return (
            <text x={x} y={y} textAnchor="middle" fontSize="11.5" fontStyle="italic" fill="#9cc5bb" fillOpacity=".85">
              Lake Victoria
            </text>
          );
        })()}
      </svg>
      <figcaption className="absolute bottom-3 left-3 flex flex-col gap-1 rounded-2xl bg-black/30 px-3 py-2 text-[11px] font-medium text-white/85 backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-leaf" /> 85% or more followed up
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-signal" /> Below 85%
        </span>
      </figcaption>
    </figure>
  );
}

type Result = { text: string; sources: Source[]; funders: Funder[]; read: ReadSource[]; ms: number; mock: boolean };
type Audience = "funders" | "clinicians";

/** What Parallel actually read, shown as it lands: the proof that the research is live. */
function ResearchTrail({ read, ms }: { read: ReadSource[]; ms: number }) {
  const unique = read.filter((r, i, a) => a.findIndex((x) => x.domain === r.domain) === i).slice(0, 12);
  return (
    <div className="mb-4 rounded-2xl bg-ink p-3.5 text-white">
      <p className="text-[13px] font-semibold">
        Parallel read <span className="tabular text-signal">{read.length}</span> sources in{" "}
        <span className="tabular text-signal">{(ms / 1000).toFixed(1)} s</span>
      </p>
      <ul className="mt-2.5 flex flex-wrap gap-1.5">
        {unique.map((r, i) => (
          <li
            key={r.domain}
            title={r.title}
            className="flex animate-rise items-center gap-1.5 rounded-full bg-white/10 py-1 pl-1 pr-2.5 text-[11.5px] text-white/85"
            style={{ animationDelay: `${i * 110}ms` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://www.google.com/s2/favicons?domain=${r.domain}&sz=32`} alt="" className="size-4 rounded-full bg-white" />
            {r.domain}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Cited({ text, sources }: { text: string; sources: Source[] }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <p className="text-[15px] leading-[1.55]">
      {parts.map((part, i) => {
        const m = part.match(/^\[(\d+)\]$/);
        if (!m) return <span key={i}>{part}</span>;
        const s = sources.find((x) => x.n === Number(m[1]));
        return (
          <a key={i} href={s?.url} target="_blank" rel="noreferrer" title={s?.title} className="mx-0.5 inline-grid size-[18px] translate-y-[-2px] place-items-center rounded-full bg-scrub text-[10.5px] font-bold text-white no-underline outline-none focus-visible:ring-2 focus-visible:ring-signal">
            {m[1]}
          </a>
        );
      })}
    </p>
  );
}

// The demo camp's numbers, made up for the demo and consistent with REPORT_STATS (160 operations, 7 complications).
const OPERATIONS: ReadonlyArray<readonly [string, number]> = [
  ["Hernia repair", 58],
  ["Hydrocele repair", 27],
  ["Lumps and cysts removed", 24],
  ["Cleft lip repair", 17],
  ["Thyroid operation", 14],
  ["Other", 20],
];
const COMPLICATIONS: ReadonlyArray<readonly [string, number]> = [
  ["Wound infection", 3],
  ["Fever, wound fine", 2],
  ["Could not pass urine", 1],
  ["Bleeding, back to theatre", 1],
];

function Rows({ rows }: { rows: ReadonlyArray<readonly [string, string | number]> }) {
  return (
    <dl className="mt-1.5">
      {rows.map(([k, v], i) => (
        <div key={k} className={cn("flex items-baseline justify-between gap-4 py-2.5", i > 0 && "border-t border-ink/[0.08]")}>
          <dt className="text-[14.5px] text-ink-2">{k}</dt>
          <dd className="tabular text-right text-[14.5px] font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="text-[18px] font-semibold tracking-[-0.01em]">{title}</h3>
      {children}
    </section>
  );
}

/** The impact report: one camp, written for whoever has to act on it, funders or clinicians. */
export function ReportScreen() {
  const { live, providers, cost } = useStore();
  const [audience, setAudience] = useState<Audience>("funders");
  const [state, setState] = useState<"idle" | "loading" | Result>("idle");
  const [alerts, setAlerts] = useState(false);
  const s = REPORT_STATS;
  const costs = Object.values(cost).filter((c) => c > 0);
  const perPatient = costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : 0.026;
  const followed = `${Math.round(s.followedUp * 100)}%`;
  const rate = `${((s.complications / s.operations) * 100).toFixed(1)}%`;

  async function generate() {
    setState("loading");
    const summary = `Surgical camp, Mwanza region, Tanzania. 21 days. ${s.patients} patients, ${s.operations} operations, ${s.complications} complications, ${followed} followed up by day 12.`;
    const out = await report(summary, live && providers.parallel);
    setState(out);
  }

  const funders = audience === "funders";
  const summary = funders
    ? `In 21 days the camp operated on ${s.operations} people from across the Mwanza region. ${followed} answered their check-in call by day 12, where most surgical missions lose touch with about half their patients. ${s.complications} had a complication. Every one was caught and treated, and nobody died.`
    : `${s.operations} operations over 21 days, with ${s.complications} complications (${rate}) and no deaths. The day 5 phone check found 5 of the 7 at home, before they came back. The WHO safety checklist was used for every operation.`;
  const glance: ReadonlyArray<readonly [string, string | number]> = funders
    ? [
        ["People operated on", s.operations],
        ["Patients seen", s.patients],
        ["Heard from again by day 12", followed],
        ["Complications, all treated", s.complications],
        ["Deaths", s.deaths],
        ["Operations led by local surgeons", 41],
        ["AI cost per patient", money(perPatient)],
      ]
    : [
        ["Operations", s.operations],
        ["Complications", `${s.complications} (${rate})`],
        ["Deaths", s.deaths],
        ["Followed up by day 12", followed],
        ["WHO checklist used", "100%"],
        ["Visiting team", "9 people"],
        ["Local team", "14 people"],
      ];
  const next = funders
    ? [
        "$18,000 runs the next 21-day camp: about 160 operations, roughly $110 each.",
        `Phone check-ins keep going between camps, for ${money(perPatient)} a patient.`,
        "Training two more local surgeons lets Magu operate without waiting for a camp.",
      ]
    : [
        "Wound infections were 3 of the 7: review antibiotic timing for mesh repairs.",
        "Keep the day 5 check for every patient. It found 5 of the 7 complications.",
        "Hand the day 12 and day 28 checks to the Magu team.",
      ];

  return (
    <div className="min-h-full bg-surface pb-32 pt-5 sm:pt-[58px]">
      <header className="px-4">
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em]">Camp report</h1>
        <p className="text-[13.5px] text-mute">Mwanza region, 21 days</p>
      </header>

      <div className="mx-4 mt-3 grid grid-cols-2 rounded-[10px] bg-[rgba(118,118,128,0.12)] p-0.5" role="tablist" aria-label="Who the report is for">
        {(["funders", "clinicians"] as const).map((a) => (
          <button
            key={a}
            type="button"
            role="tab"
            aria-selected={audience === a}
            onClick={() => setAudience(a)}
            className={cn(
              "h-8 rounded-[8px] text-[13.5px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-scrub/40",
              audience === a ? "bg-surface text-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "text-ink-2",
            )}
          >
            {a === "funders" ? "For funders" : "For clinicians"}
          </button>
        ))}
      </div>

      <div className="mt-4 px-4">
        <LakeMap />
      </div>

      {state === "idle" ? (
        <div className="px-4">
          <button type="button" onClick={generate} className="mt-4 h-12 w-full rounded-2xl bg-scrub text-[15px] font-semibold text-white outline-none transition-colors hover:bg-scrub-2 focus-visible:ring-2 focus-visible:ring-signal">
            Generate impact report
          </button>
          <p className="mt-2 text-center text-[12.5px] text-mute">The camp&apos;s numbers, the evidence around them, and who funds this work</p>
        </div>
      ) : state === "loading" ? (
        <div className="mx-4 mt-4 space-y-2.5 rounded-2xl bg-canvas p-3.5">
          {["Reading the camp's numbers", "Researching the evidence, with sources", "Finding funders who back camps like this"].map((t, i) => (
            <p key={t} className="flex animate-rise items-center gap-2.5 text-[13.5px] font-medium text-ink-2" style={{ animationDelay: `${i * 500}ms` }}>
              <Loader2 className="size-4 animate-spin text-scrub" /> {t}
            </p>
          ))}
        </div>
      ) : (
        <article key={audience} className="animate-rise px-5">
          <p className="mt-6 text-[13px] text-mute">Impact report, {funders ? "for funders" : "for clinicians"}</p>
          <h2 className="mt-0.5 text-[25px] font-semibold leading-[1.15] tracking-[-0.02em]">Mwanza surgical camp, November 2026</h2>

          <Part title="Summary">
            <p className="mt-1.5 text-[15.5px] leading-[1.55]">{summary}</p>
          </Part>

          <Part title="At a glance">
            <Rows rows={glance} />
          </Part>

          {!funders ? (
            <>
              <Part title="Operations">
                <Rows rows={OPERATIONS} />
              </Part>
              <Part title="Complications">
                <Rows rows={COMPLICATIONS} />
                <p className="mt-2 text-[13.5px] leading-snug text-mute">Two were referred to Bugando Medical Centre. All seven recovered.</p>
              </Part>
            </>
          ) : null}

          <Part title={funders ? "What your money does next" : "Next steps"}>
            <ul className="mt-2 space-y-2.5">
              {next.map((t) => (
                <li key={t} className="flex gap-2.5 text-[15px] leading-[1.5]">
                  <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-leaf" />
                  {t}
                </li>
              ))}
            </ul>
          </Part>

          <Part title="The evidence">
            <div className="mt-2.5">
              <ResearchTrail read={state.read} ms={state.ms} />
            </div>
            <Cited text={state.text} sources={state.sources} />
            <ol className="mt-3 space-y-1">
              {state.sources.map((src) => (
                <li key={src.n} className="flex gap-2 text-[12.5px] text-mute">
                  <span className="tabular font-semibold text-scrub">{src.n}</span>
                  <a href={src.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
                    {src.title}
                  </a>
                </li>
              ))}
            </ol>
            <Sponsor by="parallel" what="Researched" sample={state.mock} className="mt-3" />
          </Part>

          {funders ? (
            <Part title="Funders who back this work">
              <ul className="mt-1">
                {state.funders.map((f, i) => (
                  <li key={f.name} className={cn("py-3", i > 0 && "border-t border-ink/[0.08]")}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[14.5px] font-semibold leading-snug">{f.name}</p>
                      <span className="shrink-0 rounded-full bg-signal-50 px-2 py-0.5 text-[11.5px] font-semibold text-[#7a5410]">{f.deadline}</span>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-snug text-mute">{f.focus}</p>
                    <div className="mt-1 flex items-center justify-between text-[12.5px]">
                      <span className="font-semibold text-ink-2">{f.amount}</span>
                      {f.url ? (
                        <a href={f.url} target="_blank" rel="noreferrer" className="flex items-center gap-0.5 font-semibold text-scrub">
                          Open <ArrowUpRight className="size-3.5" />
                        </a>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              <Sponsor by="parallel" what="Found" sample={state.mock} />
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-canvas p-3.5">
                <div>
                  <p className="text-[14px] font-semibold">Funding alerts</p>
                  <p className="text-[12.5px] leading-snug text-mute">Tell the hospital when a new grant opens</p>
                </div>
                <Switch
                  checked={alerts}
                  onCheckedChange={async (v) => {
                    setAlerts(v);
                    if (!v) return;
                    const on = await watchFunding(live && providers.parallel);
                    toast(on ? "Funding alerts on" : "Funding alerts saved", {
                      description: on ? "Parallel now checks weekly for new grants for surgical camps in East Africa." : "They start once Pamoja is connected to Parallel.",
                    });
                  }}
                  aria-label="Funding alerts"
                />
              </div>
            </Part>
          ) : null}

          <p className="mt-8 border-t border-ink/[0.08] pt-3 text-[12.5px] leading-snug text-mute">
            This data belongs to the host hospital. They decide who sees it and use it to make their own case to funders. The numbers are illustrative, for this demo camp.
          </p>
        </article>
      )}
    </div>
  );
}
