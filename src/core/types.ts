export type LevelId = "A0" | "A1" | "A2" | "B1" | "B2" | "C1";
export const LEVELS: readonly LevelId[] = ["A0", "A1", "A2", "B1", "B2", "C1"];

export interface Word { id: string; av: string; fa: string; hint?: string; letter: boolean; unitId: string; lessonId: string }
export interface Sentence { id: string; av: string; fa: string; unitId: string; lessonId: string }
export interface DrillSpec { id: string; kind: "case" | "verb"; base: string; slot: string; gloss: string; unitId: string; lessonId: string }
export interface Note { title: string; paragraphs: string[]; table?: { head: string[]; rows: string[][] } }
export interface Lesson { id: string; unitId: string; level: LevelId; title: string; goal: string; tip: string; words: Word[]; sentences: Sentence[]; drills: DrillSpec[] }
export interface Unit { id: string; level: LevelId; index: number; title: string; summary: string; note: Note; lessons: Lesson[] }

export interface RawLesson { title: string; goal: string; tip: string; letters?: string[]; words?: string[]; sentences?: string[]; drills?: string[] }
export interface RawUnit { id: string; title: string; summary: string; note: Note; lessons: RawLesson[] }

export type Verdict = "correct" | "near" | "wrong";
export type ItemKind = "word" | "sentence" | "drill";
export interface ItemRef { kind: ItemKind; id: string }
