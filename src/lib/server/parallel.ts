import "server-only";
import { keys, price } from "./keys";

const BASE = "https://api.parallel.ai";

export type SearchResult = { url: string; title?: string; publish_date?: string; excerpts?: string[] };

/** Parallel Search in fast mode: about two seconds, $1 per 1,000 calls. */
export async function search(objective: string, queries: string[], maxResults = 8): Promise<{ results: SearchResult[]; cost: number }> {
  if (!keys.parallel) throw new Error("PAMOJA_PARALLEL_KEY is not set");
  const res = await fetch(`${BASE}/v1/search`, {
    method: "POST",
    headers: { "x-api-key": keys.parallel, "content-type": "application/json" },
    body: JSON.stringify({
      objective,
      search_queries: queries,
      mode: "fast",
      max_chars_total: 12000,
      advanced_settings: { max_results: maxResults },
    }),
  });
  if (!res.ok) throw new Error(`Parallel search ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as { results: SearchResult[] };
  return { results: json.results ?? [], cost: price.parallelSearchFast };
}

/** Parallel Monitor: re-runs a query weekly and reports new matches. */
export async function createMonitor(query: string): Promise<{ id: string }> {
  if (!keys.parallel) throw new Error("PAMOJA_PARALLEL_KEY is not set");
  const res = await fetch(`${BASE}/v1/monitors`, {
    method: "POST",
    headers: { "x-api-key": keys.parallel, "content-type": "application/json" },
    body: JSON.stringify({ type: "event_stream", frequency: "1w", processor: "lite", settings: { query }, metadata: { app: "pamoja" } }),
  });
  if (!res.ok) throw new Error(`Parallel monitor ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as { monitor_id: string };
  return { id: json.monitor_id };
}

/** Compact search results into numbered sources for Claude to cite. */
export function asSources(results: SearchResult[]) {
  return results.map((r, i) => `[${i + 1}] ${r.title ?? r.url}\nURL: ${r.url}\n${(r.excerpts ?? []).join(" ").slice(0, 1400)}`).join("\n\n");
}
