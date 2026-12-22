"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Camera, Check, ChevronLeft, ClipboardCheck, Mic, Phone, Send, Siren, Sparkles, Square } from "lucide-react";
import { PAPER_NOTE, SWAHILI_GLOSS, SWAHILI_INSTRUCTIONS, type RecordField, type Triage } from "@/lib/data";
import { refer, speak, structure, transcribe, type Hospital, type Structured } from "@/lib/api";
import { money, sleep, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PhoneSheet } from "./phone-sheet";
import { Sponsor } from "./sponsor";
import { Initials, triageColor, triageLabel } from "./triage";
import { VoiceNote } from "./voice";
import { VoiceOrb } from "@/components/fx/voice-orb";
import { VitalsMonitor } from "./vitals";

type Step = "idle" | "recording" | "transcribing" | "transcribed" | "reading" | "built" | "confirmed" | "operated" | "discharged";

type Reply = "well" | "fever" | "wound" | "unwell";
/** Her day 5 answers from her phone: a fever, opening her bowels, able to walk. */
type Checks = { fever: boolean; bowels: boolean; walk: boolean };

const REPLIES: Record<Reply, { sw: string; en: string }> = {
  well: { sw: "Ninajisikia vizuri.", en: "I feel well." },
  fever: { sw: "Nina homa.", en: "I have a fever." },
  wound: { sw: "Kidonda ni chekundu au kinatoa usaha.", en: "The wound is red or weeping." },
  unwell: { sw: "Sijisikii vizuri.", en: "I am not well." },
};

const CHECK_LINES: ReadonlyArray<{ key: keyof Checks; label: string; worry: boolean }> = [
  { key: "fever", label: "Fever", worry: true },
  { key: "bowels", label: "Opening her bowels", worry: false },
  { key: "walk", label: "Walking", worry: false },
];

const order: Step[] = ["idle", "recording", "transcribing", "transcribed", "reading", "built", "confirmed", "operated", "discharged"];
const past = (s: Step, t: Step) => order.indexOf(s) >= order.indexOf(t);

