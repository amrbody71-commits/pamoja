// Made-up demo data. No real patients.

export type Triage = "red" | "amber" | "green" | "none";

export type Patient = {
  id: string;
  name: string;
  age: number;
  sex: "F" | "M";
  village: string;
  operation: string;
  summary: string;
  time: string;
  triage: Triage;
  hue: string;
  photo?: string;
  unread?: number;
  status: "theatre" | "waiting" | "followup" | "discharged";
};

export const CAMP = {
  name: "Mwanza surgical camp",
  day: 4,
  days: 21,
  surgeon: "Dr Okello",
};

export const patients: Patient[] = [
  { id: "amina", name: "Amina Juma", age: 54, sex: "F", village: "Magu", operation: "Right inguinal hernia", summary: "Nurse Rehema: Amina is in bed 6, her letter from Magu is with her", time: "07:42", triage: "none", hue: "#174d42", photo: "/people/amina.webp", unread: 2, status: "waiting" },
  { id: "baraka", name: "Baraka Mwita", age: 9, sex: "M", village: "Sengerema", operation: "Cleft lip repair", summary: "In theatre 2 since 09:30", time: "09:30", triage: "amber", hue: "#7a5c2e", photo: "/people/baraka.webp", status: "theatre" },
  { id: "neema", name: "Neema Said", age: 31, sex: "F", village: "Ukerewe", operation: "Thyroidectomy", summary: "Recovery, observations stable", time: "08:55", triage: "green", hue: "#2f5d8a", photo: "/people/neema.webp", status: "theatre" },
  { id: "joseph", name: "Yusuf Masanja", age: 67, sex: "M", village: "Kwimba", operation: "Prostatectomy", summary: "Fever 38.4 on the ward, catheter in", time: "Yesterday", triage: "red", hue: "#8a3b2f", photo: "/people/joseph.webp", unread: 1, status: "waiting" },
  { id: "rehema", name: "Rehema Kassim", age: 45, sex: "F", village: "Misungwi", operation: "Lipoma excision", summary: "Day 12 reply: no fever, wound dry", time: "Thu", triage: "green", hue: "#5a4a8a", photo: "/people/rehema.webp", status: "followup" },
  { id: "paulo", name: "Rashidi Ndege", age: 38, sex: "M", village: "Geita", operation: "Hydrocele repair", summary: "Day 5 check due today", time: "Wed", triage: "green", hue: "#3d6b4f", photo: "/people/paulo.webp", status: "followup" },
];

export const TRANSCRIPT =
  "Amina, fifty-four, from Magu. Reducible right inguinal hernia for two years, worse when she lifts water. No vomiting, no obstruction. Blood pressure one thirty-eight over eighty-four, pulse seventy-eight, otherwise well. Plan open mesh repair today under general anaesthetic, Dr Hamisi anaesthetist.";

export const PAPER_NOTE = [
  "Referral, Magu HC. 21/11",
  "Groin swelling R, painful lifting.",
  "No vomiting. Hb 11.8",
  "Allergic: penicillin",
];

export type RecordField = { key: string; label: string; value: string; source: "voice" | "photo" | "both" };

export const RECORD: RecordField[] = [
  { key: "complaint", label: "Complaint", value: "Reducible right inguinal hernia, 2 years", source: "voice" },
  { key: "history", label: "History", value: "Worse on lifting. No vomiting or obstruction", source: "both" },
  { key: "allergy", label: "Allergy", value: "Penicillin", source: "photo" },
  { key: "obs", label: "Observations", value: "BP 138/84, pulse 78, Hb 11.8 g/dL", source: "both" },
  { key: "plan", label: "Operation", value: "Open mesh repair, general anaesthetic", source: "voice" },
  { key: "team", label: "Team", value: "Dr Okello (surgeon), Dr Hamisi (anaesthetist)", source: "voice" },
  { key: "theatre", label: "Theatre", value: "Today 11:00, theatre 2", source: "voice" },
];

export const SWAHILI_INSTRUCTIONS =
  "Amina, upasuaji umeenda vizuri. Weka kidonda kikavu kwa siku saba. Usibebe maji wala mizigo mizito kwa wiki sita. Ukipata homa au kidonda kikitoa usaha, piga simu kwa namba hii mara moja.";

export const SWAHILI_GLOSS =
  "Your operation went well. Keep the wound dry for seven days. Carry no water or heavy loads for six weeks. If you get a fever or the wound weeps, call this number straight away.";

export type Slot = { time: string; patient: string; operation: string; surgeon: string; status: "recovery" | "in" | "next" | "waiting" | "done" };

