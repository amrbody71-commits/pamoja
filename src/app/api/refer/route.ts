import { NextResponse } from "next/server";
import { z } from "zod";
import { structured } from "@/lib/server/claude";
import { keys } from "@/lib/server/keys";
import { asSources, search } from "@/lib/server/parallel";

const Schema = z.object({
  hospitals: z.array(
    z.object({
      name: z.string(),
      town: z.string(),
      why: z.string(),
      source: z.number().int(),
    }),
  ),
});

// Known towns around the camp, for straight-line distances from the patient's village.
const TOWNS: Record<string, [number, number]> = {
  mwanza: [-2.516, 32.917], magu: [-2.587, 33.43], sengerema: [-2.65, 32.64], ukerewe: [-2.07, 33.07], nansio: [-2.13, 33.08],
  kwimba: [-2.95, 33.33], ngudu: [-2.95, 33.33], misungwi: [-2.85, 33.08], geita: [-2.87, 32.23], bunda: [-2.05, 33.87],
  musoma: [-1.5, 33.8], shinyanga: [-3.66, 33.42], kahama: [-3.84, 32.6],
};

function km(a: [number, number], b: [number, number]) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export async function POST(req: Request) {
  if (!keys.parallel) return NextResponse.json({ error: "PAMOJA_PARALLEL_KEY is not set" }, { status: 503 });
  const { need, near } = (await req.json()) as { need?: string; near?: string };
  if (!need || !near) return NextResponse.json({ error: "need and near are required" }, { status: 400 });

  try {
    const found = await search(`Find hospitals near ${near} that can manage: ${need}. Prefer district, regional and referral hospitals with surgeons.`, [
      `${near.split(",")[0]} district hospital surgery`,
      "Mwanza referral hospital general surgery",
      "Lake Zone Tanzania hospitals surgical services",
    ]);
    if (!keys.anthropic) {
      // Without Claude, show Parallel's live results as they come back.
      const hospitals = found.results.slice(0, 3).map((r) => ({
        name: (r.title ?? new URL(r.url).hostname).trim().replace(/\s+/g, " "),
        place: new URL(r.url).hostname.replace(/^www\./, ""),
        distance: "Web",
        why: (r.excerpts?.[0] ?? "").replace(/\s+/g, " ").slice(0, 110),
        url: r.url,
      }));
      return NextResponse.json({ hospitals, mock: false, cost: found.cost });
    }
    const { data, cost } = await structured({
      schema: Schema,
      system:
        "From the numbered search results, list up to 3 real hospitals where a patient could be referred, nearest first. Use only hospitals named in the results. 'town' is the town the hospital is in. 'why' says in at most 12 words what surgical service it offers, from the results. 'source' is the number of the result that supports it.",
      content: [{ type: "text", text: `Patient lives in: ${near}\nNeeds: ${need}\n\nSearch results:\n${asSources(found.results)}` }],
      maxTokens: 2000,
    });
    const village = TOWNS[near.split(",")[0].trim().toLowerCase()];
    const hospitals = data.hospitals.slice(0, 3).map((h) => {
      const t = TOWNS[h.town.trim().toLowerCase()];
      return {
        name: h.name,
        place: h.town,
        distance: village && t ? `${Math.max(1, Math.round(km(village, t)))} km` : h.town,
        why: h.why,
        url: found.results[h.source - 1]?.url,
      };
    });
    hospitals.sort((a, b) => (parseInt(a.distance) || 999) - (parseInt(b.distance) || 999));
    return NextResponse.json({ hospitals, mock: false, cost: found.cost + cost });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
