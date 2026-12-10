import { ALPHABET } from "../content/alphabet.ts";
import { AvestanScript } from "../core/Script.ts";

/**
 * Pronunciation guide for Avestan. Every letter of the alphabet is described once, as a phoneme with its IPA value
 * (Hoffmann transcription as tabulated in the Wikipedia article "Avestan alphabet", Hintze and Skjærvø for the
 * phonology) and the acoustic recipe a formant synthesiser needs. `PronunciationGuide` then reads a word the way a
 * pronunciation guide does: letters to phonemes, phonemes to syllables, and that phoneme string is the only thing the
 * speech engine ever sees.
 */
export type Manner = "vowel" | "stop" | "affricate" | "fricative" | "nasal" | "glide" | "trill" | "lateral" | "aspirate";
export type Place = "labial" | "dental" | "postalveolar" | "retroflex" | "palatal" | "velar" | "glottal";
export type Formants = readonly [number, number, number];

/** Band-limited noise: centre, bandwidth (Hz) and relative amplitude, with an optional second band. */
export interface NoiseSpec { hz: number; bw: number; amp: number; hz2?: number; bw2?: number; amp2?: number }

export interface Phoneme {
  /** Transliteration token exactly as in the alphabet table. */
  t: string;
  ipa: string;
  manner: Manner;
  place: Place;
  voiced: boolean;
  long: boolean;
  /** Nasalised vowel (ą). */
  nasal: boolean;
  /** Formant targets F1 F2 F3 in Hz for an adult male voice (vowels and sonorants), or coarticulation colour. */
  f: Formants;
  /** Frication spectrum (fricatives, affricates). */
  noise?: NoiseSpec;
  /** Release burst spectrum (stops, affricates). */
  burst?: NoiseSpec;
  /** Nasal anti-resonance in Hz. */
  fz?: number;
  /** Released or not (t̰ has no audible release). */
  released: boolean;
  /** How the letter is said alone: held, or followed by a schwa so a stop can be heard. */
  isolate: "hold" | "schwa";
}

type Row = Omit<Phoneme, "t">;
const NEUTRAL: Formants = [500, 1500, 2500];

const V = (ipa: string, f: Formants, long = false, nasal = false): Row =>
  ({ ipa, manner: "vowel", place: "glottal", voiced: true, long, nasal, f, released: true, isolate: "hold" });
const S = (ipa: string, place: Place, voiced: boolean, burst?: NoiseSpec, released = true): Row =>
  ({ ipa, manner: "stop", place, voiced, long: false, nasal: false, f: NEUTRAL, burst, released, isolate: "schwa" });
const A = (ipa: string, voiced: boolean, burst: NoiseSpec, fric: NoiseSpec): Row =>
  ({ ipa, manner: "affricate", place: "postalveolar", voiced, long: false, nasal: false, f: NEUTRAL, noise: fric, burst, released: true, isolate: "schwa" });
const F = (ipa: string, place: Place, voiced: boolean, noise: NoiseSpec, f: Formants = NEUTRAL, isolate: "hold" | "schwa" = "hold"): Row =>
  ({ ipa, manner: "fricative", place, voiced, long: false, nasal: false, f, noise, released: true, isolate });
const N = (ipa: string, place: Place, f: Formants, fz: number): Row =>
  ({ ipa, manner: "nasal", place, voiced: true, long: false, nasal: false, f, fz, released: true, isolate: "hold" });
const G = (ipa: string, place: Place, f: Formants, manner: Manner = "glide"): Row =>
  ({ ipa, manner, place, voiced: true, long: false, nasal: false, f, released: true, isolate: "schwa" });

const sib = (hz: number, bw: number, amp: number, hz2?: number, bw2?: number, amp2?: number): NoiseSpec => ({ hz, bw, amp, hz2, bw2, amp2 });

