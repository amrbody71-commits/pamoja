import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { keys, price } from "./keys";

// Claude Haiku 5.5: the cheapest current Claude model, chosen because cost per patient
// is part of the point. Extraction is simple, so effort stays low.
export const MODEL = "claude-haiku-5-5";

let client: Anthropic | null = null;
function claude() {
  if (!keys.anthropic) throw new Error("PAMOJA_ANTHROPIC_KEY is not set");
  client ??= new Anthropic({ apiKey: keys.anthropic });
  return client;
}

export async function structured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  content: Anthropic.ContentBlockParam[];
  maxTokens?: number;
}): Promise<{ data: z.infer<S>; cost: number }> {
  const response = await claude().messages.parse({
    model: MODEL,
    max_tokens: opts.maxTokens ?? 4000,
    system: opts.system,
    output_config: { effort: "low", format: zodOutputFormat(opts.schema) },
    messages: [{ role: "user", content: opts.content }],
  });
  if (response.stop_reason === "refusal") throw new Error(`Claude declined: ${response.stop_details?.category ?? "unknown"}`);
  if (response.stop_reason === "max_tokens") throw new Error("Claude ran out of tokens");
  if (!response.parsed_output) throw new Error("Claude returned no parseable output");
  const cost = response.usage.input_tokens * price.haikuIn + response.usage.output_tokens * price.haikuOut;
  return { data: response.parsed_output, cost };
}

export function imageBlock(dataUrl: string): Anthropic.ImageBlockParam | null {
  const m = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) return null;
  return { type: "image", source: { type: "base64", media_type: m[1] as "image/jpeg", data: m[2] } };
}
