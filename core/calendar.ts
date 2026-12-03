import { addDays } from "./dates.ts";
import type { LearnerRecord } from "./record.ts";
import type { ItemHome } from "./session.ts";

/** R10: an item missed this many times in a row is flagged, with an offer to reopen its spot. */
export const FLAG_AFTER = 3;

export type CalendarLesson = { topicId: string; topicTitle: string; lessonId: string; lessonTitle: string; count: number };
export type CalendarDay = { day: string; count: number; lessons: CalendarLesson[] };
export type FlaggedItem = {
  topicId: string;
  topicTitle: string;
  lessonId: string;
  lessonTitle: string;
  itemId: string;
  prompt: string;
  missStreak: number;
  spot: { block: string; item?: string };
};
export type ReviewCalendar = { today: string; days: CalendarDay[]; overdue: number; flagged: FlaggedItem[] };

/**
 * R9: what returns on which day for the next `span` days, today included. Anything already overdue
 * is counted on today, because that is when it can next come back. Retired items, items of a topic
 * she turned down and items no longer in their lesson are left out, as in a review session.
 */
export function reviewCalendar(record: LearnerRecord, homes: Map<string, ItemHome>, titles: Map<string, string>, today: string, span = 60): ReviewCalendar {
  const last = addDays(today, span - 1);
  const byDay = new Map<string, Map<string, CalendarLesson>>();
  let overdue = 0;
  const flagged: FlaggedItem[] = [];
  for (const [topicId, ts] of Object.entries(record.topics)) {
    if (ts.placement === "declined") continue;
    for (const [itemId, e] of Object.entries(ts.review)) {
      if (e.retired) continue;
      const home = homes.get(`${topicId}/${itemId}`);
      if (!home) continue;
      const topicTitle = titles.get(topicId) ?? topicId;
      if (e.missStreak >= FLAG_AFTER)
        flagged.push({
          topicId,
          topicTitle,
          lessonId: home.lesson.id,
          lessonTitle: home.lesson.title,
          itemId,
          prompt: home.item.prompt,
          missStreak: e.missStreak,
          spot: home.item.spot,
        });
      if (e.due < today) overdue++;
      const day = e.due < today ? today : e.due;
      if (day > last) continue;
      const lessons = byDay.get(day) ?? new Map<string, CalendarLesson>();
      const key = `${topicId}/${home.lesson.id}`;
      const l = lessons.get(key) ?? { topicId, topicTitle, lessonId: home.lesson.id, lessonTitle: home.lesson.title, count: 0 };
      l.count++;
      lessons.set(key, l);
      byDay.set(day, lessons);
    }
  }
  const days: CalendarDay[] = [];
  for (let i = 0; i < span; i++) {
    const day = addDays(today, i);
    const lessons = [...(byDay.get(day)?.values() ?? [])].sort((a, b) => b.count - a.count || a.lessonTitle.localeCompare(b.lessonTitle));
    days.push({ day, count: lessons.reduce((n, l) => n + l.count, 0), lessons });
  }
  flagged.sort((a, b) => b.missStreak - a.missStreak || a.lessonTitle.localeCompare(b.lessonTitle));
  return { today, days, overdue, flagged };
}
