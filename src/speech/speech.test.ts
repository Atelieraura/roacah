import { describe, expect, it } from "vitest";
import { ALPHABET } from "../content/alphabet.ts";
import { ContentLibrary } from "../content/Library.ts";
import { PHONEMES, PronunciationGuide } from "./Phonology.ts";
import { SpeechEngine } from "./SpeechEngine.ts";

const FS = 22050;
const band = (x: Float32Array, a: number, b: number, lo: number, hi: number): number => {
  const i0 = Math.floor(a * FS), n = 1024; let e = 0;
  for (let k = lo; k < hi; k += 40) { let re = 0, im = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), v = (x[i0 + i] as number) * w; re += v * Math.cos(2 * Math.PI * k * i / FS); im -= v * Math.sin(2 * Math.PI * k * i / FS); } e += re * re + im * im; }
  return e;
};

describe("PronunciationGuide", () => {
  it("describes every letter of the alphabet once", () => {
    expect(PHONEMES.length).toBe(ALPHABET.length);
    PHONEMES.forEach((p, i) => expect(p.t).toBe((ALPHABET[i] as { t: string }).t));
  });
  it("reads words into IPA with syllables", () => {
    expect(PronunciationGuide.ipa("ahurō mazdå")).toBe("/a.hu.roː maz.dɒ/");
    expect(PronunciationGuide.ipa("aṣ̌a-")).toBe("/a.ʂa/");
    expect(PronunciationGuide.ipa("yazamaide")).toBe("/ja.za.mai.de/");
  });
  it("says stops with a schwa and continuants alone", () => {
    expect(PronunciationGuide.letter("k").ipa).toBe("/kə/");
    expect(PronunciationGuide.letter("s").ipa).toBe("/s/");
  });
});

describe("SpeechEngine", () => {
  it("renders every letter and every course form cleanly", () => {
    const lib = new ContentLibrary(), forms = new Set<string>();
    lib.words.forEach((w) => forms.add(w.av)); lib.sentences.forEach((s) => forms.add(s.av));
    const all = [...ALPHABET.map((l) => SpeechEngine.letter(l.t, { sampleRate: FS })), ...[...forms].map((f) => SpeechEngine.say(f, { sampleRate: FS }))];
    for (const x of all) {
      let peak = 0, bad = 0; for (const v of x) { if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); }
      expect(bad).toBe(0); expect(peak).toBeGreaterThan(0.1); expect(peak).toBeLessThan(0.95);
      expect(Math.abs(x[0] as number)).toBeLessThan(0.01); expect(Math.abs(x[x.length - 1] as number)).toBeLessThan(0.01);
    }
  });
  it("is deterministic", () => {
    const a = SpeechEngine.say("ahurō", { sampleRate: FS }), b = SpeechEngine.say("ahurō", { sampleRate: FS });
    expect(a.length).toBe(b.length); expect(a.every((v, i) => v === b[i])).toBe(true);
  });
  it("puts vowel formants where they belong", () => {
    const i = SpeechEngine.letter("i", { sampleRate: FS }), u = SpeechEngine.letter("u", { sampleRate: FS });
    const mi = Math.floor(i.length / 2) / FS - 0.02, mu = Math.floor(u.length / 2) / FS - 0.02;
    expect(band(i, mi, 0, 2000, 2800)).toBeGreaterThan(band(u, mu, 0, 2000, 2800) * 3);
    expect(band(u, mu, 0, 700, 1200)).toBeGreaterThan(band(i, mi, 0, 700, 1200));
  });
  it("keeps sibilants high and velars low, and both quieter than vowels", () => {
    const s = SpeechEngine.letter("s", { sampleRate: FS }), x = SpeechEngine.letter("x", { sampleRate: FS });
    const ms = Math.floor(s.length / 2) / FS - 0.02, mx = Math.floor(x.length / 2) / FS - 0.02;
    expect(band(s, ms, 0, 5000, 8000)).toBeGreaterThan(band(s, ms, 0, 500, 3000) * 5);
    expect(band(x, mx, 0, 1200, 2600)).toBeGreaterThan(band(x, mx, 0, 5000, 8000) * 5);
  });
});
