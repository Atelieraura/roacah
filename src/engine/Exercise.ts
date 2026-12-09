import { AvestanScript } from "../core/Script.ts";
import type { ItemRef, Verdict } from "../core/types.ts";

export type ExerciseKind = "intro" | "choice" | "match" | "typing" | "build" | "cloze";
export type Face = "script" | "tr" | "fa";
export interface Outcome { verdict: Verdict; correct: string; notes: string[]; perRef?: Record<string, Verdict> }
export const refKey = (r: ItemRef): string => `${r.kind}:${r.id}`;

export abstract class Exercise<A = unknown> {
  abstract readonly kind: ExerciseKind;
  constructor(readonly id: string, readonly tier: number, readonly refs: ItemRef[]) {}
  abstract check(answer: A): Outcome;
  get scored(): boolean { return true; }
  protected simple(ok: boolean, correct: string, notes: string[] = []): Outcome {
    const verdict: Verdict = ok ? "correct" : "wrong";
    return { verdict, correct, notes, perRef: Object.fromEntries(this.refs.map((r) => [refKey(r), verdict])) };
  }
}

export class IntroExercise extends Exercise<void> {
  readonly kind = "intro" as const;
  constructor(id: string, ref: ItemRef, readonly av: string, readonly fa: string, readonly letter: boolean, readonly hint?: string) { super(id, 1, [ref]); }
  get scored(): boolean { return false; }
  check(): Outcome { return { verdict: "correct", correct: this.av, notes: [] }; }
}

export interface Option { id: string; text: string }
/** One question, one tap. The prompt and the options each show a face: Avestan script, transliteration or Persian. */
export class ChoiceExercise extends Exercise<string> {
  readonly kind = "choice" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly instruction: string, readonly prompt: string, readonly promptFace: Face,
    readonly options: Option[], readonly optionFace: Face, readonly answerId: string, readonly show?: string) { super(id, tier, [ref]); }
  check(answer: string): Outcome {
    const right = this.options.find((o) => o.id === this.answerId);
    return this.simple(answer === this.answerId, right?.text ?? "");
  }
}

export interface MatchPair { id: string; av: string; fa: string }
export class MatchExercise extends Exercise<{ missedIds: string[] }> {
  readonly kind = "match" as const;
  constructor(id: string, tier: number, refs: ItemRef[], readonly pairs: MatchPair[], readonly letters: boolean, readonly leftOrder: string[], readonly rightOrder: string[]) { super(id, tier, refs); }
  check(a: { missedIds: string[] }): Outcome {
    const perRef: Record<string, Verdict> = {};
    for (const r of this.refs) perRef[refKey(r)] = a.missedIds.includes(r.id) ? "wrong" : "correct";
    const verdict: Verdict = a.missedIds.length === 0 ? "correct" : a.missedIds.length <= 2 ? "near" : "wrong";
    return { verdict, correct: this.pairs.map((p) => `${p.av} = ${p.fa}`).join("\n"), notes: [], perRef };
  }
}

/** Reading production: see the script, type the transliteration. Diacritics are forgiven as a near miss. */
export class TypingExercise extends Exercise<string> {
  readonly kind = "typing" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly instruction: string, readonly prompt: string, readonly answer: string, readonly fa: string, readonly firstLetter: boolean) { super(id, tier, [ref]); }
  check(input: string): Outcome {
    if (AvestanScript.norm(input) === AvestanScript.norm(this.answer)) return this.simple(true, this.answer);
    if (AvestanScript.fold(input) === AvestanScript.fold(this.answer) && AvestanScript.fold(input) !== "") {
      const o = this.simple(true, this.answer, ["تقریباً درست. به نشانه‌های زیر و روی حرف‌ها دقت کنید."]);
      o.verdict = "near";
      if (o.perRef) for (const k of Object.keys(o.perRef)) o.perRef[k] = "near";
      return o;
    }
    return this.simple(false, this.answer);
  }
}

export class BuildExercise extends Exercise<string[]> {
  readonly kind = "build" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly prompt: string, readonly answer: string[], readonly tiles: { id: string; text: string }[]) { super(id, tier, [ref]); }
  check(tokens: string[]): Outcome {
    const ok = tokens.length === this.answer.length && tokens.every((t, i) => AvestanScript.norm(t) === AvestanScript.norm(this.answer[i] as string));
    return this.simple(ok, this.answer.join(" "));
  }
}

export class ClozeExercise extends Exercise<string> {
  readonly kind = "cloze" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly base: string, readonly gloss: string, readonly label: string, readonly options: string[], readonly answer: string, readonly form: string, readonly why: string) { super(id, tier, [ref]); }
  check(end: string): Outcome { return this.simple(end === this.answer, this.form, [this.why]); }
}
