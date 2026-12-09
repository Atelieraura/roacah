import type { ContentLibrary } from "../content/Library.ts";
import type { LevelId } from "../core/types.ts";
import type { SaveData } from "./SaveData.ts";
import { ReviewScheduler } from "./Scheduler.ts";

export interface BadgeCtx { save: SaveData; knownWords: number; lessonsDone: number; levelsDone: Set<LevelId> }
export interface BadgeDef { id: string; title: string; desc: string; test(c: BadgeCtx): boolean }
const def = (id: string, title: string, desc: string, test: (c: BadgeCtx) => boolean): BadgeDef => ({ id, title, desc, test });

export class BadgeBook {
  static readonly all: BadgeDef[] = [
    def("first-light", "نخستین پرتو", "نخستین درس را به پایان برسانید.", (c) => c.lessonsDone >= 1),
    def("scribe", "دبیر", "کل الفبا (درس‌های A0) را تمام کنید.", (c) => c.levelsDone.has("A0")),
    def("streak-3", "سه روز پیاپی", "سه روز پشت‌سرهم تمرین کنید.", (c) => c.save.streak.best >= 3),
    def("streak-7", "هفت روز پیاپی", "هفت روز پشت‌سرهم تمرین کنید.", (c) => c.save.streak.best >= 7),
    def("streak-30", "سی روز پیاپی", "سی روز پشت‌سرهم تمرین کنید.", (c) => c.save.streak.best >= 30),
    def("words-25", "گنجینهٔ کوچک", "۲۵ واژه یا نویسه را یاد بگیرید.", (c) => c.knownWords >= 25),
    def("words-100", "گنجینهٔ میانی", "۱۰۰ واژه یا نویسه را یاد بگیرید.", (c) => c.knownWords >= 100),
    def("typing-20", "دست‌نویس", "۲۰ پاسخ تایپی درست بدهید.", (c) => c.save.stats.typing >= 20),
    def("cases-25", "نحوی", "۲۵ تمرین دستور را درست پاسخ دهید.", (c) => c.save.stats.cloze >= 25),
    def("clean-1", "بی‌خطا", "درسی را بدون هیچ اشتباهی تمام کنید.", (c) => c.save.stats.perfect >= 1),
    def("goal-7", "پایدار", "هفت روز به هدف روزانه برسید.", (c) => c.save.stats.goalDays >= 7),
    def("level-c1", "قلهٔ اوستا", "همهٔ سطح‌ها را تمام کنید.", (c) => c.levelsDone.has("C1")),
  ];
  static byId(id: string): BadgeDef | undefined { return BadgeBook.all.find((b) => b.id === id); }
  static evaluate(c: BadgeCtx): string[] { return BadgeBook.all.filter((b) => !c.save.badges[b.id] && b.test(c)).map((b) => b.id); }
  static countKnown(save: SaveData, lib: ContentLibrary): number {
    return lib.words.filter((w) => { const m = ReviewScheduler.mastery(save.items[`word:${w.id}`]); return m === "known" || m === "mastered"; }).length;
  }
}
