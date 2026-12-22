# Pamoja

**[View it live →](https://web-gold-nu-40.vercel.app)**

**A shared patient record for surgical camps.** A surgeon records a voice note and
photographs a paper referral, and the record writes itself. When the patient goes
home, Pamoja checks on her phone in Swahili. At the end of the camp it writes the
impact report for funders. *Pamoja* is Swahili for "together". It was built in one
day at the Build Circuit hackathon in London. Every patient in it is made up.

![The patient's record with its follow-up dates and QR code, beside an incoming video call from Dr Okello on her phone](docs/hero.jpg)

## What it does

1. **Voice note.** The surgeon speaks. ElevenLabs turns the speech into text.
2. **Paper referral.** The surgeon photographs it. Claude reads the photo and the
   transcript and builds the record. The AI suggests a triage colour and the doctor
   confirms it.
3. **Theatre.** The WHO surgical safety checklist takes three checks. A theatre
   board shows who is next.
4. **Discharge.** Pamoja books checks on days 5, 12 and 28. A QR code opens the
   patient's phone page.
5. **Day 5.** A video message from the doctor asks in Swahili how she feels. A
   "fever" answer turns the doctor's screen red and finds the nearest hospital.
6. **Impact report.** One tap writes the camp report, for funders or for
   clinicians. Parallel finds cited evidence and possible funders.

Doctors can also share cases on a network. Faces in a photo are blurred on the
device before it is uploaded.

![The doctor's screen turns red after a fever answer and lists hospitals near the patient](docs/red-alert.jpg)

![The camp impact report with a map of follow-up rates](docs/impact-report.jpg)

## How it is built

A web app in Next.js, React and TypeScript, styled with Tailwind and shadcn/ui.

| Job | Tool |
|---|---|
| Record, photo reading, reports | Claude Haiku |
| Speech to text and Swahili voice | ElevenLabs |
| Hospital search, evidence, funders | Parallel |
| Talking doctor videos, made in advance | VEED |
| Face blur, on the device | MediaPipe |
| Follow-up answers, optional | Upstash Redis |

The live copy is hosted on Vercel.

## Run it locally

```bash
npm install
cp .env.example .env.local
npm run dev -- --port 3100
```

Then open http://localhost:3100.

It runs with no keys. To make the AI calls real, fill in `.env.local`. Every
variable is optional.

| Variable | What it is for |
|---|---|
| `PAMOJA_ANTHROPIC_KEY` | Claude |
| `PAMOJA_ELEVENLABS_KEY` | Speech to text and Swahili voice |
| `PAMOJA_PARALLEL_KEY` | Search and the funding monitor |
| `PAMOJA_ELEVENLABS_VOICE` | A different ElevenLabs voice |
| `UPSTASH_REDIS_REST_URL` | Store for follow-up answers |
| `UPSTASH_REDIS_REST_TOKEN` | Token for that store |
| `PAMOJA_VEED_KEY` | Only to remake the videos with `scripts/make-okello-videos.mjs` |

## What is real and what is simulated

This is a one-day prototype. It is unfit for use with real patients.

- **Patients, staff and the camp** are made up. So are the camp figures in the
  impact report.
- **Faces** are AI-generated. The doctor's videos are AI-generated too.
- **Without keys**, each AI call plays a labelled sample. The costs shown on screen
  are then illustrative.
- **With keys**, the app calls Claude, ElevenLabs and Parallel.
- **The Swahili** was machine-written. A Swahili speaker should check it before any
  real use.
- **The camera pulse reader** at `/lab/pulse` is an experiment. It has not been
  tested on a real camera.

## Third-party files

`public/mediapipe` holds Google's MediaPipe runtime and face model, used under the Apache 2.0 licence.

## Credits

Built by Abdelrahman Shaaban with Abdulrahman Khafagi, a doctor who has worked in
hospitals like these, at Build Circuit, London, 28 November 2026.
