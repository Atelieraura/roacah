import { ALPHABET } from "../content/alphabet.ts";
import { AvestanScript } from "../core/Script.ts";

/**
 * Offline formant synthesiser. Safari has no Avestan (or Persian) speech voice, so letters and words are built from
 * phonemes: a glottal buzz shaped by three resonances (vowels, nasals, glides) plus filtered noise (fricatives and
 * stop bursts). It is an approximation for learning the sound classes, not a native recitation. Recorded audio can
 * replace it later without changing any screen.
 */
interface Seg { d: number; f: [number, number, number]; v: number; n: number; nf: number; nq: number; h: number }
const NEUTRAL: [number, number, number] = [500, 1500, 2500];
const seg = (p: Partial<Seg> & { d: number }): Seg => ({ f: NEUTRAL, v: 0, n: 0, nf: 3000, nq: 1, h: 0, ...p });
const vowel = (f1: number, f2: number, f3: number, d: number, v = 1): Seg => seg({ d, f: [f1, f2, f3], v });
const fric = (nf: number, nq: number, n: number, voiced: boolean, d = 0.12): Seg => seg({ d, v: voiced ? 0.4 : 0, n, nf, nq });
const stop = (burstHz: number, voiced: boolean): Seg[] => [
  seg({ d: 0.06, f: [250, 1200, 2300], v: voiced ? 0.18 : 0 }),
  seg({ d: 0.02, f: [250, 1200, 2300], v: voiced ? 0.2 : 0, n: 0.8, nf: burstHz, nq: 0.9 }),
];
const affricate = (voiced: boolean): Seg[] => [...stop(3200, voiced), fric(3200, 1, 0.5, voiced, 0.07)];
const nasal = (f2: number, f3: number): Seg => seg({ d: 0.1, f: [250, f2, f3], v: 0.7 });
const glide = (f1: number, f2: number, f3: number, d = 0.08): Seg => seg({ d, f: [f1, f2, f3], v: 0.8 });
const aspirate = (): Seg => seg({ d: 0.1, h: 0.6 });

/** One entry per letter, in the order of the alphabet table (U+10B00 onward). */
const PHON: (Seg[] | null)[] = [
  [vowel(750, 1250, 2500, 0.1)], [vowel(750, 1250, 2500, 0.22)], [vowel(550, 950, 2500, 0.14)], [vowel(550, 950, 2500, 0.24)],
  [vowel(650, 1100, 2500, 0.16, 0.85)], [vowel(650, 1100, 2500, 0.24, 0.85)], [vowel(500, 1450, 2500, 0.09)], [vowel(500, 1450, 2500, 0.2)],
  [vowel(500, 1850, 2500, 0.1)], [vowel(450, 2000, 2600, 0.22)], [vowel(500, 900, 2400, 0.1)], [vowel(420, 800, 2400, 0.22)],
  [vowel(320, 2150, 2800, 0.09)], [vowel(320, 2150, 2800, 0.2)], [vowel(330, 900, 2300, 0.09)], [vowel(330, 900, 2300, 0.2)],
  stop(1800, false), [fric(1800, 0.8, 0.45, false)], [fric(2600, 0.9, 0.45, false)], [fric(1200, 0.8, 0.45, false)],
  stop(1800, true), stop(1800, true), [fric(1800, 0.8, 0.3, true)], affricate(false), affricate(true),
  stop(4000, false), [fric(5500, 0.3, 0.2, false)], stop(4000, true), [fric(4000, 0.3, 0.12, true)], stop(4000, false),
  stop(900, false), [fric(4500, 0.3, 0.2, false)], stop(900, true), [fric(1500, 0.3, 0.12, true)],
  [nasal(1200, 2300)], [nasal(1400, 2400)], [nasal(1000, 2200)], [nasal(1500, 2400)], [nasal(1500, 2400)], [nasal(1500, 2400)],
  [nasal(1000, 2200)], [nasal(1000, 2200)], [glide(280, 2200, 2900)], [glide(280, 2200, 2900)], [glide(300, 900, 2200)],
  [glide(400, 1300, 1700, 0.07)], [glide(350, 1100, 2400)], [fric(7000, 1.5, 0.5, false)], [fric(7000, 1.5, 0.5, true)],
  [fric(3200, 1.2, 0.5, false)], [fric(3200, 1.2, 0.5, true)], [fric(3000, 1.2, 0.5, false)], [fric(3000, 1.2, 0.5, false)], [aspirate()],
];
const INDEX = new Map<string, number>(ALPHABET.map((l, i) => [l.t, i]));
const isVowel = (i: number): boolean => i < 16;
const isStopLike = (i: number): boolean => [16, 20, 21, 23, 24, 25, 27, 29, 30, 32].includes(i);

