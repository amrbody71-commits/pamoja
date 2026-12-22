"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Phone, PhoneOff } from "lucide-react";
import { DoctorMessage } from "./doctor-message";

type Lang = "sw" | "en";
type Check = "fever" | "bowels" | "walk";
type Checks = Record<Check, boolean>;

// Dr Okello's day 5 questions, one at a time. `worry` is the answer that needs a doctor.
// The Swahili was machine-written: a Swahili speaker must check it before real use.
const QUESTIONS: ReadonlyArray<{ key: Check; sw: string; en: string; worry: boolean }> = [
  { key: "fever", sw: "Una homa?", en: "Do you have a fever?", worry: true },
  { key: "bowels", sw: "Unaenda haja kubwa?", en: "Are you opening your bowels?", worry: false },
  { key: "walk", sw: "Unaweza kutembea?", en: "Can you walk?", worry: false },
];

const COPY = {
  sw: {
    camp: "Mwanza surgical camp",
    yes: "Ndiyo",
    no: "Hapana",
    of: "kati ya",
    thanks: "Asante. Daktari amepokea majibu yako.",
    call: "Daktari atakupigia simu leo.",
    failed: "Majibu yako hayakutumwa. Angalia mtandao wako.",
    retry: "Jaribu tena",
    sending: "Inatuma",
    footer: "Hakuna jina lako linalotumwa.",
    toggle: "English",
    incoming: "Simu ya video inaingia",
    doctor: "Daktari Okello",
    accept: "Pokea",
    decline: "Kataa",
  },
  en: {
    camp: "Mwanza surgical camp",
    yes: "Yes",
    no: "No",
    of: "of",
    thanks: "Thank you. Your doctor has your answers.",
    call: "A doctor will call you today.",
    failed: "Your answers did not send. Check your connection.",
    retry: "Try again",
    sending: "Sending",
    footer: "Your name is not sent anywhere.",
    toggle: "Kiswahili",
    incoming: "Incoming video call",
    doctor: "Dr Okello",
    accept: "Accept",
    decline: "Decline",
  },
} as const;

/** fever: needs a doctor today. unwell: no fever, but not opening her bowels or cannot walk. */
function summarise(c: Checks): "well" | "fever" | "unwell" {
  if (c.fever) return "fever";
  return c.bowels && c.walk ? "well" : "unwell";
}

