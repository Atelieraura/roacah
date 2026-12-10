/**
 * Klatt style cascade/parallel formant synthesiser (D. H. Klatt, "Software for a cascade/parallel formant
 * synthesizer", J. Acoust. Soc. Am. 67, 1980), written as plain sample DSP so the result is deterministic, identical on
 * every device and testable in Node. Nothing here touches Web Audio: the engine renders a Float32Array and the
 * app plays it as one AudioBuffer.
 *
 * Signal flow per sample:
 *   voicing  = glottal flow derivative (Rosenberg style pulse, jitter, shimmer, spectral tilt)
 *   cascade  = (voicing + aspiration + pulsed breath) -> nasal pole/zero -> F1 -> F2 -> F3 -> F4 -> F5
 *   parallel = frication noise -> two band-pass filters (place of articulation, stop bursts, sibilants)
 *   output   = cascade + parallel, DC block, loudness normalisation, soft limit
 *
 * Every control parameter has its own breakpoint track, so amplitude can switch fast (a stop burst) while formants glide
 * slowly across the same moment (coarticulation).
 */

export const P = {
  F0D: 0, AV: 1, AH: 2, AF: 3, AF2: 4, AN: 5,
  F1: 6, F2: 7, F3: 8, B1: 9, B2: 10, B3: 11, FZ: 12,
  FC: 13, BC: 14, FC2: 15, BC2: 16, OQ: 17,
} as const;
export type ParamName = keyof typeof P;
export const NPARAM = 18;

const DEFAULTS: number[] = [0, 0, 0, 0, 0, 0, 500, 1500, 2500, 70, 100, 160, 1000, 4000, 2000, 6000, 2500, 0.6];

/** Piecewise linear breakpoints, one track per parameter. */
export class Tracks {
  private readonly ts: number[][] = [];
  private readonly vs: number[][] = [];

  constructor() {
    for (let p = 0; p < NPARAM; p++) { this.ts.push([0]); this.vs.push([DEFAULTS[p] as number]); }
  }

  last(p: number): number { const v = this.vs[p] as number[]; return v[v.length - 1] as number; }
  lastTime(p: number): number { const t = this.ts[p] as number[]; return t[t.length - 1] as number; }

  /** Glide to value v, arriving at time t. */
  to(p: number, t: number, v: number): void {
    const ts = this.ts[p] as number[], vs = this.vs[p] as number[];
    const at = Math.max(t, (ts[ts.length - 1] as number) + 1e-4);
    ts.push(at); vs.push(v);
  }
  /** Keep the current value until time t. */
  hold(p: number, t: number): void { this.to(p, t, this.last(p)); }
  /** Keep the current value until t0, then move to v by t1. This is what makes onsets and offsets sharp and exact. */
  ramp(p: number, t0: number, t1: number, v: number): void {
    if (t0 > this.lastTime(p) + 1e-4) this.hold(p, t0);
    this.to(p, Math.max(t1, t0 + 1e-4), v);
  }
  /** Value at time t (binary search, linear interpolation, clamped at both ends). */
  at(p: number, t: number): number {
    const ts = this.ts[p] as number[], vs = this.vs[p] as number[];
    if (t <= (ts[0] as number)) return vs[0] as number;
    const n = ts.length;
    if (t >= (ts[n - 1] as number)) return vs[n - 1] as number;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if ((ts[mid] as number) <= t) lo = mid; else hi = mid; }
    const t0 = ts[lo] as number, t1 = ts[hi] as number;
    const a = (t - t0) / (t1 - t0);
    return (vs[lo] as number) * (1 - a) + (vs[hi] as number) * a;
  }
}

/** Deterministic white noise so a word sounds exactly the same every time it is played. */
export class Noise {
  private s: number;
  constructor(seed = 0x9e3779b9) { this.s = seed >>> 0 || 1; }
  next(): number {
    let x = this.s;
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    this.s = x;
    return x / 2147483648 - 1;
  }
}

