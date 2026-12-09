import { ContentLibrary } from "../content/Library.ts";
import { AvestanScript } from "../core/Script.ts";
import { Rng } from "../core/Rng.ts";
import type { DrillSpec, Sentence, Word } from "../core/types.ts";
import { BuildExercise, ChoiceExercise, ClozeExercise, Exercise, IntroExercise, MatchExercise, TypingExercise, type Face, type Option } from "./Exercise.ts";

/** Picks plausible wrong answers; at higher tiers they look more like the target (edit distance on folded text). */
export class DistractorPicker {
  constructor(private readonly rng: Rng) {}
  pick(target: Word, pool: readonly Word[], n: number, similar: boolean): Word[] {
    const same = (a: Word) => a.id === target.id || a.av === target.av || a.fa === target.fa || a.letter !== target.letter;
    const cand = pool.filter((p) => !same(p));
    const uniq = [...new Map(cand.map((c) => [c.av, c])).values()];
    if (!similar) return this.rng.sample(uniq, n);
    const t = AvestanScript.fold(target.av);
    const ranked = this.rng.shuffle(uniq).map((c) => ({ c, d: AvestanScript.distance(AvestanScript.fold(c.av), t) })).sort((a, b) => a.d - b.d).slice(0, Math.max(n * 2, n));
    return this.rng.sample(ranked.map((x) => x.c), n);
  }
}

/** Turns content into playable exercises, adapting the form to the requested tier. */
export class ExerciseFactory {
  private seq = 0;
  private readonly picker: DistractorPicker;
  constructor(private readonly rng: Rng) { this.picker = new DistractorPicker(rng); }
  private id(kind: string): string { return `${kind}-${this.seq++}`; }
  private text(w: Word, face: Face): string { return face === "script" ? AvestanScript.toScript(w.av) : face === "tr" ? w.av : w.fa; }

  intro(w: Word): IntroExercise { return new IntroExercise(this.id("intro"), { kind: "word", id: w.id }, w.av, w.fa, w.letter, w.hint); }

  word(w: Word, tier: number, pool: readonly Word[], produce: boolean): Exercise {
    const ref = { kind: "word" as const, id: w.id };
    if (produce && tier >= 3) return new TypingExercise(this.id("type"), tier, ref, "این را به آوانگاری لاتین بنویسید", AvestanScript.toScript(w.av), w.av, w.fa, tier === 3);
    const n = tier <= 1 ? 2 : 3;
    // Direction by tier: recognition first, then reading, then recall of the script.
    const dirs: [Face, Face, string][] = w.letter
      ? [["script", "tr", "این نویسه چه می‌خوانیم؟"], ["tr", "script", `کدام نویسه «${w.av}» است؟`]]
      : [["script", "fa", "معنی این واژه چیست؟"], ["tr", "fa", "معنی این واژه چیست؟"], ["script", "tr", "این واژه را چگونه می‌خوانیم؟"], ["fa", "script", "کدام یک این معنی را دارد؟"]];
    const pickIdx = w.letter ? (tier <= 2 ? 0 : this.rng.int(2)) : tier <= 1 ? this.rng.int(2) : tier === 2 ? 2 * this.rng.int(2) : 2 + this.rng.int(2);
    const [pf, of, ins] = dirs[pickIdx] as [Face, Face, string];
    const wrong = this.picker.pick(w, pool, n, tier >= 3);
    const opts: Option[] = this.rng.shuffle([w, ...wrong]).map((x) => ({ id: x.id, text: this.text(x, of) }));
    return new ChoiceExercise(this.id("choice"), tier, ref, ins, this.text(w, pf), pf, opts, of, w.id, pf === "script" && tier <= 1 ? w.av : undefined);
  }

  match(words: readonly Word[], tier: number): MatchExercise {
    const letters = words.every((w) => w.letter);
    const pairs = words.map((w) => ({ id: w.id, av: w.av, fa: letters ? w.av : w.fa }));
    const left = this.rng.shuffle(pairs.map((p) => p.id));
    let right = this.rng.shuffle(pairs.map((p) => p.id));
    if (pairs.length > 2 && right.every((id, i) => id === left[i])) right = [...right.slice(1), right[0] as string];
    return new MatchExercise(this.id("match"), tier, words.map((w) => ({ kind: "word" as const, id: w.id })), pairs, letters, left, right);
  }

  sentence(s: Sentence, tier: number, pool: readonly Sentence[]): BuildExercise {
    const answer = s.av.split(/\s+/);
    const extra = tier <= 2 ? 0 : tier === 3 ? 2 : 3;
    const have = new Set(answer.map((t) => AvestanScript.norm(t)));
    const spare = [...new Set(pool.filter((p) => p.id !== s.id).flatMap((p) => p.av.split(/\s+/)).filter((t) => !have.has(AvestanScript.norm(t))))];
    const tiles = this.rng.shuffle([...answer, ...this.rng.sample(spare, extra)]).map((text, i) => ({ id: `t${i}`, text }));
    return new BuildExercise(this.id("build"), tier, { kind: "sentence", id: s.id }, s.fa, answer, tiles);
  }

  drill(d: DrillSpec, tier: number): ClozeExercise {
    const f = ContentLibrary.form(d);
    const count = tier <= 2 ? 3 : 4;
    const wrong = this.rng.sample([...new Set(f.options)].filter((o) => o !== f.end), count - 1);
    const why = d.kind === "case" ? `پایانهٔ حالت «${f.label}» برای ستاک a: -${f.end}` : `پایانهٔ شخص «${f.label}»: -${f.end}`;
    return new ClozeExercise(this.id("cloze"), tier, { kind: "drill", id: d.id }, d.base, d.gloss, f.label, this.rng.shuffle([f.end, ...wrong]), f.end, f.form, why);
  }
}
