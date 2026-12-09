import { describe, expect, it } from "vitest";
import { ContentLibrary } from "../content/Library.ts";
import { ALPHABET } from "../content/alphabet.ts";
import { Rng } from "../core/Rng.ts";
import { AvestanScript } from "../core/Script.ts";
import { Content } from "./Content.ts";
import { DifficultyDirector } from "./Director.ts";
import { ExerciseFactory } from "./ExerciseFactory.ts";
import { PracticeSession } from "./PracticeSession.ts";
import { ReviewScheduler } from "./Scheduler.ts";
import { SessionPlanner } from "./SessionPlanner.ts";
import { StreakKeeper } from "./Streak.ts";

const lib = new ContentLibrary();

describe("script", () => {
  it("has 54 letters starting at U+10B00", () => {
    expect(ALPHABET).toHaveLength(54);
    expect(ALPHABET[0]?.glyph.codePointAt(0)).toBe(0x10b00);
    expect(ALPHABET[53]?.glyph.codePointAt(0)).toBe(0x10b35);
  });
  it("maps every word, sentence and drill form", () => {
    for (const w of lib.words) expect(AvestanScript.covers(w.av), w.id).toBe(true);
    for (const s of lib.sentences) expect(AvestanScript.covers(s.av), s.id).toBe(true);
  });
  it("folds diacritics for near misses", () => {
    expect(AvestanScript.fold("aṣ̌əm")).toBe(AvestanScript.fold("asem"));
  });
});

describe("scheduler", () => {
  it("promotes on success and demotes on a lapse", () => {
    const a = ReviewScheduler.grade(undefined, "correct", 0);
    const b = ReviewScheduler.grade(a, "correct", 1);
    expect(b.box).toBe(2);
    expect(ReviewScheduler.grade({ ...b, box: 5 }, "wrong", 2).box).toBe(3);
  });
});

describe("director", () => {
  it("eases after misses and stretches after streaks", () => {
    const d = new DifficultyDirector(2.5);
    d.record(false); d.record(false);
    expect(d.level).toBeLessThan(2.5);
    const e = new DifficultyDirector(2);
    for (let i = 0; i < 6; i++) e.record(true);
    expect(e.level).toBeGreaterThan(2);
  });
});

describe("streak", () => {
  it("bridges a missed day with a freeze", () => {
    const c = StreakKeeper.touch({ count: 3, best: 3, last: "2026-01-01", freezes: 1 }, "2026-01-03");
    expect(c.state.count).toBe(4);
    expect(c.state.freezes).toBe(0);
  });
});

describe("sessions", () => {
  it("plays every lesson to the end with random answers", () => {
    const rng = new Rng(7);
    const content = new Content(lib);
    for (const l of lib.lessons) {
      const planner = new SessionPlanner(lib, rng);
      const factory = new ExerciseFactory(rng);
      const pool = [...l.words, ...lib.lessonsBefore(l.id).flatMap((x) => x.words)];
      const s = new PracticeSession({ mode: "lesson", title: l.title, slots: planner.lesson(l, {}, 0), factory, director: new DifficultyDirector(1.5), content, wordPool: pool, sentencePool: planner.sentencePool([l, ...lib.lessonsBefore(l.id)]), lessonId: l.id, level: l.level });
      let guard = 0;
      while (!s.finished && guard++ < 300) {
        const ex = s.current;
        if (!ex) break;
        const a: unknown = ex.kind === "choice" ? (ex as any).options[0].id : ex.kind === "match" ? { missedIds: [] } : ex.kind === "typing" ? "x" : ex.kind === "build" ? (ex as any).answer : ex.kind === "cloze" ? (ex as any).options[0] : undefined;
        s.submit(a);
        s.advance();
      }
      expect(s.finished, l.id).toBe(true);
    }
  });
});
