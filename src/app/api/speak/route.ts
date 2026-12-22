import { NextResponse } from "next/server";
import { keys, price } from "@/lib/server/keys";

// Discharge instructions read aloud in Swahili with ElevenLabs.
export async function POST(req: Request) {
  if (!keys.elevenlabs) return NextResponse.json({ error: "PAMOJA_ELEVENLABS_KEY is not set" }, { status: 503 });
  const { text, voice } = (await req.json()) as { text?: string; voice?: string };
  // Named voices only: the patient-facing default, or Dr Okello (a premade male voice).
  const voiceId = voice === "okello" ? "nPczCjzI2devNBz1zQrb" : keys.voice;
  if (!text?.trim() || text.length > 1200) return NextResponse.json({ error: "Text missing or too long" }, { status: 400 });

  async function tts(model: string, language?: string) {
    return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": keys.elevenlabs, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: model, ...(language ? { language_code: language } : {}) }),
    });
  }

  // Eleven v3 handles Swahili; fall back to Multilingual v2 if this account cannot use v3.
  let res = await tts("eleven_v3", "sw");
  if (!res.ok) res = await tts("eleven_multilingual_v2");
  if (!res.ok) return NextResponse.json({ error: `ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}` }, { status: 502 });

  return new Response(await res.arrayBuffer(), {
    headers: { "content-type": "audio/mpeg", "x-cost": String(text.length * price.ttsPerChar) },
  });
}