export function FollowupClient({ id }: { id: string }) {
  // The stage shows this page inside a drawn phone with ?lang=en, so the audience can read it.
  const params = useSearchParams();
  const [lang, setLang] = useState<Lang>(params.get("lang") === "en" ? "en" : "sw");
  useEffect(() => {
    if (window.self !== window.top) document.documentElement.classList.add("no-scrollbar");
  }, []);
  // On the stage (?call=1) the check arrives as an incoming video call from Dr Okello.
  const [ringing, setRinging] = useState(params.get("call") === "1");
  const [accepted, setAccepted] = useState(false);
  useEffect(() => {
    if (!ringing) return;
    let ctx: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    try {
      const audio = new AudioContext();
      ctx = audio;
      // A classic double ring (440 + 480 Hz), every three seconds, kept quiet.
      const ring = () => {
        const t0 = audio.currentTime;
        for (const start of [0, 0.6]) {
          const gain = audio.createGain();
          gain.gain.setValueAtTime(0, t0 + start);
          gain.gain.linearRampToValueAtTime(0.1, t0 + start + 0.02);
          gain.gain.setValueAtTime(0.1, t0 + start + 0.36);
          gain.gain.linearRampToValueAtTime(0, t0 + start + 0.4);
          gain.connect(audio.destination);
          for (const hz of [440, 480]) {
            const osc = audio.createOscillator();
            osc.frequency.value = hz;
            osc.connect(gain);
            osc.start(t0 + start);
            osc.stop(t0 + start + 0.4);
          }
        }
      };
      ring();
      timer = setInterval(ring, 3000);
    } catch {
      /* no sound: the call still shows */
    }
    return () => {
      if (timer) clearInterval(timer);
      void ctx?.close();
    };
  }, [ringing]);
  const [answers, setAnswers] = useState<Partial<Checks>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<"well" | "fever" | "unwell" | null>(null);
  const [failed, setFailed] = useState(false);
  const t = COPY[lang];

  const step = QUESTIONS.findIndex((q) => answers[q.key] === undefined);
  const question = step === -1 ? null : QUESTIONS[step];

  async function submit(checks: Checks) {
    setSending(true);
    setFailed(false);
    const answer = summarise(checks);
    try {
      const res = await fetch("/api/followup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, answer, checks }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSent(answer);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  }

  function reply(key: Check, value: boolean) {
    const next = { ...answers, [key]: value };
    setAnswers(next);
    if (QUESTIONS.every((q) => next[q.key] !== undefined)) void submit(next as Checks);
  }

  if (ringing) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-between bg-[radial-gradient(90%_60%_at_50%_30%,#174d42_0%,#0b1714_75%)] px-6 pb-14 pt-16 text-white">
        <div className="flex flex-col items-center text-center">
          <p className="text-sm text-white/60">{t.incoming}</p>
          <div className="relative mt-10 grid size-36 place-items-center">
            <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-white/15" />
            <span aria-hidden className="absolute -inset-5 animate-ping rounded-full bg-white/[0.06] [animation-delay:500ms]" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/people/okello.webp" alt="" className="relative size-36 rounded-full object-cover ring-4 ring-white/10" />
          </div>
          <h1 className="mt-7 text-[32px] font-semibold leading-tight">{t.doctor}</h1>
          <p className="mt-1 text-white/60">Pamoja, {t.camp}</p>
        </div>
        <div className="flex w-full justify-around">
          {[
            { label: t.decline, Icon: PhoneOff, tone: "bg-flame", onClick: () => setRinging(false) },
            {
              label: t.accept,
              Icon: Phone,
              tone: "bg-leaf animate-pulse",
              onClick: () => {
                setRinging(false);
                setAccepted(true);
              },
            },
          ].map(({ label, Icon, tone, onClick }) => (
            <div key={label} className="flex flex-col items-center gap-2">
              <button type="button" onClick={onClick} aria-label={label} className={`grid size-[72px] place-items-center rounded-full text-white outline-none focus-visible:ring-2 focus-visible:ring-white ${tone}`}>
                <Icon className="size-8" fill="currentColor" strokeWidth={1.5} />
              </button>
              <span className="text-sm text-white/80">{label}</span>
            </div>
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-canvas px-5 pb-6 pt-5 text-ink">
      <header className="flex items-center justify-between gap-3">
        <p className="text-sm">
          <span className="font-semibold text-scrub">Pamoja</span>
          <span className="ml-2 text-mute">{t.camp}</span>
        </p>
        <button
          type="button"
          onClick={() => setLang(lang === "sw" ? "en" : "sw")}
          className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-scrub"
        >
          {t.toggle}
        </button>
      </header>

      {sent ? (
        <section className="flex flex-1 flex-col justify-center gap-4 py-4" aria-live="polite">
          <DoctorMessage key={sent === "well" ? "well" : "fever"} messageKey={sent === "well" ? "well" : "fever"} lang={lang} autoPlay />
          <h1 className="text-3xl font-semibold leading-tight">{t.thanks}</h1>
          {sent !== "well" && <p className="rounded-[22px] bg-scrub-50 px-5 py-4 text-lg font-medium text-scrub">{t.call}</p>}
        </section>
      ) : (
        <section className="flex flex-1 flex-col justify-center gap-5 py-5">
          <DoctorMessage messageKey="day5" lang={lang} autoPlay={accepted} />

          {question ? (
            <div key={question.key} className="animate-rise rounded-[26px] bg-surface p-5">
              <p className="text-sm font-medium text-mute">
                {step + 1} {t.of} {QUESTIONS.length}
              </p>
              <h1 className="mt-1 text-[26px] font-semibold leading-tight">{question[lang]}</h1>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[true, false].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    disabled={sending}
                    onClick={() => reply(question.key, value)}
                    className={`min-h-16 rounded-[20px] border text-xl font-semibold outline-none focus-visible:ring-2 focus-visible:ring-scrub focus-visible:ring-offset-2 disabled:opacity-60 motion-safe:transition-transform motion-safe:active:scale-[0.97] ${
                      value === question.worry ? "border-flame/40 bg-flame-50" : "border-leaf/40 bg-leaf-50"
                    }`}
                  >
                    {value ? t.yes : t.no}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-lg font-medium text-ink-2" role="status">
              <span className="size-5 rounded-full border-2 border-ink-2 border-t-transparent motion-safe:animate-spin" aria-hidden="true" />
              {t.sending}
            </p>
          )}

          {failed && (
            <div className="flex flex-col gap-3 rounded-[22px] bg-flame-50 px-5 py-4" role="alert">
              <p className="text-base font-medium text-ink">{t.failed}</p>
              <button
                type="button"
                onClick={() => submit(answers as Checks)}
                className="min-h-12 rounded-full bg-scrub px-5 text-base font-semibold text-surface outline-none focus-visible:ring-2 focus-visible:ring-scrub focus-visible:ring-offset-2"
              >
                {t.retry}
              </button>
            </div>
          )}
        </section>
      )}

      <footer className="pt-2 text-center text-sm text-mute">{t.footer}</footer>
    </main>
  );
}
