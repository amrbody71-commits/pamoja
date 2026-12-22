import { NextResponse } from "next/server";
import { keys } from "@/lib/server/keys";
import { createMonitor } from "@/lib/server/parallel";

// One weekly Parallel monitor per server process, so repeated taps don't create duplicates.
let monitorId: string | null = null;

export async function POST() {
  if (!keys.parallel) return NextResponse.json({ error: "PAMOJA_PARALLEL_KEY is not set" }, { status: 503 });
  try {
    monitorId ??= (await createMonitor("New grants or funding calls for surgical outreach camps or global surgery in East Africa")).id;
    return NextResponse.json({ id: monitorId, mock: false });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