/** One row per letter, same order as the alphabet table (U+10B00 onward). The comment names the letter. */
const ROWS: Row[] = [
  V("a", [680, 1300, 2500]),                       // a
  V("aː", [730, 1200, 2500], true),                // ā
  V("ɒ", [600, 920, 2450]),                        // å
  V("ɒː", [640, 940, 2450], true),                 // å long
  V("ã", [650, 1250, 2500], false, true),          // ą
  V("ãː", [650, 1250, 2500], true, true),          // ą long
  V("ə", [500, 1450, 2500]),                       // ə
  V("əː", [500, 1450, 2500], true),                // ə long
  V("e", [470, 2000, 2650]),                       // e
  V("eː", [420, 2100, 2750], true),                // ē
  V("o", [470, 900, 2400]),                        // o
  V("oː", [410, 800, 2400], true),                 // ō
  V("i", [310, 2200, 2950]),                       // i
  V("iː", [270, 2290, 3010], true),                // ī
  V("u", [340, 950, 2250]),                        // u
  V("uː", [300, 870, 2240], true),                 // ū
  S("k", "velar", false, sib(1800, 1400, 0.9)),      // k
  F("x", "velar", false, sib(1700, 1100, 0.58)),   // x
  F("ç", "palatal", false, sib(3400, 2000, 0.54)),  // x́
  F("xʷ", "velar", false, sib(1100, 800, 0.66)),    // xᵛ
  S("g", "velar", true, sib(1800, 1400, 0.5)),     // g
  S("g", "velar", true, sib(1800, 1400, 0.5)),     // ġ
  F("ɣ", "velar", true, sib(1500, 1000, 0.55), [350, 1300, 2300], "schwa"), // γ
  A("tʃ", false, sib(3100, 1800, 0.65), sib(3100, 1800, 0.6, 5200, 3000, 0.2)), // c
  A("dʒ", true, sib(3100, 1800, 0.45), sib(3100, 1800, 0.45, 5200, 3000, 0.15)), // j
  S("t", "dental", false, sib(4200, 2600, 0.82)),     // t
  F("θ", "dental", false, sib(5200, 4500, 0.21)),  // θ
  S("d", "dental", true, sib(4000, 2600, 0.55)),    // d
  F("ð", "dental", true, sib(5000, 4500, 0.16), [300, 1500, 2600], "schwa"), // δ
  S("t̚", "dental", false, undefined, false),       // t̰
  S("p", "labial", false, sib(1200, 2000, 0.6)),   // p
  F("f", "labial", false, sib(4800, 5000, 0.22)),  // f
  S("b", "labial", true, sib(1000, 2000, 0.4)),   // b
  F("β", "labial", true, sib(4000, 4500, 0.12), [300, 900, 2100], "schwa"), // β
  N("ŋ", "velar", [250, 1300, 2200], 3000),        // ŋ
  N("ŋ", "velar", [250, 1900, 2600], 3000),        // ŋ́
  N("ŋʷ", "velar", [250, 900, 2200], 2800),        // ŋᵛ
  N("n", "dental", [250, 1500, 2500], 1800),       // n
  N("ɲ", "palatal", [250, 1900, 2800], 2400),      // ń
  N("ɳ", "retroflex", [250, 1400, 2000], 1500),    // ṇ
  N("m", "labial", [250, 1050, 2200], 1000),       // m
  N("m", "labial", [250, 1050, 2200], 1000),       // m̨
  G("j", "palatal", [280, 2200, 3000]),            // ẏ
  G("j", "palatal", [280, 2200, 3000]),            // y
  G("w", "labial", [300, 700, 2200]),              // v
  G("r", "dental", [450, 1300, 1800], "trill"),    // r
  G("l", "dental", [360, 1100, 2600], "lateral"),  // l
  F("s", "dental", false, sib(6500, 3000, 0.93, 4500, 2500, 0.37)),            // s
  F("z", "dental", true, sib(6500, 3000, 0.5, 4500, 2500, 0.19), NEUTRAL), // z
  F("ʃ", "postalveolar", false, sib(3100, 1800, 1.04, 5200, 3000, 0.36)),     // š
  F("ʒ", "postalveolar", true, sib(3100, 1800, 0.5, 5200, 3000, 0.17)),    // ž
  F("ɕ", "palatal", false, sib(3900, 1800, 0.8)),  // š́
  F("ʂ", "retroflex", false, sib(2500, 1500, 0.85)), // ṣ̌
  { ipa: "h", manner: "aspirate", place: "glottal", voiced: false, long: false, nasal: false, f: NEUTRAL, released: true, isolate: "schwa" }, // h
];

export const PHONEMES: Phoneme[] = ROWS.map((r, i) => ({ ...r, t: (ALPHABET[i] as { t: string }).t }));
const BY_TOKEN = new Map<string, Phoneme>(PHONEMES.map((p) => [p.t, p]));
const SCHWA = BY_TOKEN.get("\u0259") as Phoneme;

