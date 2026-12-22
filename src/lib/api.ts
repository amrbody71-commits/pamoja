"use client";

import { PAPER_NOTE, RECORD, SAMPLE_CONTEXT, SAMPLE_FUNDERS, TRANSCRIPT, type Funder, type RecordField, type Triage } from "./data";
import { sleep } from "./store";

// Every call works without keys: the route answers with sample data and `mock: true`,
// and the client falls back to the same sample if the network call fails.

export type Hospital = { name: string; place: string; distance: string; why: string; url?: string };
export type Source = { n: number; title: string; url: string };

export type Structured = { fields: RecordField[]; triage: { suggested: Triage; reason: string }; mock: boolean; cost: number };

const SAMPLE_HOSPITALS: Hospital[] = [
  { name: "Magu District Hospital", place: "Magu", distance: "4 km", why: "Wound care and first review, closest to her village" },
  { name: "Bugando Medical Centre", place: "Mwanza", distance: "48 km", why: "Zonal referral hospital with general and paediatric surgery" },
  { name: "Sengerema Designated District Hospital", place: "Sengerema", distance: "62 km", why: "Surgical theatre and visiting specialist clinics" },
];

async function post<T>(url: string, body: unknown, fallback: T, live: boolean, minMs = 900): Promise<T & { mock: boolean }> {
  if (!live) {
    await sleep(minMs);
    return { ...fallback, mock: true };
  }
  try {
    const [res] = await Promise.all([
      fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
      sleep(400),
    ]);
    if (!res.ok) throw new Error(await res.text());
    return (await res.json()) as T & { mock: boolean };
  } catch (e) {
    console.warn(`[pamoja] ${url} failed, using sample`, e);
    return { ...fallback, mock: true };
  }
}

export async function transcribe(audio: Blob | null, live: boolean): Promise<{ text: string; mock: boolean; cost: number }> {
  const fallback = { text: TRANSCRIPT, cost: 0.0027 };
  if (!live || !audio) {
    await sleep(1300);
    return { ...fallback, mock: true };
  }
  try {
    const form = new FormData();
    form.append("audio", audio, "note.webm");
    const res = await fetch("/api/transcribe", { method: "POST", body: form });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  } catch (e) {
    console.warn("[pamoja] transcribe failed, using sample", e);
    return { ...fallback, mock: true };
  }
}

export function structure(transcript: string, image: string | null, live: boolean) {
  return post<Omit<Structured, "mock">>(
    "/api/structure",
    { transcript, image, paper: image ? null : PAPER_NOTE.join("\n") },
    { fields: RECORD, triage: { suggested: "amber", reason: "Elective, stable, no obstruction. Theatre today." }, cost: 0.0011 },
    live,
    2300,
  );
}

export async function speak(text: string, live: boolean): Promise<{ url: string | null; mock: boolean; cost: number }> {
  if (!live) {
    await sleep(1200);
    return { url: null, mock: true, cost: 0.0094 };
  }
  try {
    const res = await fetch("/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
    if (!res.ok || !res.headers.get("content-type")?.includes("audio")) throw new Error(await res.text());
    const cost = Number(res.headers.get("x-cost") ?? 0.0094);
    return { url: URL.createObjectURL(await res.blob()), mock: false, cost };
  } catch (e) {
    console.warn("[pamoja] speak failed, using sample", e);
    return { url: null, mock: true, cost: 0.0094 };
  }
}

export function refer(need: string, near: string, live: boolean) {
  return post<{ hospitals: Hospital[]; cost: number }>("/api/refer", { need, near }, { hospitals: SAMPLE_HOSPITALS, cost: 0.005 }, live, 1500);
}

export async function watchFunding(live: boolean): Promise<boolean> {
  if (!live) return false;
  try {
    const res = await fetch("/api/monitor", { method: "POST" });
    return res.ok;
  } catch {
    return false;
  }
}

export type ReadSource = { title: string; domain: string };

const SAMPLE_READ: ReadSource[] = [
  { title: "Global Surgery 2030", domain: "thelancet.com" },
  { title: "Surgical care systems strengthening", domain: "who.int" },
  { title: "Safe surgery and anaesthesia in Tanzania", domain: "pubmed.ncbi.nlm.nih.gov" },
  { title: "Follow-up after surgical missions", domain: "gh.bmj.com" },
  { title: "SURGfund", domain: "globalsurgeryfoundation.org" },
  { title: "2027 call for proposals", domain: "amedicalaccess.org" },
  { title: "Expanding surgical access", domain: "africanmissionhealthcare.org" },
  { title: "Surgical workforce in East Africa", domain: "journals.lww.com" },
];

export function report(summary: string, live: boolean) {
  return post<{ text: string; sources: Source[]; funders: Funder[]; read: ReadSource[]; ms: number; cost: number }>(
    "/api/report",
    { summary },
    { text: SAMPLE_CONTEXT.text, sources: SAMPLE_CONTEXT.sources, funders: SAMPLE_FUNDERS, read: SAMPLE_READ, ms: 2300, cost: 0.03 },
    live,
    2600,
  );
}
