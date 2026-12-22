"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Camera, EyeOff, MessageCircle, Plus, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PhoneSheet } from "./phone-sheet";
import { Initials } from "./triage";
import { blurFaces } from "@/lib/faces";

function XRay() {
  return (
    <svg viewBox="0 0 320 190" className="block h-full w-full" role="img" aria-label="X-ray of a child's wrist">
      <defs>
        <radialGradient id="xr-bg" cx="50%" cy="45%" r="75%">
          <stop offset="0" stopColor="#1b2b31" />
          <stop offset="1" stopColor="#070c0e" />
        </radialGradient>
        <linearGradient id="xr-bone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9fb4bd" stopOpacity=".55" />
          <stop offset=".5" stopColor="#e9f3f6" stopOpacity=".95" />
          <stop offset="1" stopColor="#9fb4bd" stopOpacity=".55" />
        </linearGradient>
        <filter id="xr-soft"><feGaussianBlur stdDeviation="1.2" /></filter>
      </defs>
      <rect width="320" height="190" fill="url(#xr-bg)" />
      <path d="M0 70 C80 52 150 50 320 58 L320 146 C160 152 80 150 0 136Z" fill="#a9c2cb" opacity=".12" filter="url(#xr-soft)" />
      <g filter="url(#xr-soft)" fill="url(#xr-bone)">
        <path d="M0 74 C60 70 120 69 168 72 C176 72 182 78 184 86 L184 98 C150 96 70 97 0 100Z" />
        <path d="M0 108 C60 106 120 106 170 108 C180 109 188 116 190 126 C188 134 180 138 170 137 C120 135 60 134 0 134Z" />
        <circle cx="203" cy="84" r="9" />
        <circle cx="205" cy="104" r="9" />
        <circle cx="206" cy="124" r="9.5" />
        <circle cx="221" cy="92" r="8" />
        <circle cx="223" cy="113" r="8.5" />
        <path d="M232 70 C270 64 300 60 320 58 L320 66 C300 68 272 72 234 78Z" />
        <path d="M236 88 C272 86 300 85 320 85 L320 93 C300 93 272 94 237 96Z" />
        <path d="M236 108 C272 108 300 109 320 110 L320 118 C300 117 272 116 237 116Z" />
        <path d="M232 128 C270 132 300 136 320 139 L320 147 C300 145 270 141 233 136Z" />
      </g>
      <path d="M150 104 l8 -9 l8 9" fill="none" stroke="#f4b53f" strokeWidth="2.5" strokeLinecap="round" />
      <text x="12" y="178" fill="#cfe0e5" opacity=".55" fontSize="10" fontFamily="inherit">L  PA</text>
    </svg>
  );
}