/** Klatt resonator: unity gain at DC. */
class Resonator {
  a = 1; b = 0; c = 0; private y1 = 0; private y2 = 0;
  constructor(private readonly fs: number) {}
  set(f: number, bw: number): void {
    const fc = Math.min(Math.max(f, 40), this.fs * 0.46);
    const c = -Math.exp(-2 * Math.PI * bw / this.fs);
    const b = 2 * Math.exp(-Math.PI * bw / this.fs) * Math.cos(2 * Math.PI * fc / this.fs);
    this.c = c; this.b = b; this.a = 1 - b - c;
  }
  run(x: number): number {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2;
    this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** Klatt anti-resonator (nasal zero). */
class AntiResonator {
  A = 1; B = 0; C = 0; private x1 = 0; private x2 = 0;
  constructor(private readonly fs: number) {}
  set(f: number, bw: number): void {
    const fc = Math.min(Math.max(f, 40), this.fs * 0.46);
    const c = -Math.exp(-2 * Math.PI * bw / this.fs);
    const b = 2 * Math.exp(-Math.PI * bw / this.fs) * Math.cos(2 * Math.PI * fc / this.fs);
    const a = 1 - b - c;
    this.A = 1 / a; this.B = -b / a; this.C = -c / a;
  }
  run(x: number): number {
    const y = this.A * x + this.B * this.x1 + this.C * this.x2;
    this.x2 = this.x1; this.x1 = x;
    return y;
  }
}

/** One RBJ band-pass section, 0 dB peak gain. */
class BiquadBP {
  private b0 = 0; private b2 = 0; private a1 = 0; private a2 = 0;
  private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  set(fc: number, q: number, fs: number): void {
    const w = 2 * Math.PI * fc / fs, al = Math.sin(w) / (2 * q), a0 = 1 + al;
    this.b0 = al / a0; this.b2 = -al / a0; this.a1 = -2 * Math.cos(w) / a0; this.a2 = (1 - al) / a0;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** Fourth order band-pass (two sections) so noise bands have steep skirts like real fricative spectra. */
class BandPass {
  private readonly s1 = new BiquadBP(); private readonly s2 = new BiquadBP();
  constructor(private readonly fs: number) {}
  set(f: number, bw: number): void {
    const fc = Math.min(Math.max(f, 100), this.fs * 0.46);
    const q = Math.max(0.5, fc / Math.max(bw * 1.5, 60));
    this.s1.set(fc, q, this.fs); this.s2.set(fc, q, this.fs);
  }
  run(x: number): number { return this.s2.run(this.s1.run(x)); }
}

export interface SynthOptions {
  sampleRate: number;
  /** Fundamental frequency in Hz as a function of time (seconds). */
  f0: (t: number) => number;
  /** Formants above F3 scale with the voice. */
  formantScale: number;
  /** Pulsed breath noise mixed into voicing, 0 to 0.2. Small amounts remove the "buzzy" robot quality. */
  breath: number;
  jitter: number;
  shimmer: number;
  /** Final loudness (RMS) so every word and letter plays at the same level. */
  targetRms: number;
}

const GAIN_VOICE = 0.0105;
const GAIN_FRIC = 0.55;
const GAIN_ASP = 0.012;

export class KlattSynth {
  constructor(private readonly o: SynthOptions) {}

  render(tr: Tracks, duration: number): Float32Array {
    const fs = this.o.sampleRate;
    const n = Math.max(1, Math.ceil(duration * fs));
    const out = new Float32Array(n);
    const hop = Math.max(16, Math.round(fs * 0.001));
    const noise = new Noise(), jit = new Noise(12345);

    const r1 = new Resonator(fs), r2 = new Resonator(fs), r3 = new Resonator(fs), r4 = new Resonator(fs), r5 = new Resonator(fs);
    const np = new Resonator(fs), nz = new AntiResonator(fs);
    np.set(270, 100);
    const bp1 = new BandPass(fs), bp2 = new BandPass(fs);
    const sc = this.o.formantScale;
    r4.set(3500 * sc, 260); r5.set(4700 * sc, 330);

    let phase = 0, tp = 0.37, tn = 0.23, ampJ = 1, f0Mul = 1;
    let tilt = 0, tiltK = Math.exp(-2 * Math.PI * 3800 / fs);
    let av0 = 0, ah0 = 0, af0 = 0, af20 = 0, an0 = 0;

    for (let i0 = 0; i0 < n; i0 += hop) {
      const tm = (i0 + hop / 2) / fs, te = (i0 + hop) / fs;
      const f1 = tr.at(P.F1, tm), f2 = tr.at(P.F2, tm), f3 = tr.at(P.F3, tm);
      r1.set(f1, tr.at(P.B1, tm)); r2.set(f2, tr.at(P.B2, tm)); r3.set(f3, tr.at(P.B3, tm));
      nz.set(tr.at(P.FZ, tm), 100);
      bp1.set(tr.at(P.FC, tm), tr.at(P.BC, tm)); bp2.set(tr.at(P.FC2, tm), tr.at(P.BC2, tm));
      const oq = tr.at(P.OQ, tm);
      const av1 = tr.at(P.AV, te), ah1 = tr.at(P.AH, te), af1 = tr.at(P.AF, te), af21 = tr.at(P.AF2, te), an1 = tr.at(P.AN, te);
      const f0d = tr.at(P.F0D, tm);
      const end = Math.min(n, i0 + hop);
      for (let i = i0; i < end; i++) {
        const k = (i - i0 + 1) / hop;
        const av = av0 + (av1 - av0) * k, ah = ah0 + (ah1 - ah0) * k, af = af0 + (af1 - af0) * k;
        const af2 = af20 + (af21 - af20) * k, an = an0 + (an1 - an0) * k;
        const t = i / fs;

        // glottal flow derivative
        const f0 = Math.max(50, (this.o.f0(t) + f0d) * f0Mul);
        phase += f0 / fs;
        if (phase >= 1) {
          phase -= 1;
          f0Mul = 1 + this.o.jitter * jit.next();
          ampJ = 1 + this.o.shimmer * jit.next();
          tp = oq * 0.62; tn = oq * 0.38;
        }
        let d = 0, flow = 0;
        if (phase < tp) { d = (Math.PI / (2 * tp)) * Math.sin(Math.PI * phase / tp); flow = 0.5 * (1 - Math.cos(Math.PI * phase / tp)); }
        else if (phase < tp + tn) { const q = (phase - tp) / tn; d = -(Math.PI / (2 * tn)) * Math.sin(Math.PI / 2 * q); flow = Math.cos(Math.PI / 2 * q); }
        d /= Math.PI / (2 * tn);
        tilt = (1 - tiltK) * d + tiltK * tilt;
        const voice = tilt * av * ampJ;

        const nz0 = noise.next();
        const breath = nz0 * this.o.breath * flow * av;
        const asp = noise.next() * ah * (GAIN_ASP / GAIN_VOICE);
        let x = (voice + breath + asp) * GAIN_VOICE;

        if (an > 0.001) {
          const xn = np.run(nz.run(x));
          x += an * (xn - x);
        }
        let y = r5.run(r4.run(r3.run(r2.run(r1.run(x)))));

        // frication / bursts, pitch-synchronously modulated while voicing is on
        const fn = noise.next();
        const mod = 1 - 0.6 * Math.min(1, av) * (1 - flow);
        const fr = (bp1.run(fn) * af + bp2.run(fn) * af2) * GAIN_FRIC * mod;
        y += fr;
        out[i] = y;
      }
      av0 = av1; ah0 = ah1; af0 = af1; af20 = af21; an0 = an1;
    }
    return this.finish(out);
  }

  /** DC block, normalise by RMS of the active part, soft limit, 6 ms fades. */
  private finish(x: Float32Array): Float32Array {
    const n = x.length, fs = this.o.sampleRate;
    let x1 = 0, y1 = 0, peak = 0;
    for (let i = 0; i < n; i++) {
      const v = x[i] as number, y = v - x1 + 0.995 * y1;
      x1 = v; y1 = y; x[i] = y;
      const a = Math.abs(y); if (a > peak) peak = a;
    }
    if (peak < 1e-9) return x;
    let s = 0, c = 0;
    const gate = peak * 0.03;
    for (let i = 0; i < n; i++) { const a = Math.abs(x[i] as number); if (a > gate) { s += a * a; c++; } }
    const rms = Math.sqrt(s / Math.max(1, c));
    const g = Math.min(0.92 / peak, this.o.targetRms / Math.max(rms, 1e-9));
    const fade = Math.min(Math.round(fs * 0.006), n >> 1);
    for (let i = 0; i < n; i++) {
      let v = (x[i] as number) * g;
      if (i < fade) v *= i / fade;
      if (i >= n - fade) v *= (n - 1 - i) / fade;
      x[i] = Math.tanh(v / 0.9) * 0.9;
    }
    return x;
  }
}

/** 16 bit mono WAV, for the offline preview script and tests. */
export function toWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o: number, s: string): void => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i] as number)) * 32767), true);
  return new Uint8Array(buf);
}