function clock(offsetMin = 0) {
  const d = new Date(Date.now() + offsetMin * 60_000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function PatientChat({ id }: { id: string }) {
  const { patients, open, spend, cost, setTriage, setSummary, addPost, live, providers, setPulse, pulse, setPatientPhone } = useStore();
  const p = patients.find((x) => x.id === id)!;
  const isDemo = id === "amina";

  const [step, setStep] = useState<Step>("idle");
  const [transcript, setTranscript] = useState("");
  const [sttMock, setSttMock] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | undefined>();
  const [photo, setPhoto] = useState<string | null>(null);
  const [record, setRecord] = useState<Structured | null>(null);
  const [shown, setShown] = useState(0);
  const [triage, setLocalTriage] = useState<Triage>("none");
  const [checks, setChecks] = useState<(string | null)[]>([null, null, null]);
  const [swahili, setSwahili] = useState<"none" | "loading" | { url: string | null; mock: boolean }>("none");
  const [gloss, setGloss] = useState(false);
  const [hospitals, setHospitals] = useState<"none" | "loading" | { list: Hospital[]; mock: boolean }>("none");
  const [posted, setPosted] = useState(false);
  const [sms, setSms] = useState(false);
  const [reply, setReply] = useState<Reply | null>(null);
  const [replyChecks, setReplyChecks] = useState<Checks | null>(null);
  const [followId] = useState(() => `amina-${Math.random().toString(36).slice(2, 8)}`);
  const [qr, setQr] = useState<{ url: string; data: string } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [times] = useState(() => ({ admit: clock(-58), confirm: clock(0) }));
  const [photoSheet, setPhotoSheet] = useState(false);

  const scroller = useRef<HTMLDivElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Resetting the demo remounts the whole app (PamojaApp keys on demoKey), so state starts fresh.

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [step, shown, swahili, hospitals, sms, posted, checks, reply, qr]);

  const liveVoice = live && providers.elevenlabs;

  async function startRecording() {
    setStep("recording");
    setSeconds(0);
    timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    if (liveVoice && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks.current = [];
        const rec = new MediaRecorder(stream);
        rec.ondataavailable = (e) => chunks.current.push(e.data);
        rec.start();
        recorder.current = rec;
        setMicStream(stream);
      } catch {
        recorder.current = null;
      }
    }
  }

  async function stopRecording() {
    if (timer.current) clearInterval(timer.current);
    let blob: Blob | null = null;
    const rec = recorder.current;
    if (rec && rec.state !== "inactive") {
      blob = await new Promise<Blob>((resolve) => {
        rec.onstop = () => resolve(new Blob(chunks.current, { type: rec.mimeType || "audio/webm" }));
        rec.stop();
        rec.stream.getTracks().forEach((t) => t.stop());
      });
      setAudioUrl(URL.createObjectURL(blob));
    }
    recorder.current = null;
    setMicStream(null);
    setStep("transcribing");
    const out = await transcribe(blob, liveVoice);
    spend(id, out.cost);
    setTranscript(out.text);
    setSttMock(out.mock);
    setPulse(readPulse(out.text) ?? 78);
    setStep("transcribed");
  }

  async function addPhoto(dataUrl: string | null) {
    setPhoto(dataUrl);
    setStep("reading");
    const out = await structure(transcript, dataUrl, live && providers.anthropic);
    spend(id, out.cost);
    setRecord(out);
    setStep("built");
    for (let i = 1; i <= out.fields.length; i++) {
      await sleep(170);
      setShown(i);
    }
  }

  function onCamera() {
    if (step !== "transcribed") return;
    if (live && providers.anthropic) setPhotoSheet(true);
    else void addPhoto(null);
  }

  function confirmTriage(t: Triage) {
    setLocalTriage(t);
    setTriage(id, t);
    setStep("confirmed");
    setSummary(id, `${triageLabel[t]}, theatre 2 at 11:00`);
    void runChecklist();
  }

  // The theatre team's WHO checklist ticks itself (sign in, time out, sign out), then she goes home.
  async function runChecklist() {
    const done: (string | null)[] = [null, null, null];
    for (let i = 0; i < done.length; i++) {
      await sleep(i === 0 ? 900 : 650);
      done[i] = clock(i * 40);
      setChecks([...done]);
    }
    setStep("operated");
    await sleep(700);
    setStep("discharged");
    setSummary(id, "Discharged. Checks booked on days 5, 12, 28");
  }

  // Day 5: the answer comes from a real phone (someone scans the QR code), or a sample reply.
  function onReply(answer: Reply, checks?: Checks) {
    if (reply) return;
    setReply(answer);
    setReplyChecks(checks ?? null);
    if (answer === "well") {
      setSms(true);
      setSummary(id, "Day 5: no fever, walking, bowels open");
      return;
    }
    setLocalTriage("red");
    setTriage(id, "red");
    setSummary(id, answer === "fever" ? "Day 5: fever, needs a doctor" : answer === "unwell" ? "Day 5: needs a doctor" : "Day 5: wound red or weeping");
    void findReferral();
  }

  useEffect(() => {
    if (step !== "discharged") return;
    let stop = false;
    void (async () => {
      // On the laptop the page runs on "localhost", which a phone cannot open. Point the QR at the
      // laptop's Wi-Fi address instead, so a phone on the same Wi-Fi reaches this same server.
      let origin = window.location.origin;
      if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) {
        const lan = await fetch("/api/lan", { cache: "no-store" })
          .then((r) => r.json() as Promise<{ address: string | null }>)
          .catch(() => ({ address: null }));
        if (lan.address) origin = `${window.location.protocol}//${lan.address}${window.location.port ? `:${window.location.port}` : ""}`;
      }
      const url = `${origin}/f/${followId}`;
      const data = await QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#0f1e1a", light: "#ffffff" } });
      if (stop) return;
      setQr({ url, data });
      setPatientPhone(`/f/${followId}`); // her own phone appears beside the app on the stage
    })();
    return () => {
      stop = true;
    };
  }, [step, followId, setPatientPhone]);

  const replyHandler = useRef(onReply);
  useEffect(() => {
    replyHandler.current = onReply;
  });
  useEffect(() => {
    if (step !== "discharged" || reply) return;
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`/api/followup?id=${followId}`, { cache: "no-store" });
        const json = (await res.json()) as { answer: { answer: Reply; checks?: Checks } | null };
        if (json.answer) replyHandler.current(json.answer.answer, json.answer.checks);
      } catch {
        /* keep polling */
      }
    }, 1200);
    return () => clearInterval(poll);
  }, [step, reply, followId]);

  async function sendSwahili() {
    if (swahili !== "none") return;
    setSwahili("loading");
    const out = await speak(SWAHILI_INSTRUCTIONS, live && providers.elevenlabs);
    spend(id, out.cost);
    setSwahili({ url: out.url, mock: out.mock });
  }

  async function findReferral() {
    if (hospitals !== "none") return;
    setHospitals("loading");
    const out = await refer("hospital with a general surgeon for hernia complications", `${p.village}, Mwanza region, Tanzania`, live && providers.parallel);
    spend(id, out.cost);
    setHospitals({ list: out.hospitals, mock: out.mock });
  }

  function postCase() {
    if (posted) return;
    setPosted(true);
    addPost({
      id: `case-${Date.now()}`,
      author: "Dr Okello",
      role: "Camp lead",
      place: "Mwanza surgical camp",
      when: "now",
      initials: "DO",
      hue: "#0f1e1a",
      avatar: "/people/okello.webp",
      body: "54-year-old, open mesh repair of a right inguinal hernia today. Penicillin allergy. Home in Magu, 4 km from the district hospital. Flagging for the Magu team in case she presents before day 5.",
      tags: ["General surgery", "Follow-up"],
      replies: [],
    });
    toast("Case posted to the network", { description: "Name and face removed before it left this phone." });
  }

  const thisCost = cost[id] ?? 0;

  return (
    <div className="absolute inset-0 flex flex-col">
      {/* header */}
      <div className="z-30 flex items-center gap-2.5 border-b border-line/70 bg-canvas/85 px-3 pb-2.5 pt-3 sm:pt-[58px] backdrop-blur-xl">
        <button type="button" onClick={() => open(null)} aria-label="Back to patients" className="grid size-9 place-items-center rounded-full outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-scrub/40">
          <ChevronLeft className="size-6" />
        </button>
        <Initials name={p.name} hue={p.hue} triage={p.triage} size={40} photo={p.photo} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-semibold leading-tight">
            {p.name}, {p.age}
          </p>
          <p className="truncate text-[12.5px] text-mute">
            {p.village}, {p.operation}
          </p>
        </div>
        <div className="rounded-full bg-surface px-2.5 py-1 text-right" title="AI cost for this patient so far">
          <p className="text-[10px] font-medium leading-tight text-mute">AI cost</p>
          <p className="tabular text-[13px] font-semibold leading-tight text-scrub">{money(thisCost)}</p>
        </div>
      </div>

      {/* thread */}
      <div ref={scroller} className="no-scrollbar flex-1 overflow-y-auto px-3 pb-28 pt-3">
        <Divider label={`Today, ${times.admit}`} />
        <Bubble side="in" who="Nurse Rehema, ward 3">
          {isDemo ? "Amina is in bed 6. Swelling in the right groin for two years. Her referral letter from Magu is with her." : p.summary}
        </Bubble>

        {!isDemo ? (
          <Bubble side="in" who="Pamoja">
            Open Amina Juma&apos;s chat to see a patient admitted from a voice note.
          </Bubble>
        ) : null}

        {isDemo && past(step, "transcribing") ? (
          <Bubble side="out" who="You" wide>
            <VoiceNote seconds={Math.max(seconds, 48)} seed={2} src={audioUrl} />
            <div className="mt-2.5 border-t border-white/10 pt-2.5">
              {step === "transcribing" ? (
                <Shimmer dark lines={3} />
              ) : (
                <p className="animate-rise text-[14.5px] leading-[1.45] text-white/90">&ldquo;{transcript}&rdquo;</p>
              )}
              <Sponsor by="elevenlabs" what="Transcribed" sample={sttMock} tone="dark" className="mt-2.5" />
            </div>
          </Bubble>
        ) : null}

        {isDemo && past(step, "reading") ? (
          <Bubble side="out" who="You" photo>
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="Photo of her paper referral" className="max-h-56 w-full rounded-[14px] object-cover" />
            ) : (
              <PaperNote scanning={step === "reading"} done={past(step, "built")} />
            )}
            <p className="px-1 pt-2 text-[12.5px] text-mute">Referral letter from Magu health centre</p>
          </Bubble>
        ) : null}

        {isDemo && past(step, "reading") ? (
          <RecordCard step={step} record={record} shown={shown} triage={triage} onConfirm={confirmTriage} confirmedAt={times.confirm} pulse={pulse} name={`${p.name}, ${p.age}`} />
        ) : null}

        {isDemo && past(step, "confirmed") ? <ChecklistCard checks={checks} /> : null}

        {isDemo && past(step, "discharged") ? (
          <DischargeCard
            day5={reply === null ? "next" : reply === "well" ? "done" : "flag"}
            onSwahili={sendSwahili}
            onRefer={findReferral}
            onPost={postCase}
            swahiliState={swahili}
            hospitalState={hospitals}
            posted={posted}
          />
        ) : null}

        {isDemo && swahili !== "none" ? (
          <Bubble side="out" who="Sent to Amina's phone" wide>
            {swahili === "loading" ? (
              <Shimmer dark lines={2} />
            ) : (
              <>
                <VoiceNote seconds={19} seed={7} src={swahili.url ?? undefined} />
                <p className="mt-2.5 text-[14px] leading-[1.45] text-white/90">{gloss ? SWAHILI_GLOSS : SWAHILI_INSTRUCTIONS}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Sponsor by="elevenlabs" what="Spoken in Swahili" sample={swahili.mock} tone="dark" />
                  <button type="button" onClick={() => setGloss((g) => !g)} className="rounded-full px-2 py-[3px] text-[11px] font-semibold text-signal outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-signal">
                    {gloss ? "Show Swahili" : "Show English"}
                  </button>
                </div>
              </>
            )}
          </Bubble>
        ) : null}

        {isDemo && hospitals !== "none" && !(reply && reply !== "well") ? <ReferralCard state={hospitals} /> : null}

        {isDemo && step === "discharged" && !reply ? <PhoneQr qr={qr} onSample={() => onReply("fever", { fever: true, bowels: true, walk: true })} /> : null}

        {isDemo && reply ? (
          <>
            <Divider label="Five days later" />
            <Bubble side="in" who="Amina, from her phone" sms flag={reply !== "well"}>
              {replyChecks ? (
                <span className="block min-w-[210px]">
                  {CHECK_LINES.map((c) => {
                    const yes = replyChecks[c.key];
                    const worry = yes === c.worry;
                    return (
                      <span key={c.key} className="flex items-center justify-between gap-4 py-0.5">
                        <span>{c.label}</span>
                        <span className={cn("font-semibold", worry ? "text-flame" : "text-leaf")}>{yes ? "Yes" : "No"}</span>
                      </span>
                    );
                  })}
                  <span className="mt-1 block text-[12.5px] text-mute">Answered in Swahili</span>
                </span>
              ) : (
                <>
                  {REPLIES[reply].sw}
                  <span className="mt-1 block text-[13px] text-mute">{REPLIES[reply].en}</span>
                </>
              )}
            </Bubble>
            {sms ? (
              <div className="mx-auto mt-2 flex w-fit items-center gap-1.5 rounded-full bg-leaf-50 px-3 py-1.5 text-[12.5px] font-semibold text-leaf">
                <Check className="size-3.5" strokeWidth={3} /> Day 5 check complete
              </div>
            ) : (
              <>
                <RedFlag kind={reply} />
                {hospitals !== "none" ? <ReferralCard state={hospitals} /> : null}
              </>
            )}
          </>
        ) : null}
      </div>

      {/* composer */}
      {isDemo ? (
        <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-3 pb-7 pt-6">
          {step === "recording" ? (
            <div className="animate-rise overflow-hidden rounded-[30px] bg-[#0b1714] p-4 text-white shadow-[0_24px_50px_-20px_rgba(15,30,26,0.7)]">
              <div className="flex flex-col items-center pb-2 pt-3">
                <VoiceOrb stream={micStream} active size={150} />
                <p className="mt-4 text-[15px] font-semibold">Listening</p>
                <p className="text-[12.5px] text-white/55">Talk like you would to a colleague. Pamoja writes it up.</p>
              </div>
              <div className="mt-3 flex items-center gap-3 rounded-full bg-white/[0.07] py-2 pl-4 pr-2">
                <span className="size-2.5 animate-pulse rounded-full bg-flame" />
                <span className="tabular text-[14px] font-semibold">0:{String(seconds).padStart(2, "0")}</span>
                <span className="flex-1 truncate text-[12.5px] text-white/50">Dr Okello, ward 3</span>
                <button type="button" onClick={stopRecording} aria-label="Stop and send voice note" className="grid size-11 place-items-center rounded-full bg-flame text-white outline-none focus-visible:ring-2 focus-visible:ring-signal">
                  <Square className="size-4" fill="currentColor" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex h-14 items-center gap-2 rounded-full bg-surface pl-2 pr-2 shadow-[0_10px_30px_-12px_rgba(15,30,26,0.35)]">
              <button
                type="button"
                onClick={onCamera}
                aria-label="Photograph paper notes"
                className={cn(
                  "relative grid size-10 place-items-center rounded-full text-ink-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-scrub/40",
                  step === "transcribed" && "bg-signal text-ink",
                )}
              >
                {step === "transcribed" ? <span className="absolute inset-0 animate-ping rounded-full bg-signal/60" /> : null}
                <Camera className="relative size-5" />
              </button>
              <span className="flex-1 truncate text-[15px] text-mute">
                {step === "idle" ? "Hold the mic and talk" : step === "transcribed" ? "Now snap her paper letter" : "Message the team"}
              </span>
              {step === "idle" ? (
                <button type="button" onClick={startRecording} aria-label="Record a voice note" className="grid size-11 place-items-center rounded-full bg-scrub text-white outline-none focus-visible:ring-2 focus-visible:ring-signal">
                  <Mic className="size-5" />
                </button>
              ) : (
                <span className="grid size-11 place-items-center rounded-full bg-canvas text-mute">
                  <Send className="size-[18px]" />
                </span>
              )}
            </div>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              void downscale(f).then((url) => addPhoto(url));
            }}
          />
        </div>
      ) : null}

      <PhoneSheet open={photoSheet} onClose={() => setPhotoSheet(false)} title="Add her paper notes">
        <div className="grid gap-2">
          <button
            type="button"
            onClick={() => {
              setPhotoSheet(false);
              fileInput.current?.click();
            }}
            className="flex items-center gap-3 rounded-[20px] bg-surface p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-scrub/40"
          >
            <span className="grid size-10 place-items-center rounded-full bg-scrub text-white">
              <Camera className="size-[18px]" />
            </span>
            <span>
              <span className="block text-[15px] font-semibold">Take a photo</span>
              <span className="block text-[12.5px] text-mute">Referral letters, old op notes, results</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPhotoSheet(false);
              void addPhoto(null);
            }}
            className="flex items-center gap-3 rounded-[20px] bg-surface p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-scrub/40"
          >
            <span className="grid size-10 place-items-center rounded-full bg-canvas text-ink">
              <ClipboardCheck className="size-[18px]" />
            </span>
            <span>
              <span className="block text-[15px] font-semibold">Use the letter from Magu</span>
              <span className="block text-[12.5px] text-mute">The sample referral for this demo</span>
            </span>
          </button>
        </div>
      </PhoneSheet>
    </div>
  );
}