export class AvestanVoice {
  private ctx: AudioContext | null = null;
  private stopNow: (() => void) | null = null;
  private sessionSet = false;

  private context(): AudioContext | null {
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (!this.sessionSet && nav.audioSession) { nav.audioSession.type = "playback"; this.sessionSet = true; } // audible with the iPhone silent switch on
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      this.ctx ??= new C();
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }

  /** Speaks one letter: stops, h and nasals get a short schwa so they can be heard; sounds that last are held longer. */
  letter(t: string): void {
    const i = INDEX.get(t.normalize("NFC"));
    if (i === undefined) return;
    const segs = [...(PHON[i] ?? [])];
    const hold = isVowel(i) ? 1.3 : isStopLike(i) ? 1 : 2.4;
    const scaled = segs.map((s) => ({ ...s, d: s.d * hold }));
    if (!isVowel(i) && (isStopLike(i) || i === 53)) scaled.push(...(PHON[6] ?? []));
    this.play(scaled);
  }

  /** Speaks a word or a short phrase written in transliteration. Words are separated by a small pause. */
  say(text: string): void {
    const segs: Seg[] = [];
    text.split(/\s+/).filter(Boolean).forEach((w, k) => {
      if (k > 0) segs.push(seg({ d: 0.16 }));
      for (const tok of AvestanScript.tokens(w)) {
        const i = INDEX.get(tok);
        if (i !== undefined && PHON[i]) segs.push(...(PHON[i] as Seg[]));
      }
    });
    this.play(segs);
  }

  private play(segs: Seg[]): void {
    const ctx = this.context();
    if (!ctx || segs.length === 0) return;
    this.stopNow?.();
    const t0 = ctx.currentTime + 0.04;
    const total = segs.reduce((a, s) => a + s.d, 0);

    const master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(125, t0);
    osc.frequency.linearRampToValueAtTime(100, t0 + total);
    const vg = ctx.createGain(); vg.gain.value = 0;
    osc.connect(vg);

    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const ng = ctx.createGain(); ng.gain.value = 0;
    const nf = ctx.createBiquadFilter(); nf.type = "bandpass";
    noise.connect(ng).connect(nf).connect(master);
    const hg = ctx.createGain(); hg.gain.value = 0;
    noise.connect(hg);

    const Q = [6, 10, 12], G = [1, 0.7, 0.4];
    const bands = [0, 1, 2].map((k) => {
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = Q[k] as number;
      const g = ctx.createGain(); g.gain.value = (G[k] as number) * 0.9;
      vg.connect(f); hg.connect(f); f.connect(g).connect(master);
      return f;
    });

    [vg, ng, hg].forEach((g) => g.gain.setValueAtTime(0, t0));
    nf.frequency.setValueAtTime(segs[0]?.nf ?? 3000, t0);
    nf.Q.setValueAtTime(segs[0]?.nq ?? 1, t0);
    let t = t0;
    segs.forEach((s) => {
      const r = Math.min(0.02, s.d / 2);
      bands.forEach((f, k) => f.frequency.linearRampToValueAtTime(s.f[k] as number, t + r));
      vg.gain.linearRampToValueAtTime(s.v * 0.5, t + r);
      ng.gain.linearRampToValueAtTime(s.n * 0.5, t + r);
      hg.gain.linearRampToValueAtTime(s.h * 1.2, t + r);
      nf.frequency.linearRampToValueAtTime(s.nf, t + r);
      nf.Q.linearRampToValueAtTime(s.nq, t + r);
      t += s.d;
    });
    [vg, ng, hg].forEach((g) => g.gain.linearRampToValueAtTime(0, t + 0.05));
    bands.forEach((f, k) => f.frequency.setValueAtTime(segs[0]?.f[k] as number, t0));
    osc.start(t0); noise.start(t0);
    const end = t + 0.1;
    osc.stop(end); noise.stop(end);
    const stop = (): void => { try { osc.stop(); noise.stop(); master.disconnect(); } catch { /* already stopped */ } };
    this.stopNow = stop;
    window.setTimeout(() => { if (this.stopNow === stop) this.stopNow = null; }, (end - ctx.currentTime) * 1000 + 50);
  }
}
