import { audioHub } from "./AudioHub.ts";
import { PronunciationGuide } from "../speech/Phonology.ts";
import { SpeechEngine } from "../speech/SpeechEngine.ts";

/**
 * Playback facade. Text is read by the pronunciation guide, rendered by the formant engine into one AudioBuffer at the
 * device sample rate, cached, and played as a single source with a short fade. No Web Audio node graph is involved in
 * the sound itself, so nothing can smear, hiss or whoosh between sounds. Recorded audio can replace the engine later
 * without changing any screen.
 */
export class AvestanVoice {
  private current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private readonly cache = new Map<string, AudioBuffer>();

  private context(): AudioContext | null { return audioHub.get(); }

  /** Speaks one letter the way a teacher says it alone. */
  letter(t: string): void { this.play("L|" + t, (fs) => SpeechEngine.letter(t, { sampleRate: fs })); }

  /** Speaks a word or phrase written in transliteration. `slow` gives a slower, more deliberate reading. */
  say(text: string, slow = false): void {
    this.play((slow ? "S|" : "W|") + text, (fs) => SpeechEngine.say(text, { sampleRate: fs, rate: slow ? 1.35 : 1 }));
  }

  /** The pronunciation guide (IPA with syllables) the engine reads for this text. */
  ipa(text: string): string { return PronunciationGuide.ipa(text); }

  stop(): void {
    const c = this.current, ctx = audioHub.get();
    if (!c || !ctx) return;
    this.current = null;
    try {
      const t = ctx.currentTime;
      c.gain.gain.cancelScheduledValues(t);
      c.gain.gain.setValueAtTime(c.gain.gain.value, t);
      c.gain.gain.linearRampToValueAtTime(0, t + 0.02);
      c.src.stop(t + 0.03);
    } catch { /* already stopped */ }
  }

  private play(key: string, render: (sampleRate: number) => Float32Array): void {
    const ctx = this.context();
    if (!ctx) return;
    try {
      const k = ctx.sampleRate + "|" + key;
      let buf = this.cache.get(k);
      if (!buf) {
        const samples = render(ctx.sampleRate);
        if (samples.length === 0) return;
        buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        buf.getChannelData(0).set(samples);
        if (this.cache.size >= 160) { const first = this.cache.keys().next().value; if (first !== undefined) this.cache.delete(first); }
        this.cache.set(k, buf);
      }
      this.stop();
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buf;
      src.connect(gain).connect(ctx.destination);
      src.onended = () => { if (this.current?.src === src) this.current = null; src.disconnect(); gain.disconnect(); };
      src.start(ctx.currentTime + 0.01);
      this.current = { src, gain };
    } catch { /* audio unavailable */ }
  }
}