const WORDS: Record<string, number> = { sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };
const UNITS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

/** Finds a pulse in a transcript: "pulse 78", "heart rate of 92" or "pulse seventy-eight". */
function readPulse(text: string): number | null {
  const digits = text.match(/(?:pulse|heart rate|HR)\D{0,8}(\d{2,3})/i);
  if (digits) return Number(digits[1]);
  const words = text.toLowerCase().match(/(?:pulse|heart rate)\W+(?:of\W+)?(sixty|seventy|eighty|ninety|hundred)(?:[\s-](one|two|three|four|five|six|seven|eight|nine))?/);
  if (words) return WORDS[words[1]] + (words[2] ? UNITS[words[2]] : 0);
  return null;
}

async function downscale(f: File, max = 1400): Promise<string> {
  const url = URL.createObjectURL(f);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = url;
  });
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL("image/jpeg", 0.85);
}

function Divider({ label }: { label: string }) {
  return (
    <div className="my-3 flex justify-center">
      <span className="rounded-full bg-ink/[0.06] px-3 py-1 text-[11.5px] font-medium text-ink-2">{label}</span>
    </div>
  );
}

function Bubble({ side, who, children, wide, photo, sms, flag }: { side: "in" | "out"; who: string; children: React.ReactNode; wide?: boolean; photo?: boolean; sms?: boolean; flag?: boolean }) {
  return (
    <div className={cn("mt-2 flex animate-rise flex-col", side === "out" ? "items-end" : "items-start")}>
      <div
        className={cn(
          "text-[15px] leading-[1.4]",
          wide ? "w-[88%]" : "max-w-[84%]",
          photo ? "rounded-[22px] rounded-br-[8px] bg-surface p-1.5" : "px-3.5 py-2.5",
          !photo && side === "out" && "rounded-[22px] rounded-br-[8px] bg-ink text-white",
          !photo && side === "in" && "rounded-[22px] rounded-bl-[8px] bg-surface",
          sms && "border-l-4",
          sms && (flag ? "border-flame" : "border-leaf"),
        )}
      >
        {children}
      </div>
      <span className="mt-1 px-2 text-[11px] text-mute">{who}</span>
    </div>
  );
}

