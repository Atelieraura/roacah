/**
 * One AudioContext for the whole app. Feedback sounds and speech used to open separate contexts, and on iPhone two
 * contexts fight over the audio session (category and route changes are audible as a soft "whoosh"). The session is set
 * to "playback" before the context exists, and the context is resumed after interruptions.
 */
class AudioHub {
  private ctx: AudioContext | null = null;
  private sessionSet = false;

  get(): AudioContext | null {
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (!this.sessionSet && nav.audioSession) { nav.audioSession.type = "playback"; this.sessionSet = true; } // audible with the silent switch on
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      this.ctx ??= new C();
      if (this.ctx.state === "suspended" || (this.ctx.state as string) === "interrupted") void this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }
}
export const audioHub = new AudioHub();
