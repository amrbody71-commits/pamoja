import { NextResponse } from "next/server";
import { keys, price } from "@/lib/server/keys";

// Voice note to text with ElevenLabs Scribe.
export async function POST(req: Request) {
  if (!keys.elevenlabs) return NextResponse.json({ error: "PAMOJA_ELEVENLABS_KEY is not set" }, { status: 503 });
  const form = await req.formData();
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0) return NextResponse.json({ error: "No audio received" }, { status: 400 });
  if (audio.size > 25 * 1024 * 1024) return NextResponse.json({ error: "Voice note is too long" }, { status: 413 });

  const body = new FormData();
  body.append("file", audio, "note.webm");
  body.append("model_id", "scribe_v2");
  const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": keys.elevenlabs },
    body,
  });
  if (!res.ok) return NextResponse.json({ error: `ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}` }, { status: 502 });
  const json = (await res.json()) as { text: string; audio_duration_secs?: number };
  const seconds = json.audio_duration_secs ?? 60;
  return NextResponse.json({ text: json.text.trim(), mock: false, cost: seconds * price.scribePerSecond });
}