function Shimmer({ lines, dark }: { lines: number; dark?: boolean }) {
  return (
    <div className="space-y-2 py-1" aria-label="Working">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className={cn("h-3 animate-pulse rounded-full", dark ? "bg-white/15" : "bg-ink/10")} style={{ width: `${92 - i * 18}%` }} />
      ))}
    </div>
  );
}

const FOUND = ["Referral", "Problem", "Blood test", "Allergy"];

// The record shows only what a non-medic needs, in plain words.
const PLAIN: Record<string, string> = { complaint: "Problem", allergy: "Allergy", plan: "Operation", theatre: "When" };

/** The handwritten referral. While the AI reads it, a scan beam sweeps down and each line it reads is boxed. */
function PaperNote({ scanning, done }: { scanning: boolean; done: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-[14px] bg-[#fbfaf5] px-4 pb-3 pt-3 shadow-inner">
      <div
        className="relative rotate-[-1.4deg] font-hand text-[21px] leading-[30px] text-[#22306e]"
        style={{ backgroundImage: "repeating-linear-gradient(transparent 0 29px, #c5d0ea 29px 30px)" }}
      >
        {PAPER_NOTE.map((l, i) => (
          <div key={l} className="relative">
            {l}
            {scanning || done ? (
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute -inset-x-1.5 inset-y-0.5 rounded-md border-2 opacity-0",
                  i === 3 ? "border-flame bg-flame/10" : "border-signal bg-signal/10",
                  scanning ? "animate-[box-in_0.4s_ease-out_forwards]" : "opacity-100",
                  done && i !== 3 && "border-signal/50 bg-transparent",
                )}
                style={scanning ? { animationDelay: `${250 + i * 260}ms` } : undefined}
              >
                <span className={cn("absolute -top-2 right-1 rounded px-1 font-sans text-[9px] font-bold leading-[14px] text-ink", i === 3 ? "bg-flame text-white" : "bg-signal")}>{FOUND[i]}</span>
              </span>
            ) : null}
          </div>
        ))}
      </div>
      <span className="absolute bottom-2 right-3 -rotate-6 rounded border-2 border-[#9a3b3b]/60 px-1.5 text-[10px] font-bold text-[#9a3b3b]/70">MAGU HC</span>
      {scanning ? (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-16 animate-[scan_1.3s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-signal/35 to-transparent">
          <span className="absolute inset-x-0 top-1/2 h-[2px] bg-signal shadow-[0_0_14px_3px_rgba(244,181,63,0.8)]" />
        </span>
      ) : null}
      <style>{`@keyframes scan{0%{transform:translateY(-60%)}100%{transform:translateY(190%)}}@keyframes box-in{from{opacity:0;transform:scale(1.06)}to{opacity:1;transform:none}}`}</style>
    </div>
  );
}

