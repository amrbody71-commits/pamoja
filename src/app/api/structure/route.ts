import { NextResponse } from "next/server";
import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { imageBlock, structured } from "@/lib/server/claude";
import { keys } from "@/lib/server/keys";

const FIELDS = [
  ["complaint", "Complaint"],
  ["history", "History"],
  ["allergy", "Allergy"],
  ["obs", "Observations"],
  ["plan", "Operation"],
  ["team", "Team"],
  ["theatre", "Theatre"],
] as const;

const Schema = z.object({
  fields: z.array(
    z.object({
      key: z.enum(FIELDS.map((f) => f[0]) as [string, ...string[]]),
      value: z.string(),
      source: z.enum(["voice", "photo", "both"]),
    }),
  ),
  triage: z.object({
    suggested: z.enum(["red", "amber", "green"]),
    reason: z.string(),
  }),
});

const SYSTEM = `You write the patient record for a visiting surgical camp in Tanzania.
You receive a surgeon's voice note transcript and, sometimes, a photo or transcription of the patient's paper notes.

Fill one entry for each of these keys, in this order: ${FIELDS.map((f) => `${f[0]} (${f[1]})`).join(", ")}.
- value: a short clinical phrase in English, at most 12 words. Use only facts stated in the inputs. If a field has no information, write "Not recorded".
- source: "voice" if the fact came from the voice note, "photo" if from the paper notes, "both" if from both.
- Write allergies exactly as given. Keep numbers exactly as given (blood pressure as 138/84, haemoglobin with g/dL).

Then suggest a triage colour for theatre priority. The doctor makes the final decision.
- red: unstable, obstructed or strangulated, or needs surgery within hours
- amber: stable, planned for surgery today or tomorrow, or has a risk factor
- green: stable and elective, can wait
Give the reason in one sentence of at most 15 words.`;

export async function POST(req: Request) {
  if (!keys.anthropic) return NextResponse.json({ error: "PAMOJA_ANTHROPIC_KEY is not set" }, { status: 503 });
  const { transcript, image, paper } = (await req.json()) as { transcript?: string; image?: string | null; paper?: string | null };
  if (!transcript?.trim()) return NextResponse.json({ error: "No transcript" }, { status: 400 });

  const content: Anthropic.ContentBlockParam[] = [];
  const img = image ? imageBlock(image) : null;
  if (img) content.push(img, { type: "text", text: "Above: photo of the patient's paper notes." });
  if (!img && paper) content.push({ type: "text", text: `Paper notes, transcribed:\n${paper}` });
  content.push({ type: "text", text: `Voice note transcript:\n${transcript}` });

  try {
    const { data, cost } = await structured({ schema: Schema, system: SYSTEM, content });
    const label = Object.fromEntries(FIELDS);
    const fields = FIELDS.map(([key]) => {
      const f = data.fields.find((x) => x.key === key);
      return { key, label: label[key], value: f?.value ?? "Not recorded", source: f?.source ?? "voice" };
    });
    return NextResponse.json({ fields, triage: data.triage, mock: false, cost });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
