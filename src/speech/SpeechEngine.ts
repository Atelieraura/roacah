import { Articulator, type VoiceProfile } from "./Articulator.ts";
import { KlattSynth } from "./Klatt.ts";
import { PronunciationGuide, type Pronunciation } from "./Phonology.ts";

export interface RenderOptions { sampleRate: number; rate?: number }
export const DEFAULT_VOICE: VoiceProfile = { f0: 142, formantScale: 1.08, rate: 1 };

/**
 * The whole chain in one place: transliteration -> pronunciation guide (phonemes) -> articulation plan -> samples.
 * Pure functions of text and sample rate, no Web Audio, no randomness.
 */
export class SpeechEngine {
  /** Renders running text (words separated by spaces). */
  static say(text: string, o: RenderOptions): Float32Array { return SpeechEngine.synth(PronunciationGuide.parse(text), o, false); }
  /** Renders one letter the way a teacher says it alone. */
  static letter(token: string, o: RenderOptions): Float32Array { return SpeechEngine.synth(PronunciationGuide.letter(token), o, true); }

  static synth(pron: Pronunciation, o: RenderOptions, isolated: boolean): Float32Array {
    if (pron.units.length === 0) return new Float32Array(0);
    const voice: VoiceProfile = { ...DEFAULT_VOICE, rate: o.rate ?? 1 };
    const plan = new Articulator(voice).plan(pron.units, { isolated });
    const synth = new KlattSynth({ sampleRate: o.sampleRate, f0: plan.f0, formantScale: voice.formantScale, breath: 0.035, jitter: 0.004, shimmer: 0.03, targetRms: 0.16 });
    return synth.render(plan.tracks, plan.duration);
  }
}