function SourceIcon({ s }: { s: RecordField["source"] }) {
  return (
    <span className="flex shrink-0 items-center gap-0.5 text-mute" aria-label={`From ${s === "both" ? "voice and photo" : s}`}>
      {s !== "photo" ? <Mic className="size-3" /> : null}
      {s !== "voice" ? <Camera className="size-3" /> : null}
    </span>
  );
}

function RecordCard({ step, record, shown, triage, onConfirm, confirmedAt, pulse, name }: { step: Step; record: Structured | null; shown: number; triage: Triage; onConfirm: (t: Triage) => void; confirmedAt: string; pulse: number | null; name: string }) {
  const bp = record?.fields.find((f) => f.key === "obs")?.value.match(/\d{2,3}\/\d{2,3}/)?.[0];
  const suggested = record?.triage.suggested ?? "amber";
  const [chosen, setPick] = useState<Triage | null>(null);
  const pick = chosen ?? suggested;
  const confirmed = triage !== "none";
  const fields = record?.fields.filter((f) => f.key in PLAIN) ?? [];
  const complete = record !== null && shown >= fields.length;

  return (
    <section className="mt-4 animate-rise overflow-hidden rounded-[26px] bg-surface shadow-[0_1px_0_rgba(15,30,26,0.04)]" aria-label="Patient record">
      <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-full bg-scrub-50 text-scrub">
            <Sparkles className="size-3.5" />
          </span>
          <div>
            <p className="text-[15px] font-semibold leading-tight">Her record</p>
            <p className="text-[11.5px] text-mute">{step === "reading" ? "Reading your voice note and the letter" : "Written from your voice note and the letter"}</p>
          </div>
        </div>
      </div>

      {record && shown > 0 ? (
        <div className="animate-rise px-2 pb-1">
          <VitalsMonitor bpm={pulse ?? 76} alive name={name} bp={bp} note="From the voice note" />
        </div>
      ) : null}

      <dl className="px-4">
        {step === "reading" ? (
          <div className="py-3">
            <Shimmer lines={4} />
          </div>
        ) : (
          fields.slice(0, shown).map((f) => (
            <div key={f.key} className="grid animate-rise grid-cols-[92px_1fr] gap-3 border-t border-line/70 py-2.5">
              <dt className="text-[12.5px] leading-[1.35] text-mute">{PLAIN[f.key]}</dt>
              <dd className="flex items-start justify-between gap-2 text-[14px] font-medium leading-[1.35]">
                <span className={cn(f.key === "allergy" && "text-flame")}>{f.value}</span>
                <SourceIcon s={f.source} />
              </dd>
            </div>
          ))
        )}
      </dl>
      {record && complete ? (
        <div className="px-4 pt-1">
          <Sponsor by="claude" what="Structured" sample={record.mock} />
        </div>
      ) : null}

      {record && complete ? (
        <div className="m-2 animate-rise rounded-[20px] bg-canvas p-3">
          {confirmed ? (
            <div className="flex items-center gap-3 px-1">
              <span className="size-3.5 rounded-full" style={{ background: triageColor[triage] }} />
              <p className="flex-1 text-[14px] font-semibold">{triageLabel[triage]}</p>
              <p className="text-[12px] text-mute">Confirmed by Dr Okello, {confirmedAt}</p>
            </div>
          ) : (
            <>
              <p className="px-1 text-[13px] leading-snug text-ink-2">
                <span className="font-semibold text-ink">How urgent? The AI suggests {triageLabel[suggested].toLowerCase()}.</span> You decide.
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="How urgent">
                {(["red", "amber", "green"] as Triage[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={pick === t}
                    onClick={() => setPick(t)}
                    className={cn(
                      "flex h-10 items-center justify-center gap-1.5 rounded-xl text-[13.5px] font-semibold outline-none transition-all focus-visible:ring-2 focus-visible:ring-scrub/40",
                      pick === t ? "bg-surface shadow-sm ring-2" : "text-ink-2 hover:bg-white/60",
                    )}
                    style={pick === t ? ({ "--tw-ring-color": triageColor[t] } as React.CSSProperties) : undefined}
                  >
                    <span className="size-2.5 rounded-full" style={{ background: triageColor[t] }} />
                    {triageLabel[t]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onConfirm(pick)}
                className="mt-2 h-11 w-full rounded-xl bg-scrub text-[14.5px] font-semibold text-white outline-none transition-colors hover:bg-scrub-2 focus-visible:ring-2 focus-visible:ring-signal"
              >
                Confirm: {triageLabel[pick].toLowerCase()}
              </button>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}

/** The operation, in one line: the WHO safety checklist ticks its three checks, then it is done. */
function ChecklistCard({ checks }: { checks: (string | null)[] }) {
  const done = checks.filter(Boolean).length;
  const finished = done === checks.length;
  return (
    <section className="mt-3 flex animate-rise items-center gap-3 rounded-[26px] bg-surface px-4 py-3.5" aria-label="Operation and safety checklist">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-500", finished ? "bg-leaf text-white" : "bg-scrub-50 text-scrub")}>
        {finished ? <Check className="size-4" strokeWidth={3} /> : <ClipboardCheck className="size-4" />}
      </span>
      <div className="flex-1">
        <p className="text-[15px] font-semibold leading-tight">{finished ? "Operation done" : "In the operating room"}</p>
        <p className="text-[12.5px] text-mute">
          Safety checklist, {done} of {checks.length} checks
        </p>
      </div>
      <span className="flex gap-1" aria-hidden>
        {checks.map((c, i) => (
          <span key={i} className={cn("size-2.5 rounded-full transition-colors duration-300", c ? "bg-leaf" : "bg-line")} />
        ))}
      </span>
    </section>
  );
}

function DischargeCard({
  day5,
}: {
  day5: "next" | "done" | "flag";
  onSwahili: () => void;
  onRefer: () => void;
  onPost: () => void;
  swahiliState: unknown;
  hospitalState: unknown;
  posted: boolean;
}) {
  const days = [
    { d: 5, state: day5 },
    { d: 12, state: "booked" },
    { d: 28, state: "booked" },
  ];
  return (
    <section className="mt-3 animate-rise overflow-hidden rounded-[26px] bg-surface" aria-label="Discharge and follow-up">
      <div className="px-4 pt-3.5">
        <p className="text-[15px] font-semibold leading-tight">Home today</p>
        <p className="text-[12px] text-mute">Pamoja checks on her by phone, in Swahili</p>
      </div>
      <div className="relative mx-4 mt-4 flex justify-between">
        <div className="absolute inset-x-6 top-[22px] h-[3px] rounded-full bg-line" />
        <div className="absolute left-6 top-[22px] h-[3px] rounded-full bg-leaf transition-all duration-700" style={{ width: day5 !== "next" ? "calc(25% - 12px)" : "0%", background: day5 === "flag" ? "var(--color-flame)" : undefined }} />
        {days.map((x) => (
          <div key={x.d} className="relative flex flex-col items-center">
            <span
              className={cn(
                "grid size-11 place-items-center rounded-full border-[3px] text-[15px] font-bold tabular transition-colors duration-500",
                x.state === "done" ? "border-leaf bg-leaf text-white" : x.state === "flag" ? "border-flame bg-flame text-white" : x.state === "next" ? "border-signal bg-signal-50 text-ink" : "border-line bg-surface text-mute",
              )}
            >
              {x.state === "done" ? <Check className="size-5" strokeWidth={3} /> : x.state === "flag" ? <Siren className="size-5" /> : x.d}
            </span>
            <span className="mt-1.5 text-[11.5px] font-medium text-mute">Day {x.d}</span>
          </div>
        ))}
      </div>
      <div className="h-4" />
    </section>
  );
}

/** Day 5 check on a real phone: someone scans this and answers as the patient. */
function PhoneQr({ qr, onSample }: { qr: { url: string; data: string } | null; onSample: () => void }) {
  const local = qr ? /localhost|127\.0\.0\.1/.test(qr.url) : false;
  return (
    <section className="mt-3 animate-rise overflow-hidden rounded-[26px] bg-ink p-4 text-white" aria-label="Five days later, on her phone">
      <div className="flex items-center gap-4">
        <div className="grid size-[112px] shrink-0 place-items-center rounded-[16px] bg-white p-2">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr.data} alt="QR code that opens Amina's day 5 check" className="size-full" />
          ) : (
            <div className="size-full animate-pulse rounded-xl bg-canvas" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold leading-tight">Five days later, on her phone</p>
          <p className="mt-1 text-[13px] leading-snug text-white/70">Scan to answer as Amina.</p>
          <p className="mt-2.5 flex items-center gap-2 text-[12.5px] font-semibold">
            <span className="size-2 animate-pulse rounded-full bg-signal" /> Waiting for her answer
          </p>
          <button type="button" onClick={onSample} className="mt-1.5 rounded-full text-[12px] font-semibold text-signal underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-signal">
            Use a sample reply
          </button>
        </div>
      </div>
      {local ? <p className="mt-3 rounded-xl bg-flame/20 px-3 py-2 text-[12px] text-white/85">This laptop has no Wi-Fi address, so phones cannot reach it. Connect to Wi-Fi and reload.</p> : null}
    </section>
  );
}

function RedFlag({ kind }: { kind: Reply }) {
  return (
    <section className="mt-3 animate-rise overflow-hidden rounded-[26px] bg-flame p-4 text-white shadow-[0_18px_40px_-16px_rgba(226,72,61,0.7)]" role="alert">
      <div className="flex items-center gap-3">
        <span className="relative grid size-10 place-items-center rounded-full bg-white/20">
          <span className="absolute inset-0 animate-ping rounded-full bg-white/30" />
          <Siren className="relative size-5" />
        </span>
        <div className="flex-1">
          <p className="text-[16px] font-semibold leading-tight">{kind === "fever" ? "Amina has a fever" : kind === "unwell" ? "Amina is not recovering well" : "Amina's wound looks infected"}</p>
          <p className="text-[13px] text-white/85">She needs a doctor today. Dr Okello has been told.</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href="tel:+255000000000" className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-white text-[14px] font-semibold text-flame outline-none focus-visible:ring-2 focus-visible:ring-ink">
          <Phone className="size-4" /> Call Amina
        </a>
        <span className="flex h-11 items-center justify-center rounded-2xl bg-white/15 text-[13px] font-semibold">Nearest hospital below</span>
      </div>
    </section>
  );
}

function ReferralCard({ state }: { state: "loading" | { list: Hospital[]; mock: boolean } }) {
  return (
    <section className="mt-3 animate-rise overflow-hidden rounded-[26px] bg-surface" aria-label="Where to refer">
      <div className="flex items-center justify-between px-4 pt-3.5">
        <div>
          <p className="text-[15px] font-semibold leading-tight">Nearest hospitals to Magu</p>
          <p className="text-[12px] text-mute">The closest places that can treat her</p>
        </div>
      </div>
      {state === "loading" ? (
        <div className="px-4 py-3">
          <Shimmer lines={3} />
        </div>
      ) : (
        <>
          <ol className="px-2 pt-2">
            {state.list.map((h, i) => (
              <li key={h.name} className={cn("flex gap-3 px-2 py-2.5", i > 0 && "border-t border-line/70")}>
                <span className="tabular mt-0.5 w-12 shrink-0 text-[13px] font-semibold text-scrub">{h.distance}</span>
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold leading-snug">{h.name}</span>
                  <span className="block text-[12.5px] leading-snug text-mute">{h.why}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="px-4 pb-3.5 pt-1">
            <Sponsor by="parallel" what="Found" sample={state.mock} />
          </div>
        </>
      )}
    </section>
  );
}
