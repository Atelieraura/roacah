import { P, Tracks } from "./Klatt.ts";
import type { Formants, Phone, Phoneme, Place, Unit } from "./Phonology.ts";

export interface VoiceProfile {
  /** Mean fundamental frequency in Hz. Phone speakers barely reproduce 100 Hz, so the default is a clear tenor. */
  f0: number;
  formantScale: number;
  /** Tempo multiplier for durations: 1 is teaching pace, 1.4 is slow. */
  rate: number;
}

export interface Mark { ph: Phoneme; t0: number; t1: number }
export interface Plan { tracks: Tracks; duration: number; f0: (t: number) => number; marks: Mark[] }
export interface PlanOptions { isolated?: boolean }

type F3 = [number, number, number];

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Formant loci (F1 F2 F3) where the tract is closed, per place of articulation. Velar is computed from the vowel. */
const LOCUS: Record<Place, F3> = {
  labial: [200, 800, 2100], dental: [200, 1700, 2650], postalveolar: [200, 1900, 2500],
  retroflex: [200, 1450, 2000], palatal: [200, 2200, 2900], velar: [200, 1500, 2500], glottal: [500, 1500, 2500],
};
const BURST_GAIN = 0.04, FRIC_GAIN = 0.025, ASP = 0.16;

/**
 * Turns a phoneme string into control tracks for the synthesiser: durations, formant transitions that start at the
 * release of a consonant and end inside the vowel (coarticulation), voicing onset and offset, stop closure, burst and
 * aspiration, nasal coupling, trill modulation, and a pitch contour with declination and a final fall.
 */
export class Articulator {
  constructor(private readonly voice: VoiceProfile) {}

