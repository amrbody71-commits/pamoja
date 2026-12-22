import { NextResponse } from "next/server";
import { z } from "zod";
import { structured } from "@/lib/server/claude";
import { keys } from "@/lib/server/keys";
import { asSources, search } from "@/lib/server/parallel";

const Schema = z.object({
  paragraph: z.string(),
  cited: z.array(z.number().int()),
  funders: z.array(
    z.object({
      name: z.string(),
      focus: z.string(),
      amount: z.string(),
      deadline: z.string(),
      source: z.number().int(),
    }),
  ),
});

// Impact report: the camp's numbers with cited context, plus funders who back this work.
export async function POST(req: Request) {
  if (!keys.parallel) return NextResponse.json({ error: "PAMOJA_PARALLEL_KEY is not set" }, { status: 503 });
  const { summary } = (await req.json()) as { summary?: string };
  if (!summary) return NextResponse.json({ error: "summary is required" }, { status: 400 });

  try {
    const started = Date.now();
    const [evidence, funding] = await Promise.all([
      search("Evidence on access to safe surgery in Tanzania and sub-Saharan Africa, and on follow-up after short-term surgical missions", [
        "Lancet Commission global surgery access",
        "Tanzania surgical workforce per 100,000",
        "surgical mission patient follow-up rates",
      ]),
      search("Open grants and funds in 2026 or 2027 for surgical outreach camps, global surgery or surgical capacity in East Africa", [
        "global surgery grant 2027 Africa",
        "surgical outreach funding East Africa",
        "foundation grants surgical camps Tanzania",
      ]),
    ]);
    const all = [...evidence.results, ...funding.results];
    const ms = Date.now() - started;
    const read = all.map((r) => ({ title: (r.title ?? "").trim().replace(/\s+/g, " "), domain: new URL(r.url).hostname.replace(/^www\./, "") }));
    if (!keys.anthropic) {
      // Without Claude, keep the camp's own numbers and cite what Parallel found live.
      const ev = evidence.results.slice(0, 3);
      const sources = ev.map((r, i) => ({ n: i + 1, title: (r.title ?? new URL(r.url).hostname).trim().replace(/\s+/g, " "), url: r.url }));
      const text = `${summary} Evidence on access to surgery and on follow-up after surgical missions, found live: ${sources.map((x) => `[${x.n}]`).join(" ")}`;
      const funders = funding.results.slice(0, 4).map((r) => ({
        name: (r.title ?? new URL(r.url).hostname).trim().replace(/\s+/g, " "),
        focus: (r.excerpts?.[0] ?? "").replace(/\s+/g, " ").slice(0, 90),
        amount: "See website",
        deadline: "Open",
        url: r.url,
      }));
      return NextResponse.json({ text, sources, funders, read, ms, mock: false, cost: evidence.cost + funding.cost });
    }
    const { data, cost } = await structured({
      schema: Schema,
      system: `You write the evidence paragraph of a surgical camp's impact report for funders.
Write 3 or 4 plain sentences, at most 90 words: put the camp's numbers in context using the sources. Cite sources inline as [n] using their numbers. Use only facts from the sources and the camp summary; never invent figures.
'cited' lists every source number you cited.
Then list up to 4 funders or grant programmes from the sources that could fund this kind of camp. 'amount' and 'deadline' come from the source, or "See website" if not stated. 'focus' is at most 12 words. 'source' is the supporting result number.`,
      content: [{ type: "text", text: `Camp summary: ${summary}\n\nSources:\n${asSources(all)}` }],
      maxTokens: 3000,
    });

    // Renumber citations 1..n in the order they appear.
    const order: number[] = [];
    for (const m of data.paragraph.matchAll(/\[(\d+)\]/g)) {
      const n = Number(m[1]);
      if (all[n - 1] && !order.includes(n)) order.push(n);
    }
    const text = data.paragraph.replace(/\[(\d+)\]/g, (_, n) => {
      const i = order.indexOf(Number(n));
      return i >= 0 ? `[${i + 1}]` : "";
    });
    const sources = order.map((n, i) => ({ n: i + 1, title: all[n - 1].title ?? new URL(all[n - 1].url).hostname, url: all[n - 1].url }));
    const funders = data.funders.slice(0, 4).map((f) => ({ name: f.name, focus: f.focus, amount: f.amount, deadline: f.deadline, url: all[f.source - 1]?.url }));

    return NextResponse.json({ text, sources, funders, read, ms, mock: false, cost: evidence.cost + funding.cost + cost });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
