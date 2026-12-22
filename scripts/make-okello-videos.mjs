// One-off: turn Dr Okello's portrait and his three Swahili voice clips into lip-synced videos with
// VEED Fabric 1.0. VEED downloads the files itself, so the app must first be reachable at a public
// https address (a tunnel to this laptop, or the Vercel deploy).
//
//   node scripts/make-okello-videos.mjs https://<public-address> [day5 fever well]
//
// To finish jobs that already started, so no credits are spent twice, give their ids instead:
//
//   node scripts/make-okello-videos.mjs https://<public-address> day5:<job id> fever:<job id>
//
// Saves public/media/okello-<clip>.mp4. The phone page plays a video as soon as its file exists.
// The key is read from .env.local (PAMOJA_VEED_KEY) and never printed.
import { readFileSync, writeFileSync } from "node:fs";

const [baseArg, ...rest] = process.argv.slice(2);
const base = (baseArg ?? "").replace(/\/+$/, "");
if (!/^https:\/\//.test(base)) {
  console.error("Give the public https address that serves this app, for example:");
  console.error("  node scripts/make-okello-videos.mjs https://example.trycloudflare.com");
  process.exit(1);
}
const jobs = (rest.length ? rest : ["day5", "fever", "well"]).map((arg) => {
  const [clip, id] = arg.split(":");
  return { clip, id };
});

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const key = env.match(/^PAMOJA_VEED_KEY=(.*)$/m)?.[1]?.trim();
if (!key) {
  console.error("PAMOJA_VEED_KEY is empty in .env.local");
  process.exit(1);
}

const API = "https://api.veed.io/v1/fabric-1.0";
const auth = { Authorization: `Bearer ${key}` };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const short = (value, length = 300) => JSON.stringify(value).slice(0, length);
// VEED wraps every answer in { data: ... }.
const unwrap = (answer) => answer?.data ?? answer ?? {};

// VEED must receive the real file: a tunnel's warning page or a 404 would cost credits for nothing.
async function checkPublic(url, kind) {
  const res = await fetch(url, { method: "HEAD" });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith(kind)) {
    throw new Error(`${url} answered ${res.status} ${type || "(no type)"}, so VEED would not get the ${kind} file`);
  }
}

async function start(clip) {
  const image_url = `${base}/people/okello.webp`;
  const audio_url = `${base}/media/okello-${clip}.mp3`;
  await checkPublic(image_url, "image/");
  await checkPublic(audio_url, "audio/");

  const res = await fetch(API, {
    method: "POST",
    headers: { ...auth, "content-type": "application/json" },
    // The portrait is 480 x 480 pixels, so 480p uses all of it without paying for upscaling.
    body: JSON.stringify({ image_url, audio_url, resolution: "480p" }),
  });
  const answer = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${clip}: VEED refused the job (${res.status}) ${short(answer)}`);
  const job = unwrap(answer);
  const id = job.job_id ?? job.id ?? job.request_id;
  if (!id) throw new Error(`${clip}: no job id in VEED's answer ${short(answer)}`);
  console.log(`${clip}: job ${id} started (${job.credits_estimated ?? "?"} credits estimated)`);
  return id;
}

async function make({ clip, id: existing }) {
  const id = existing ?? (await start(clip));
  if (existing) console.log(`${clip}: picking up job ${id}`);

  for (let waited = 0; waited < 15 * 60_000; waited += 5000) {
    await sleep(5000);
    const res = await fetch(`${API}/${id}`, { headers: auth });
    const answer = await res.json().catch(() => ({}));
    const state = unwrap(answer);
    const status = String(state.status ?? "").toUpperCase();
    if (status === "COMPLETED") {
      // VEED's link expires, so the video is downloaded straight away.
      const url = state.result?.video?.url ?? state.video?.url ?? state.video_url ?? state.result?.video_url ?? state.output?.video?.url;
      if (!url) throw new Error(`${clip}: finished without a video link I recognise ${short(answer, 1200)}`);
      const video = await fetch(url);
      if (!video.ok) throw new Error(`${clip}: video download failed (${video.status})`);
      writeFileSync(new URL(`../public/media/okello-${clip}.mp4`, import.meta.url), Buffer.from(await video.arrayBuffer()));
      console.log(`${clip}: saved public/media/okello-${clip}.mp4 (${state.credits_used ?? state.credits_estimated ?? "?"} credits)`);
      return;
    }
    if (["FAILED", "ERROR", "CANCELLED", "CANCELED"].includes(status)) {
      throw new Error(`${clip}: VEED says ${status} ${short(answer, 600)}`);
    }
  }
  throw new Error(`${clip}: still not finished after 15 minutes (job ${id})`);
}

const results = await Promise.allSettled(jobs.map(make));
const failures = results.filter((r) => r.status === "rejected");
for (const failure of failures) console.error(failure.reason?.message ?? failure.reason);
process.exit(failures.length ? 1 : 0);
