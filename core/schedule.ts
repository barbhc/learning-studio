import { addDays } from "./dates.ts";
import { fingerprint } from "./fingerprint.ts";
import type { ReviewEntry } from "./record.ts";
import type { ReviewItem } from "./schemas.ts";

/** Review intervals in days, approved by Barb on 1 December. stage indexes this list. */
export const INTERVALS = [2, 7, 21, 60] as const;

/** S8, R1: a finished lesson puts each of its review items in her record, due in 2 days. */
export function entriesForFinishedLesson(
  lessonId: string,
  items: ReviewItem[],
  finishedOn: string,
  existing: Record<string, ReviewEntry>,
): Record<string, ReviewEntry> {
  const out: Record<string, ReviewEntry> = {};
  for (const item of items) {
    const fp = fingerprint(item);
    const prev = existing[item.id];
    if (prev && prev.fingerprint === fp) continue; // already scheduled as it stands
    out[item.id] = {
      lessonId,
      createdOn: finishedOn,
      fingerprint: fp,
      stage: 0,
      due: addDays(finishedOn, INTERVALS[0]),
      missStreak: 0,
      // a changed item starts again; its earlier answers stay, filed under the old fingerprint
      history: prev ? prev.history : [],
    };
  }
  return out;
}

export type Result = "got" | "partly" | "missed";

/**
 * Reschedule one item after an answer on day `on`. Dates count from the day she answered,
 * not the day it was due, so a late review does not shorten the next gap.
 */
export function reschedule(e: ReviewEntry, result: Result, on: string): ReviewEntry {
  const history = [...e.history, { on, result, fingerprint: e.fingerprint }];
  if (result === "missed") return { ...e, stage: 0, due: addDays(on, INTERVALS[0]), missStreak: e.missStreak + 1, history };
  if (result === "partly") return { ...e, due: addDays(on, INTERVALS[e.stage]), history };
  const stage = Math.min(e.stage + 1, 3) as ReviewEntry["stage"];
  return { ...e, stage, due: addDays(on, INTERVALS[stage]), missStreak: 0, history };
}