export function NetworkScreen() {
  const { posts, addPost } = useStore();
  const [sheet, setSheet] = useState(false);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [blurred, setBlurred] = useState<number | null>(null);
  const [working, setWorking] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function onPhoto(f: File) {
    setWorking(true);
    const url = URL.createObjectURL(f);
    const out = await blurFaces(url);
    setPhoto(out.url);
    setBlurred(out.faces);
    setWorking(false);
  }

  function submit() {
    if (!text.trim() && !photo) return;
    addPost({
      id: `p-${Date.now()}`,
      author: "You",
      role: "Visiting doctor",
      place: "Build Circuit, London",
      when: "now",
      initials: "BC",
      hue: "#174d42",
      body: text.trim() || "New case, photo attached.",
      tags: ["New case"],
      photo: photo ?? undefined,
      replies: [],
    });
    setSheet(false);
    setText("");
    setPhoto(null);
    setBlurred(null);
    toast("Posted to the network", { description: "Faces were blurred on this device before upload." });
  }

  return (
    <div className="px-4 pb-32 pt-5 sm:pt-[62px]">
      <header className="flex items-end justify-between px-1">
        <div>
          <p className="text-[13px] font-medium text-mute">214 verified doctors, 6 camps</p>
          <h1 className="mt-0.5 text-[30px] font-semibold leading-tight tracking-[-0.02em]">Network</h1>
        </div>
        <button type="button" onClick={() => setSheet(true)} aria-label="Post a case" className="grid size-11 place-items-center rounded-full bg-scrub text-white outline-none focus-visible:ring-2 focus-visible:ring-signal">
          <Plus className="size-5" />
        </button>
      </header>

      <button type="button" onClick={() => setSheet(true)} className="mt-4 flex w-full items-center gap-3 rounded-[24px] bg-surface p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-scrub/40">
        <span className="grid size-10 place-items-center rounded-full bg-scrub-50 text-scrub">
          <Camera className="size-[18px]" />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-semibold">Ask about a case</span>
          <span className="block text-[12.5px] text-mute">Faces and names are removed before anything leaves your phone</span>
        </span>
      </button>

      <div className="mt-3 space-y-3">
        {posts.map((p) => (
          <article key={p.id} className={cn("overflow-hidden rounded-[26px] bg-surface", p.when === "now" && "animate-rise")}>
            <div className="flex items-center gap-3 px-4 pb-2.5 pt-3.5">
              <Initials name={p.author.replace(/^(Dr|Mr|Ms) /, "")} hue={p.hue} size={38} photo={p.avatar} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-[14.5px] font-semibold leading-tight">
                  {p.author} <BadgeCheck className="size-4 text-scrub" aria-label="Verified doctor" />
                </p>
                <p className="truncate text-[12.5px] text-mute">
                  {p.role}, {p.place}
                </p>
              </div>
              <span className="text-[12px] text-mute">{p.when}</span>
            </div>
            {p.image === "xray" ? (
              <div className="mx-2 h-[176px] overflow-hidden rounded-[18px]">
                <XRay />
              </div>
            ) : null}
            {p.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo} alt="Case photo with faces blurred" className="mx-2 max-h-64 w-[calc(100%-16px)] rounded-[18px] object-cover" />
            ) : null}
            <p className="px-4 pt-3 text-[15px] leading-[1.45]">{p.body}</p>
            <div className="flex flex-wrap gap-1.5 px-4 pt-2.5">
              {p.tags.map((t) => (
                <span key={t} className="rounded-full bg-scrub-50 px-2.5 py-1 text-[12px] font-semibold text-scrub">
                  {t}
                </span>
              ))}
            </div>
            {p.replies.map((r) => (
              <div key={r.author} className="mx-2 mt-3 flex gap-2.5 rounded-[18px] bg-canvas px-3 py-3">
                <Initials name={r.author.replace(/^(Dr|Mr|Ms) /, "")} hue="#3c4a45" size={30} photo={r.avatar} />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold">
                    {r.author} <span className="font-normal text-mute">{r.role}</span>
                  </p>
                  <p className="mt-0.5 text-[14px] leading-[1.45] text-ink-2">{r.body}</p>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-4 px-4 py-3 text-[13px] font-semibold text-ink-2">
              <span className="flex items-center gap-1.5">
                <MessageCircle className="size-4" /> {p.replies.length === 1 ? "1 reply" : `${p.replies.length} replies`}
              </span>
              <span className="text-mute">Follow case</span>
            </div>
          </article>
        ))}
      </div>

      <PhoneSheet open={sheet} onClose={() => setSheet(false)} title="Ask about a case">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What do you need help with?"
          rows={3}
          className="w-full resize-none rounded-[18px] bg-surface p-3.5 text-[15px] outline-none placeholder:text-mute focus:ring-2 focus:ring-scrub/30"
        />
        <button
          type="button"
          onClick={() => file.current?.click()}
          className={cn("mt-2 flex w-full items-center gap-3 rounded-[18px] bg-surface p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-scrub/40", photo && "p-2")}
        >
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Your photo with faces blurred" className="max-h-48 w-full rounded-[14px] object-cover" />
          ) : (
            <>
              <span className="grid size-10 place-items-center rounded-full bg-scrub-50 text-scrub">
                <Camera className="size-[18px]" />
              </span>
              <span className="text-[14.5px] font-semibold">{working ? "Removing faces…" : "Take or add a photo"}</span>
            </>
          )}
        </button>
        {blurred !== null ? (
          <p className="mt-2 flex items-center gap-1.5 px-1 text-[12.5px] font-medium text-scrub">
            <EyeOff className="size-3.5" />
            {blurred === 0 ? "No faces found in this photo" : `${blurred} ${blurred === 1 ? "face" : "faces"} blurred on this phone`}
          </p>
        ) : null}
        <p className="mt-3 flex items-center gap-1.5 px-1 text-[12.5px] text-mute">
          <Sparkles className="size-3.5" /> The specialty tag is added automatically.
        </p>
        <button type="button" onClick={submit} className="mt-3 h-12 w-full rounded-2xl bg-scrub text-[15px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-signal">
          Post to the network
        </button>
        <input
          ref={file}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onPhoto(f);
          }}
        />
      </PhoneSheet>
    </div>
  );
}
