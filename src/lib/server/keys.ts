import "server-only";

// Pamoja reads its own keys from .env.local only (see .env.example).
// It deliberately ignores generic names like ANTHROPIC_API_KEY, which a dev machine
// can inherit from other tools.
export const keys = {
  anthropic: process.env.PAMOJA_ANTHROPIC_KEY ?? "",
  elevenlabs: process.env.PAMOJA_ELEVENLABS_KEY ?? "",
  parallel: process.env.PAMOJA_PARALLEL_KEY ?? "",
  voice: process.env.PAMOJA_ELEVENLABS_VOICE || "EXAVITQu4vr4xnSDxMaL",
};

// List prices, USD (checked 28 Nov 2026).
export const price = {
  haikuIn: 0.1 / 1e6,
  haikuOut: 0.5 / 1e6,
  scribePerSecond: 0.2 / 3600,
  ttsPerChar: 0.06 / 1000,
  parallelSearchFast: 1 / 1000,
};
