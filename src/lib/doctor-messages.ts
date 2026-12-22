// Dr Okello's video messages to the patient on her phone. Swahili first.
// The Swahili was machine-written: a Swahili speaker must check it before real use.

export type MessageKey = "day5" | "fever" | "well";

export const DOCTOR_MESSAGES: Record<MessageKey, { sw: string; en: string }> = {
  day5: {
    sw: "Habari Amina. Mimi ni Daktari Okello, kutoka kambi ya upasuaji ya Mwanza. Leo ni siku ya tano tangu upasuaji wako. Niambie, unajisikiaje leo?",
    en: "Hello Amina. I am Doctor Okello, from the Mwanza surgical camp. Today is day five since your operation. Tell me, how do you feel today?",
  },
  fever: {
    sw: "Asante kwa kuniambia, Amina. Usijali. Daktari wa hospitali ya Magu atakupigia simu leo, na atakuambia kama unahitaji kuja hospitalini.",
    en: "Thank you for telling me, Amina. Do not worry. A doctor from Magu hospital will call you today and tell you whether you need to come in.",
  },
  well: {
    sw: "Vizuri sana, Amina. Endelea kuweka kidonda kikavu, na usibebe mizigo mizito. Tutaongea tena siku ya kumi na mbili.",
    en: "Very good, Amina. Keep the wound dry and carry nothing heavy. We will talk again on day twelve.",
  },
};

/** Pre-made media in /public/media: an mp3 always, an mp4 once VEED has made the talking video. */
export const mediaFor = (key: MessageKey) => ({ audio: `/media/okello-${key}.mp3`, video: `/media/okello-${key}.mp4` });