export const theatres: Record<string, Slot[]> = {
  "Theatre 1": [
    { time: "07:30", patient: "Hassan Ally", operation: "Appendicectomy", surgeon: "Dr Hamisi", status: "done" },
    { time: "09:00", patient: "Mariamu Hassani", operation: "Caesarean section", surgeon: "Dr Nyirenda", status: "recovery" },
    { time: "10:45", patient: "Juma Salum", operation: "Burn contracture release", surgeon: "Ms Sarah K.", status: "in" },
    { time: "13:00", patient: "Esther Mbise", operation: "Thyroidectomy", surgeon: "Dr Okello", status: "waiting" },
  ],
  "Theatre 2": [
    { time: "08:00", patient: "Neema Said", operation: "Thyroidectomy", surgeon: "Dr Okello", status: "recovery" },
    { time: "09:30", patient: "Baraka Mwita", operation: "Cleft lip repair", surgeon: "Ms Sarah K.", status: "in" },
    { time: "11:00", patient: "Amina Juma", operation: "Hernia repair, mesh", surgeon: "Dr Okello", status: "next" },
    { time: "12:30", patient: "Rashidi Ndege", operation: "Hydrocele repair", surgeon: "Dr Hamisi", status: "waiting" },
    { time: "14:00", patient: "Halima Lusinde", operation: "Lipoma excision", surgeon: "Dr Hamisi", status: "waiting" },
  ],
};

export type Post = {
  id: string;
  author: string;
  role: string;
  place: string;
  when: string;
  initials: string;
  hue: string;
  avatar?: string;
  body: string;
  tags: string[];
  image?: "xray";
  photo?: string;
  replies: { author: string; role: string; body: string; avatar?: string }[];
};

export const posts: Post[] = [
  {
    id: "p1",
    author: "Dr Daudi M.",
    role: "Medical officer",
    place: "Sengerema district hospital",
    when: "2 h",
    initials: "DM",
    hue: "#2f5d8a",
    avatar: "/people/daudi.webp",
    body: "8-year-old from the September camp. Fell on an outstretched hand two days ago, wrist swollen. Cast or refer?",
    tags: ["Orthopaedics", "Paediatrics"],
    image: "xray",
    replies: [
      { author: "Mr Tom A.", role: "Orthopaedic surgeon, Leeds", avatar: "/people/tom.webp", body: "Buckle fracture of the distal radius. Below-elbow cast for three weeks, no referral needed. Send a photo at week three." },
    ],
  },
  {
    id: "p2",
    author: "Dr Esther N.",
    role: "Medical officer",
    place: "Ukerewe health centre",
    when: "Yesterday",
    initials: "EN",
    hue: "#7a5c2e",
    avatar: "/people/esther.webp",
    body: "Two of our camp hernia patients came back with seromas at day 10. Drained both. Anyone else seeing this after mesh repair here?",
    tags: ["General surgery"],
    replies: [
      { author: "Dr Okello", role: "Camp lead, Mwanza", avatar: "/people/okello.webp", body: "Seen three this camp. Aspirate only if tense. Logging them all so we can compare against March." },
    ],
  },
];

export type Village = { name: string; lat: number; lon: number; patients: number; followed: number };

export const villages: Village[] = [
  { name: "Mwanza", lat: -2.516, lon: 32.917, patients: 41, followed: 38 },
  { name: "Magu", lat: -2.587, lon: 33.43, patients: 22, followed: 19 },
  { name: "Sengerema", lat: -2.65, lon: 32.64, patients: 26, followed: 23 },
  { name: "Ukerewe", lat: -2.07, lon: 33.07, patients: 14, followed: 12 },
  { name: "Kwimba", lat: -2.95, lon: 33.33, patients: 18, followed: 14 },
  { name: "Misungwi", lat: -2.85, lon: 33.08, patients: 20, followed: 18 },
  { name: "Geita", lat: -2.87, lon: 32.23, patients: 24, followed: 21 },
  { name: "Bunda", lat: -2.05, lon: 33.87, patients: 12, followed: 9 },
  { name: "Musoma", lat: -1.5, lon: 33.8, patients: 9, followed: 7 },
  { name: "Shinyanga", lat: -3.66, lon: 33.42, patients: 15, followed: 13 },
  { name: "Kahama", lat: -3.84, lon: 32.6, patients: 11, followed: 9 },
];

export const REPORT_STATS = {
  patients: 212,
  operations: 160,
  complications: 7,
  deaths: 0,
  followedUp: 0.88,
  checklist: 1,
};

export type Funder = { name: string; focus: string; amount: string; deadline: string; url?: string };

export const SAMPLE_FUNDERS: Funder[] = [
  { name: "Sample: surgical capacity fund", focus: "Equipment and training for district hospitals in East Africa", amount: "Up to £50,000", deadline: "Mar 2027" },
  { name: "Sample: global surgery fellowship", focus: "Paired training between visiting and local surgeons", amount: "Up to £20,000", deadline: "Rolling" },
  { name: "Sample: paediatric outreach grant", focus: "Children's surgery camps and follow-up", amount: "Up to $30,000", deadline: "Jan 2027" },
];

export const SAMPLE_CONTEXT = {
  text: "About 5 billion people cannot get safe, affordable surgery when they need it [1]. In 21 days this camp operated on 160 patients and reached 88% of them again by day 12. Follow-up is where surgical missions usually lose sight of complications [2], so every patient here leaves with checks booked on days 5, 12 and 28.",
  sources: [
    { n: 1, title: "Global Surgery 2030, Lancet Commission", url: "https://www.thelancet.com/commissions/global-surgery" },
    { n: 2, title: "Follow-up in reconstructive surgical missions, BMJ Global Health 2019", url: "https://gh.bmj.com" },
  ],
};
