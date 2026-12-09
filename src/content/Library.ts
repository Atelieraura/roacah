import type { DrillSpec, Lesson, LevelId, RawUnit, Sentence, Unit, Word } from "../core/types.ts";
import { LEVELS } from "../core/types.ts";
import { ALPHABET } from "./alphabet.ts";
import { COURSE } from "./course.ts";

export interface LevelInfo { id: LevelId; title: string; cefr: string; blurb: string }
export const LEVEL_INFO: Record<LevelId, LevelInfo> = {
  A0: { id: "A0", title: "الفبا", cefr: "A0", blurb: "خواندن و نوشتن خط اوستایی" },
  A1: { id: "A1", title: "پایه", cefr: "A1", blurb: "واژه‌های بنیادین و فعل بودن" },
  A2: { id: "A2", title: "آغازین", cefr: "A2", blurb: "حالت‌های دستوری و صرف فعل" },
  B1: { id: "B1", title: "میانی", cefr: "B1", blurb: "امشاسپندان و نخستین عبارت‌های اصیل" },
  B2: { id: "B2", title: "پیشرفته", cefr: "B2", blurb: "قانون‌های آوایی و پیوند با فارسی" },
  C1: { id: "C1", title: "تسلط", cefr: "C1", blurb: "متن‌خوانی و نیایش‌ها" },
};

/** Declension and conjugation tables used by the grammar drills. */
export const CASES: Record<string, { end: string; label: string }> = {
  nom: { end: "ō", label: "فاعلی" }, acc: { end: "əm", label: "مفعولی" }, dat: { end: "āi", label: "برای (دایی)" },
  abl: { end: "āt", label: "از (جدایی)" }, gen: { end: "ahe", label: "از آنِ (اضافی)" }, loc: { end: "e", label: "در (مکانی)" },
};
export const PERSONS: Record<string, { end: string; label: string }> = {
  "1sg": { end: "āmi", label: "من" }, "2sg": { end: "ahi", label: "تو" }, "3sg": { end: "aiti", label: "او" },
  "1pl": { end: "amahi", label: "ما" }, "2pl": { end: "aθa", label: "شما" }, "3pl": { end: "ənti", label: "آنان" },
};

/** Parses the compact course format into typed objects and indexes them. */
export class ContentLibrary {
  readonly units: Unit[] = [];
  private readonly lessonMap = new Map<string, Lesson>();
  private readonly wordMap = new Map<string, Word>();
  private readonly sentenceMap = new Map<string, Sentence>();
  private readonly drillMap = new Map<string, DrillSpec>();

  constructor(raw: Record<LevelId, RawUnit[]> = COURSE) {
    for (const level of LEVELS) raw[level].forEach((u, i) => this.addUnit(level, i, u));
  }

  private addUnit(level: LevelId, index: number, raw: RawUnit): void {
    const lessons = raw.lessons.map((rl, li): Lesson => {
      const lessonId = `${raw.id}-${li + 1}`;
      const base = { unitId: raw.id, lessonId };
      const letters = (rl.letters ?? []).map((t, i): Word => {
        const l = ALPHABET.find((x) => x.t === t.normalize("NFC"));
        if (!l) throw new Error(`Unknown letter ${t}`);
        return { id: `${lessonId}-l${i + 1}`, av: l.t, fa: l.fa, letter: true, ...base };
      });
      const words = (rl.words ?? []).map((s, i): Word => {
        const [av = "", fa = "", hint] = s.split("|");
        return { id: `${lessonId}-w${i + 1}`, av: av.normalize("NFC"), fa, hint, letter: false, ...base };
      });
      const sentences = (rl.sentences ?? []).map((s, i): Sentence => {
        const [av = "", fa = ""] = s.split("|");
        return { id: `${lessonId}-s${i + 1}`, av: av.normalize("NFC"), fa, ...base };
      });
      const drills = (rl.drills ?? []).map((s, i): DrillSpec => {
        const [kind = "case", b = "", slot = "", gloss = ""] = s.split("|");
        return { id: `${lessonId}-d${i + 1}`, kind: kind as "case" | "verb", base: b.normalize("NFC"), slot, gloss, ...base };
      });
      const lesson: Lesson = { id: lessonId, unitId: raw.id, level, title: rl.title, goal: rl.goal, tip: rl.tip, words: [...letters, ...words], sentences, drills };
      lesson.words.forEach((w) => this.wordMap.set(w.id, w));
      sentences.forEach((x) => this.sentenceMap.set(x.id, x));
      drills.forEach((d) => this.drillMap.set(d.id, d));
      this.lessonMap.set(lessonId, lesson);
      return lesson;
    });
    this.units.push({ id: raw.id, level, index, title: raw.title, summary: raw.summary, note: raw.note, lessons });
  }

  get lessons(): Lesson[] { return this.units.flatMap((u) => u.lessons); }
  get words(): Word[] { return [...this.wordMap.values()]; }
  get sentences(): Sentence[] { return [...this.sentenceMap.values()]; }
  get drills(): DrillSpec[] { return [...this.drillMap.values()]; }
  lesson(id: string): Lesson | undefined { return this.lessonMap.get(id); }
  unit(id: string): Unit | undefined { return this.units.find((u) => u.id === id); }
  word(id: string): Word | undefined { return this.wordMap.get(id); }
  sentence(id: string): Sentence | undefined { return this.sentenceMap.get(id); }
  drill(id: string): DrillSpec | undefined { return this.drillMap.get(id); }
  lessonsOf(level: LevelId): Lesson[] { return this.units.filter((u) => u.level === level).flatMap((u) => u.lessons); }
  lessonsBefore(id: string): Lesson[] { const all = this.lessons; return all.slice(0, Math.max(0, all.findIndex((l) => l.id === id))); }

  /** Builds the surface form of a drill: stem plus ending. */
  static form(d: DrillSpec): { form: string; end: string; label: string; options: string[] } {
    const table = d.kind === "case" ? CASES : PERSONS;
    const hit = table[d.slot];
    if (!hit) throw new Error(`Unknown slot ${d.slot}`);
    return { form: d.base + hit.end, end: hit.end, label: hit.label, options: Object.values(table).map((x) => x.end) };
  }
}

export const library = new ContentLibrary();