  plan(units: Unit[], opts: PlanOptions = {}): Plan {
    const v = this.voice, sc = v.formantScale, rate = v.rate, iso = opts.isolated === true;
    const tr = new Tracks();
    const nuclei: number[] = [], wordStarts: number[] = [], marks: Mark[] = [];
    let t = 0.045;

    const ph = (i: number): Phone | undefined => { const u = units[i]; return u && u.kind === "phone" ? u : undefined; };
    const isV = (p?: Phone): boolean => p?.ph.manner === "vowel";
    const isSon = (p?: Phone): boolean => !!p && (p.ph.manner === "vowel" || p.ph.manner === "glide" || p.ph.manner === "trill" || p.ph.manner === "lateral");
    const scaled = (f: Formants): F3 => [f[0], f[1] * sc, f[2] * sc];

    /** Nearest vowel formants after (dir 1) or before (dir -1) unit i within the word. */
    const nearV = (i: number, dir: 1 | -1): F3 | undefined => {
      for (let j = i + dir; j >= 0 && j < units.length; j += dir) {
        const p = ph(j); if (!p) return undefined;
        if (p.ph.manner === "vowel") return scaled(p.ph.f);
      }
      return undefined;
    };
    const ctxF = (i: number): F3 | undefined => nearV(i, 1) ?? nearV(i, -1);

    const locus = (pl: Place, vf: F3 | undefined): F3 => {
      let L = LOCUS[pl];
      if (pl === "velar" && vf) L = [200, clamp(vf[1] * 1.02, 900, 2300), clamp(vf[1] + 650, 2300, 3100)];
      if (!vf) return L;
      const k = 0.7;
      return [250 + 0.12 * (vf[0] - 250), L[1] + k * (vf[1] - L[1]), L[2] + k * (vf[2] - L[2])];
    };

    const setF = (time: number, f: F3, bw1?: number): void => {
      tr.to(P.F1, time, f[0]); tr.to(P.F2, time, f[1]); tr.to(P.F3, time, f[2]);
      if (bw1 !== undefined) tr.to(P.B1, time, bw1);
    };
    const holdF = (time: number): void => { tr.hold(P.F1, time); tr.hold(P.F2, time); tr.hold(P.F3, time); tr.hold(P.B1, time); };

    const dur = (p: Phone, next?: Phone): number => {
      const q = p.ph;
      let d: number;
      switch (q.manner) {
        case "vowel": d = q.long ? 175 : 88; if (q.nasal) d *= 1.2; if (q.ipa === "ə") d *= 0.85; if (isV(next)) d *= 0.85; break;
        case "fricative": d = q.voiced ? 82 : (q.noise && q.noise.hz >= 3000 ? 112 : 100); break;
        case "nasal": d = 76; break;
        case "glide": d = 66; break;
        case "trill": d = 90; break;
        case "lateral": d = 78; break;
        default: d = 70;
      }
      if (p.final && !iso) d *= q.manner === "vowel" ? 1.28 : 1.12;
      return (d / 1000) * rate;
    };

    const silence = (time: number): void => {
      for (const k of [P.AV, P.AH, P.AF, P.AF2, P.AN]) tr.ramp(k, time, time + 0.008, 0);
    };

    const vowel = (p: Phone, time: number, d: number, prev?: Phone, next?: Phone): void => {
      const q = p.ph, f = scaled(q.f);
      const a = isV(prev) ? 0.45 * d : Math.min(0.034, 0.42 * d), b = isV(next) ? 0.35 * d : Math.min(0.03, 0.33 * d);
      const gain = 0.72 + 0.28 * Math.min(1, q.f[0] / 700);
      const b1 = 55 + 0.04 * q.f[0] + (q.nasal ? 40 : 0);
      setF(time + a, f, b1); tr.to(P.B2, time + a, 90); tr.to(P.B3, time + a, 140);
      holdF(time + d - b);
      tr.ramp(P.AV, time, time + Math.min(a, 0.025), gain);
      tr.ramp(P.AN, time, time + 0.022, q.nasal ? 0.85 : 0);
      tr.to(P.FZ, time + a, q.nasal ? 900 : 1000);
      tr.to(P.F0D, time + a, q.f[0] < 350 ? 6 : 0);
      if (!isV(prev)) nuclei.push(time + d / 2);
    };

    const stop = (p: Phone, i: number, time: number, prev?: Phone, next?: Phone): number => {
      const q = p.ph, vf = ctxF(i);
      const beforeSon = isSon(next), beforeV = isV(next);
      const closure = (!prev && p.initial ? 0.03 : q.voiced ? 0.052 : 0.062) * rate * (iso ? 1.3 : 1);
      const burstLen = beforeSon ? 0.012 : 0.007;
      const vot = q.voiced ? 0 : beforeV ? 0.026 : beforeSon ? 0.012 : !next ? 0.02 : 0;
      const L = locus(q.place, vf);
      const tb = time + closure;
      if (!q.voiced) tr.ramp(P.AV, time - 0.008, time + 0.006, 0); else tr.ramp(P.AV, time - 0.006, time + 0.008, 0.045);
      tr.ramp(P.AN, time, time + 0.01, 0);
      setF(time + 0.012, L, 120); tr.to(P.B2, time + 0.012, 110);
      holdF(tb);
      if (q.released && q.burst) {
        const strong = beforeSon || !next ? 1 : 0.5;
        const bz = q.place === "velar" && vf ? clamp(vf[1] * 1.05, 1300, 2900) : q.burst.hz;
        tr.to(P.FC, tb - 0.001, bz); tr.to(P.BC, tb - 0.001, q.burst.bw); tr.to(P.AF2, tb - 0.001, 0);
        tr.ramp(P.AF, tb - 0.0008, tb + 0.0006, q.burst.amp * BURST_GAIN * strong * (q.voiced ? 0.8 : 1));
        tr.to(P.FC, tb + burstLen, bz);
        tr.to(P.AF, tb + burstLen, 0);
      }
      if (q.voiced) tr.ramp(P.AV, tb - 0.002, tb + 0.008, next ? 0.3 : 0.2);
      else if (vot > 0) {
        tr.ramp(P.AH, tb + 0.002, tb + burstLen + 0.003, ASP);
        tr.hold(P.AH, tb + burstLen + vot);
        tr.to(P.AH, tb + burstLen + vot + 0.014, 0);
      }
      return closure + burstLen + vot;
    };

    const affricate = (p: Phone, i: number, time: number, prev?: Phone, next?: Phone): number => {
      const q = p.ph, vf = ctxF(i), fr = q.noise as NonNullable<Phoneme["noise"]>, bu = q.burst as NonNullable<Phoneme["burst"]>;
      const closure = (!prev && p.initial ? 0.03 : q.voiced ? 0.05 : 0.058) * rate * (iso ? 1.3 : 1);
      const bl = 0.006, fd = (q.voiced ? 0.07 : 0.08) * rate;
      const L = locus("postalveolar", vf);
      const tb = time + closure;
      if (!q.voiced) tr.ramp(P.AV, time - 0.008, time + 0.006, 0); else tr.ramp(P.AV, time - 0.006, time + 0.008, 0.045);
      tr.ramp(P.AN, time, time + 0.01, 0);
      setF(time + 0.012, L, 120); holdF(tb);
      tr.to(P.FC, tb - 0.001, bu.hz); tr.to(P.BC, tb - 0.001, bu.bw);
      tr.ramp(P.AF, tb - 0.0008, tb + 0.0006, bu.amp * BURST_GAIN);
      tr.to(P.FC, tb + bl, fr.hz); tr.to(P.BC, tb + bl, fr.bw);
      tr.to(P.FC2, tb + bl, fr.hz2 ?? fr.hz * 1.5); tr.to(P.BC2, tb + bl, fr.bw2 ?? fr.bw);
      tr.to(P.AF, tb + bl + 0.008, fr.amp * FRIC_GAIN * (q.voiced ? 0.7 : 1));
      tr.to(P.AF2, tb + bl + 0.008, (fr.amp2 ?? 0) * FRIC_GAIN);
      const te = tb + bl + fd;
      tr.hold(P.AF, te - 0.01); tr.hold(P.AF2, te - 0.01);
      tr.to(P.AF, te + 0.006, 0); tr.to(P.AF2, te + 0.006, 0);
      if (q.voiced) tr.ramp(P.AV, tb, tb + 0.01, next ? 0.4 : 0.25);
      return closure + bl + fd;
    };

    const fricative = (p: Phone, i: number, time: number, d: number, prev?: Phone, next?: Phone): void => {
      const q = p.ph, sp = q.noise as NonNullable<Phoneme["noise"]>;
      const inter = isSon(prev) && isSon(next);
      if (!q.voiced) tr.ramp(P.AV, time - 0.008, time + 0.006, 0);
      else {
        const f = scaled(q.f);
        setF(time + 0.015, q.f[0] === 500 ? (ctxF(i) ?? f) : f, 110); holdF(time + d - 0.01);
        tr.ramp(P.AV, time, time + 0.012, inter ? 0.2 : 0.15);
      }
      tr.ramp(P.AN, time, time + 0.01, 0);
      tr.to(P.FC, time, sp.hz); tr.to(P.BC, time, sp.bw);
      tr.to(P.FC2, time, sp.hz2 ?? sp.hz * 1.4); tr.to(P.BC2, time, sp.bw2 ?? sp.bw);
      const amp = sp.amp * FRIC_GAIN * (q.voiced ? 0.7 : 1);
      tr.ramp(P.AF, time, time + 0.014, amp);
      tr.ramp(P.AF2, time, time + 0.014, (sp.amp2 ?? 0) * FRIC_GAIN * (q.voiced ? 0.7 : 1));
      tr.hold(P.AF, time + d - 0.006); tr.hold(P.AF2, time + d - 0.006);
      tr.to(P.AF, time + d + 0.006, 0); tr.to(P.AF2, time + d + 0.006, 0);
    };

    const nasal = (p: Phone, time: number, d: number): void => {
      const q = p.ph, f: F3 = [q.f[0], q.f[1] * sc, q.f[2] * sc];
      tr.ramp(P.AV, time, time + 0.014, 0.32);
      tr.ramp(P.AN, time, time + 0.018, 1);
      tr.to(P.FZ, time + 0.01, q.fz ?? 1500);
      setF(time + 0.016, f, 130); holdF(time + d - 0.01); tr.hold(P.FZ, time + d - 0.01);
    };

    const sonorant = (p: Phone, time: number, d: number): void => {
      const q = p.ph, f = scaled(q.f);
      tr.ramp(P.AV, time, time + 0.012, 0.75);
      tr.ramp(P.AN, time, time + 0.012, 0);
      setF(time + 0.014, f, 95);
      if (q.manner === "trill") {
        const taps = d > 0.075 ? 2 : 1;
        for (let k = 0; k < taps; k++) {
          const c = time + 0.022 + k * 0.034;
          tr.to(P.AV, c, 0.75); tr.to(P.AV, c + 0.005, 0.2); tr.to(P.AV, c + 0.012, 0.75);
        }
      }
      holdF(time + d * 0.6);
    };

    const aspirate = (i: number, time: number, d: number, prev?: Phone, next?: Phone): void => {
      const f = ctxF(i) ?? scaled([500, 1500, 2500]);
      const inter = isV(prev) && isV(next);
      setF(time + 0.01, next && isSon(next) ? scaled(next.ph.f) : f, 80); holdF(time + d);
      if (inter) { tr.ramp(P.AV, time, time + 0.01, 0.2); tr.ramp(P.AH, time, time + 0.012, 0.095); }
      else { tr.ramp(P.AV, time - 0.008, time + 0.006, 0); tr.ramp(P.AH, time, time + 0.012, 0.16); }
      tr.hold(P.AH, time + d - 0.008); tr.to(P.AH, time + d + 0.012, 0);
    };

    units.forEach((u, i) => {
      if (u.kind === "pause") { silence(t); t += (u.ms / 1000) * rate; return; }
      const prev = ph(i - 1), next = ph(i + 1);
      if (u.initial) wordStarts.push(t);
      const q = u.ph;
      let d = dur(u, next);
      if (iso) {
        if (q.manner === "vowel") d *= i === 0 ? 2.6 : 1.9;
        else if (q.manner === "fricative" && q.isolate === "hold") d *= 3.2;
        else if (q.manner === "nasal") d *= 3.6;
      }
      switch (q.manner) {
        case "vowel": vowel(u, t, d, prev, next); break;
        case "stop": d = stop(u, i, t, prev, next); break;
        case "affricate": d = affricate(u, i, t, prev, next); break;
        case "fricative": fricative(u, i, t, d, prev, next); break;
        case "nasal": nasal(u, t, d); break;
        case "aspirate": aspirate(i, t, d, prev, next); break;
        default: sonorant(u, t, d);
      }
      marks.push({ ph: q, t0: t, t1: t + d });
      t += d;
    });
    for (const k of [P.AV, P.AH, P.AF, P.AF2, P.AN]) tr.ramp(k, t - 0.006, t + 0.012, 0);
    const speechEnd = t;
    const duration = t + 0.07;

    // pitch contour at 1 ms: gentle declination, small reset at each word, a lift on each syllable, a final fall
    const n = Math.ceil(duration * 1000) + 2, table = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const s = k / 1000, x = clamp(s / Math.max(0.2, speechEnd), 0, 1);
      let m = iso ? 1.03 - 0.1 * x : 1.05 - 0.15 * x;
      let ws = -1; for (const w of wordStarts) if (w <= s) ws = w;
      if (ws >= 0 && !iso) m += 0.04 * Math.exp(-(s - ws) / 0.32);
      for (const c of nuclei) { const dz = (s - c) / 0.055; if (Math.abs(dz) < 4) m += 0.028 * Math.exp(-0.5 * dz * dz); }
      const fin = clamp((s - (speechEnd - 0.2)) / 0.2, 0, 1);
      m *= 1 - 0.1 * fin * fin;
      table[k] = v.f0 * m;
    }
    const f0 = (s: number): number => {
      const x = clamp(s * 1000, 0, n - 2), k = Math.floor(x), a = x - k;
      return (table[k] as number) * (1 - a) + (table[k + 1] as number) * a;
    };
    return { tracks: tr, duration, f0, marks };
  }
}
