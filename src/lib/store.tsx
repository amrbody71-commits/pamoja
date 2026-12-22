"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { patients as seedPatients, posts as seedPosts, type Patient, type Post, type Triage } from "./data";

export type Tab = "patients" | "theatre" | "network" | "report" | "apps";

export type Providers = { elevenlabs: boolean; parallel: boolean; anthropic: boolean };

type Store = {
  tab: Tab;
  openPatient: string | null;
  go: (tab: Tab) => void;
  open: (id: string | null) => void;
  patients: Patient[];
  setTriage: (id: string, t: Triage) => void;
  setSummary: (id: string, summary: string) => void;
  cost: Record<string, number>;
  spend: (id: string, usd: number) => void;
  posts: Post[];
  addPost: (p: Post) => void;
  apps: Record<string, boolean>;
  toggleApp: (k: string) => void;
  providers: Providers;
  live: boolean;
  setLive: (v: boolean) => void;
  demoKey: number;
  resetDemo: () => void;
  pulse: number | null;
  setPulse: (bpm: number | null) => void;
  /** The page Amina's own phone shows on the stage beside the app, once she is discharged. */
  patientPhone: string | null;
  setPatientPhone: (path: string | null) => void;
};

const Ctx = createContext<Store | null>(null);

const defaultApps = { patients: true, theatre: true, network: true, report: true, mm: false, journal: false, logbook: false, rota: false, instruments: false, library: false };

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [tab, setTab] = useState<Tab>("patients");
  const [openPatient, setOpenPatient] = useState<string | null>(null);
  const [patients, setPatients] = useState<Patient[]>(seedPatients);
  const [cost, setCost] = useState<Record<string, number>>({});
  const [posts, setPosts] = useState<Post[]>(seedPosts);
  const [apps, setApps] = useState<Record<string, boolean>>(defaultApps);
  const [providers, setProviders] = useState<Providers>({ elevenlabs: false, parallel: false, anthropic: false });
  const [live, setLive] = useState(false);
  const [demoKey, setDemoKey] = useState(0);
  const [pulse, setPulse] = useState<number | null>(null);
  const [patientPhone, setPatientPhone] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((p: Providers) => {
        setProviders(p);
        setLive(p.elevenlabs || p.parallel || p.anthropic);
      })
      .catch(() => {});
  }, []);

  const go = useCallback((t: Tab) => {
    setTab(t);
    setOpenPatient(null);
  }, []);

  const open = useCallback((id: string | null) => {
    setTab("patients");
    setOpenPatient(id);
  }, []);

  const setTriage = useCallback((id: string, t: Triage) => {
    setPatients((ps) => ps.map((p) => (p.id === id ? { ...p, triage: t } : p)));
  }, []);

  const setSummary = useCallback((id: string, summary: string) => {
    setPatients((ps) => ps.map((p) => (p.id === id ? { ...p, summary, unread: 0 } : p)));
  }, []);

  const spend = useCallback((id: string, usd: number) => {
    setCost((c) => ({ ...c, [id]: (c[id] ?? 0) + usd }));
  }, []);

  const addPost = useCallback((p: Post) => setPosts((ps) => [p, ...ps]), []);
  const toggleApp = useCallback((k: string) => setApps((a) => ({ ...a, [k]: !a[k] })), []);

  const resetDemo = useCallback(() => {
    setPatients(seedPatients);
    setCost({});
    setPosts(seedPosts);
    setApps(defaultApps);
    setTab("patients");
    setOpenPatient(null);
    setPulse(null);
    setPatientPhone(null);
    setDemoKey((k) => k + 1);
  }, []);

  const value = useMemo<Store>(
    () => ({ tab, openPatient, go, open, patients, setTriage, setSummary, cost, spend, posts, addPost, apps, toggleApp, providers, live, setLive, demoKey, resetDemo, pulse, setPulse, patientPhone, setPatientPhone }),
    [tab, openPatient, go, open, patients, setTriage, setSummary, cost, spend, posts, addPost, apps, toggleApp, providers, live, demoKey, resetDemo, pulse, patientPhone],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function money(usd: number) {
  if (usd === 0) return "$0.00";
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(3)}`;
}