export interface Phone { kind: "phone"; ph: Phoneme; word: number; initial: boolean; final: boolean; syl: number }
export interface Pause { kind: "pause"; ms: number }
export type Unit = Phone | Pause;
export interface Pronunciation { units: Unit[]; ipa: string }

export class PronunciationGuide {
  static phoneme(token: string): Phoneme | undefined { return BY_TOKEN.get(token.normalize("NFC")); }

  /** Reads transliterated text (words separated by spaces) into a phoneme string with syllables and pauses. */
  static parse(text: string): Pronunciation {
    const units: Unit[] = [];
    const words: string[] = [];
    text.split(/\s+/).filter(Boolean).forEach((w) => {
      const phs = AvestanScript.tokens(w).map((t) => BY_TOKEN.get(t)).filter((p): p is Phoneme => p !== undefined);
      if (phs.length === 0) return;
      const wi = words.length;
      if (wi > 0) units.push({ kind: "pause", ms: 130 });
      const syl = PronunciationGuide.syllabify(phs);
      const phones: Phone[] = phs.map((ph, i) => ({ kind: "phone", ph, word: wi, initial: i === 0, final: i === phs.length - 1, syl: syl[i] as number }));
      units.push(...phones);
      words.push(PronunciationGuide.render(phones));
    });
    return { units, ipa: words.length ? "/" + words.join(" ") + "/" : "" };
  }

  static ipa(text: string): string { return PronunciationGuide.parse(text).ipa; }

  /**
   * A single letter, said the way a teacher says it: vowels and continuants are held, stops and the like are followed
   * by a schwa so the consonant can be heard.
   */
  static letter(token: string): Pronunciation {
    const ph = BY_TOKEN.get(token.normalize("NFC"));
    if (!ph) return { units: [], ipa: "" };
    const phones: Phone[] = [{ kind: "phone", ph, word: 0, initial: true, final: ph.isolate === "hold", syl: 0 }];
    if (ph.isolate === "schwa") phones.push({ kind: "phone", ph: SCHWA, word: 0, initial: false, final: true, syl: 0 });
    return { units: phones, ipa: "/" + phones.map((p) => p.ph.ipa).join("") + "/" };
  }

  /** Nuclei are vowels; two vowels in a row form one nucleus (diphthong). A single consonant goes with the following nucleus; two stay together only as obstruent plus liquid or glide (tr, dv), anything else splits (maz.dā, as.ti). */
  private static syllabify(phs: Phoneme[]): number[] {
    const isV = (p: Phoneme | undefined): boolean => p?.manner === "vowel";
    const out = new Array<number>(phs.length).fill(0);
    const nuclei: [number, number][] = [];
    for (let i = 0; i < phs.length; i++) {
      if (!isV(phs[i])) continue;
      let j = i; while (isV(phs[j + 1])) j++;
      nuclei.push([i, j]); i = j;
    }
    if (nuclei.length === 0) return out;
    let syl = 0;
    nuclei.forEach(([a, b], k) => {
      for (let i = a; i <= b; i++) out[i] = syl;
      const nextStart = k + 1 < nuclei.length ? (nuclei[k + 1] as [number, number])[0] : phs.length;
      const cons = nextStart - (b + 1);
      if (k + 1 === nuclei.length) { for (let i = b + 1; i < phs.length; i++) out[i] = syl; return; }
      let onset = cons;                                  // number of consonants given to the next syllable
      while (onset > 1) {
        if (onset === 2 && PronunciationGuide.validPair(phs[nextStart - 2] as Phoneme, phs[nextStart - 1] as Phoneme)) break;
        onset--;
      }
      for (let i = b + 1; i < nextStart - onset; i++) out[i] = syl;
      for (let i = nextStart - onset; i < nextStart; i++) out[i] = syl + 1;
      syl++;
    });
    return out;
  }

  private static validPair(a: Phoneme, b: Phoneme): boolean {
    const obstruent = a.manner === "stop" || a.manner === "fricative" || a.manner === "affricate";
    const liquidGlide = b.manner === "trill" || b.manner === "lateral" || b.manner === "glide";
    return obstruent && liquidGlide;
  }

  private static render(phones: Phone[]): string {
    let s = "";
    phones.forEach((p, i) => { if (i > 0 && p.syl !== (phones[i - 1] as Phone).syl) s += "."; s += p.ph.ipa; });
    return s;
  }
}
