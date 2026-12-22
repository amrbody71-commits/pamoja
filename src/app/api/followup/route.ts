import { NextResponse } from "next/server";
import { clearAnswer, latestAnswer, saveAnswer, type FollowupAnswer } from "@/lib/server/followup-store";


const ID = /^[a-z0-9-]{1,40}$/;
const ANSWERS: ReadonlyArray<FollowupAnswer["answer"]> = ["well", "fever", "wound", "unwell"];

function checksFrom(v: unknown): FollowupAnswer["checks"] {
  if (typeof v !== "object" || v === null) return undefined;
  const c = v as Record<string, unknown>;
  return typeof c.fever === "boolean" && typeof c.bowels === "boolean" && typeof c.walk === "boolean" ? { fever: c.fever, bowels: c.bowels, walk: c.walk } : undefined;
}
const NO_STORE = { "cache-control": "no-store" };

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
}

function idFrom(req: Request): string | null {
  const id = new URL(req.url).searchParams.get("id");
  return id && ID.test(id) ? id : null;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON", 400);
  }
  const o = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const id = o.id;
  if (typeof id !== "string" || !ID.test(id)) return fail("Invalid id", 400);
  const valid = ANSWERS.find((a) => a === o.answer);
  if (!valid) return fail("Invalid answer", 400);
  try {
    await saveAnswer({ id, answer: valid, checks: checksFrom(o.checks), at: Date.now() });
  } catch {
    return fail("Storage error", 502);
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

export async function GET(req: Request) {
  const id = idFrom(req);
  if (!id) return fail("Invalid id", 400);
  try {
    const answer = await latestAnswer(id);
    return NextResponse.json({ answer }, { headers: NO_STORE });
  } catch {
    return fail("Storage error", 502);
  }
}

export async function DELETE(req: Request) {
  const id = idFrom(req);
  if (!id) return fail("Invalid id", 400);
  try {
    await clearAnswer(id);
  } catch {
    return fail("Storage error", 502);
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
