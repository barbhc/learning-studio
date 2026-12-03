import type { TopicContent } from "./check.ts";
import { daysBetween } from "./dates.ts";
import { fnv1a } from "./fingerprint.ts";
import type { LearnerRecord, ReviewEntry } from "./record.ts";
import { reviewItemsOf, type Lesson, type ReviewItem } from "./schemas.ts";

/** Where a review item lives now: its topic, its lesson and the item as currently written. */
export type ItemHome = { topicId: string; lesson: Lesson; item: ReviewItem };

/** Every review item of every lesson, by topic and item id. An item removed from its lesson has no home. */
export function itemHomes(set: TopicContent[]): Map<string, ItemHome> {
  const m = new Map<string, ItemHome>();
  for (const { topic, lessons } of set) for (const lesson of lessons) for (const item of reviewItemsOf(lesson)) m.set(`${topic.id}/${item.id}`, { topicId: topic.id, lesson, item });
  return m;
}

export type Pick = { topicId: string; lessonId: string; itemId: string; entry: ReviewEntry };
export type Session = { picks: Pick[]; moreWaiting: number; totalDue: number };

/** Items due on or before today, not retired, in a topic she has not declined, and still in their lesson. */
export function dueItems(record: LearnerRecord, homes: Map<string, ItemHome>, today: string): Pick[] {
  const out: Pick[] = [];
  for (const [topicId, ts] of Object.entries(record.topics)) {
    if (ts.placement === "declined") continue;
    for (const [itemId, entry] of Object.entries(ts.review)) {
      if (entry.retired || entry.due > today) continue;
      const home = homes.get(`${topicId}/${itemId}`);
      if (!home) continue; // removed from the lesson by a later edit: kept in the record, not asked
      out.push({ topicId, lessonId: home.lesson.id, itemId, entry });
    }
  }
  return out;
}

const byDue = (a: Pick, b: Pick) => (a.entry.due < b.entry.due ? -1 : a.entry.due > b.entry.due ? 1 : a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0);
const lessonKey = (p: Pick) => `${p.topicId}/${p.lessonId}`;

/**
 * Today's review session (spec: "Picking the session"). R4: at most `cap` items, the most overdue
 * first. R3: one item from each lesson in turn, so a session mixes lessons, topics and types.
 */
export function pickSession(record: LearnerRecord, homes: Map<string, ItemHome>, today: string, cap: number): Session {
  const due = dueItems(record, homes, today).sort(byDue);
  const chosen: Pick[] = [];
  // 1. anything 14 or more days overdue goes first, oldest first, so nothing waits forever
  for (const p of due) if (chosen.length < cap && daysBetween(p.entry.due, today) >= 14) chosen.push(p);
  // 2. the rest in rounds: one from each lesson, lessons in order of their oldest due item
  const groups = new Map<string, Pick[]>();
  for (const p of due) if (!chosen.includes(p)) groups.set(lessonKey(p), [...(groups.get(lessonKey(p)) ?? []), p]);
  const queues = [...groups.values()]; // already in oldest-first order, because `due` is sorted
  while (chosen.length < cap && queues.some((q) => q.length)) {
    for (const q of queues) {
      if (chosen.length >= cap) break;
      const p = q.shift();
      if (p) chosen.push(p);
    }
  }
  return { picks: arrange(chosen, today), moreWaiting: due.length - chosen.length, totalDue: due.length };
}

/** A small seeded generator, so the same day always gives the same order. */
function rng(seed: string) {
  let a = parseInt(fnv1a(seed), 16);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffle with a seed from the date, then keep two items of one lesson apart where that can be done. */
export function arrange(picks: Pick[], today: string): Pick[] {
  const r = rng(`session-${today}`);
  const a = [...picks];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  const out: Pick[] = [];
  const left = [...a];
  while (left.length) {
    const prev = out.at(-1);
    let i = prev ? left.findIndex((p) => lessonKey(p) !== lessonKey(prev)) : 0;
    if (i < 0) i = 0; // only one lesson left: they have to sit together
    out.push(left.splice(i, 1)[0]!);
  }
  return out;
}
