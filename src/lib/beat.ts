// One shared clock so the 3D heart and the ECG trace beat together.
// Phase runs 0..1 per heartbeat. The R wave sits at 0.06; the heart's "lub" follows it slightly later.

export function beatPhase(bpm: number, seconds: number) {
  return ((seconds * bpm) / 60) % 1;
}

const g = (x: number, mu: number, sd: number) => Math.exp(-(((x - mu) / sd) ** 2));

/** Mechanical pulse, 0..~1: a strong "lub" then a softer "dub". */
export function pulse(phase: number) {
  return g(phase, 0.1, 0.045) + 0.55 * g(phase, 0.3, 0.05);
}

/** ECG lead II shape, roughly -0.3..1, for a phase 0..1. */
export function ecg(phase: number) {
  const p = phase < 0.5 ? phase : phase - 1; // centre the complex near 0
  return (
    0.12 * g(p, -0.12, 0.03) + // P wave
    -0.12 * g(p, 0.035, 0.008) + // Q
    1.0 * g(p, 0.06, 0.011) + // R
    -0.28 * g(p, 0.085, 0.012) + // S
    0.26 * g(p, 0.3, 0.055) // T wave
  );
}
