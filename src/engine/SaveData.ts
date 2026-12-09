import type { LevelId } from "../core/types.ts";
import { DEFAULT_GOAL } from "./Rewards.ts";
import type { ItemState } from "./Scheduler.ts";

export interface StreakState { count: number; best: number; last: string | null; freezes: number }
export interface SaveData {
  v: 1;
  created: number;
  onboarded: boolean;
  xp: number;
  goal: number;
  rating: number;
  streak: StreakState;
  days: Record<string, { xp: number; sessions: number; plays?: Record<string, number> }>;
  lessons: Record<string, { stars: number; best: number; plays: number }>;
  items: Record<string, ItemState>;
  skill: Record<LevelId, number>;
  badges: Record<string, number>;
  gates: Record<LevelId, boolean>;
  settings: { sound: boolean; haptics: boolean; reduceMotion: boolean };
  stats: { answered: number; right: number; perfect: number; goalDays: number; typing: number; build: number; cloze: number };
}

export function freshSave(now = Date.now()): SaveData {
  return {
    v: 1, created: now, onboarded: false, xp: 0, goal: DEFAULT_GOAL, rating: 900,
    streak: { count: 0, best: 0, last: null, freezes: 1 }, days: {}, lessons: {}, items: {},
    skill: { A0: 1.3, A1: 1.5, A2: 2, B1: 2.2, B2: 2.5, C1: 2.8 }, badges: {},
    gates: { A0: true, A1: true, A2: false, B1: false, B2: false, C1: false },
    settings: { sound: true, haptics: true, reduceMotion: false },
    stats: { answered: 0, right: 0, perfect: 0, goalDays: 0, typing: 0, build: 0, cloze: 0 },
  };
}

/** Merge unknown or older saved data over a fresh save so missing fields never crash the app. */
export function migrate(raw: unknown): SaveData {
  const base = freshSave();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<SaveData>;
  return {
    ...base, ...r, v: 1,
    streak: { ...base.streak, ...r.streak }, skill: { ...base.skill, ...r.skill },
    gates: { ...base.gates, ...r.gates, A0: true, A1: true }, settings: { ...base.settings, ...r.settings },
    stats: { ...base.stats, ...r.stats }, days: r.days ?? {}, lessons: r.lessons ?? {}, items: r.items ?? {}, badges: r.badges ?? {},
  };
}
