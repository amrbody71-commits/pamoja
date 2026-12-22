import "server-only";

/** Her three day 5 answers: a fever, opening her bowels, able to walk. */
export type FollowupChecks = { fever: boolean; bowels: boolean; walk: boolean };

export type FollowupAnswer = {
  id: string;
  /** "unwell": no fever, but she is not opening her bowels or cannot walk. */
  answer: "well" | "fever" | "wound" | "unwell";
  checks?: FollowupChecks;
  at: number;
};

const TTL_SECONDS = "3600";
const key = (id: string) => `pamoja:followup:${id}`;

const g = globalThis as unknown as { __pamojaFollowups?: Map<string, FollowupAnswer> };
const memory = (g.__pamojaFollowups ??= new Map<string, FollowupAnswer>());

type Upstash = { url: string; token: string };

function upstash(): Upstash | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

async function command(cfg: Upstash, cmd: string[]): Promise<unknown> {
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  const body = (await res.json()) as { result?: unknown; error?: string };
  if (body.error) throw new Error(body.error);
  return body.result ?? null;
}

function isAnswer(v: unknown): v is FollowupAnswer {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.at === "number" &&
    (o.answer === "well" || o.answer === "fever" || o.answer === "wound" || o.answer === "unwell")
  );
}

export async function saveAnswer(a: FollowupAnswer): Promise<void> {
  const cfg = upstash();
  if (cfg) {
    await command(cfg, ["SET", key(a.id), JSON.stringify(a), "EX", TTL_SECONDS]);
    return;
  }
  memory.set(a.id, a);
}

export async function latestAnswer(id: string): Promise<FollowupAnswer | null> {
  const cfg = upstash();
  if (cfg) {
    const raw = await command(cfg, ["GET", key(id)]);
    if (typeof raw !== "string") return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isAnswer(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return memory.get(id) ?? null;
}

export async function clearAnswer(id: string): Promise<void> {
  const cfg = upstash();
  if (cfg) {
    await command(cfg, ["DEL", key(id)]);
    return;
  }
  memory.delete(id);
}
