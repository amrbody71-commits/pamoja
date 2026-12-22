import { NextResponse } from "next/server";
import { keys } from "@/lib/server/keys";

// Tells the client which AI services have a key on the server. Never returns the keys.
export function GET() {
  return NextResponse.json({
    elevenlabs: Boolean(keys.elevenlabs),
    parallel: Boolean(keys.parallel),
    anthropic: Boolean(keys.anthropic),
  });
}
