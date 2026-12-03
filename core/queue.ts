import type { TopicContent } from "./check.ts";
import { addDays } from "./dates.ts";
import { lessonAvailability } from "./gate.ts";
import type { LearnerRecord } from "./record.ts";
import { itemHomes, pickSession } from "./session.ts";
import type { Step } from "./steps.ts";

export type QueueItem =
  | { kind: "review"; count: number; minutes: number; moreWaiting: number }
  | {
      kind: "lesson";
      topicId: string;
      lessonId: string;
      title: string;
      topicTitle: string;
      minutes: number;
      resumeAt?: Step;
      doneToday: boolean;
    }
  | { kind: "waiting"; what: "approve-sources"; topicId: string; topicTitle: string; count: number; minutes: number };

export type TodayPlan = {
  date: string;
  budgetMinutes: number;
  totalMinutes: number;
  overBudget: boolean;
  items: QueueItem[];
  week: { date: string; learned: boolean }[]; // T9: days learned, no streak, no points
  upcoming: { date: string; count: number }[]; // when the next reviews fall
  inboxWaiting: number;
  nothingDue: boolean;
};

/** Minutes for approving a topic's sources: opening and reading each page takes a while. */
const MINUTES_PER_SOURCE = 2;

/**
 * Today (spec: "Today"). Read-only: it changes nothing, and the server calls it on every load.
 * T2: review first, then one lesson, then what is waiting on her.
 */
export function buildToday(set: TopicContent[], record: LearnerRecord, today: string): TodayPlan {
  const s = record.settings;
  const items: QueueItem[] = [];

  // 1. review (T6: capped, oldest first; missed days do not pile up beyond the cap)
  const session = pickSession(record, itemHomes(set), today, s.reviewCap);
  if (session.picks.length)
    items.push({ kind: "review", count: session.picks.length, minutes: Math.max(1, Math.round(session.picks.length * s.minutesPerItem)), moreWaiting: session.moreWaiting });

  // 2. one lesson: one in progress comes first; otherwise the next ready lesson (T7: approved and written)
  const candidates: { t: TopicContent; lessonId: string; title: string; minutes: number; resumeAt?: Step; finishedOn?: string }[] = [];
  const topics = [...set].sort((a, b) => placementRank(record, a.topic.id) - placementRank(record, b.topic.id));
  for (const t of topics) {
    const placement = record.topics[t.topic.id]?.placement ?? "up-next";
    if (placement === "declined" || placement === "paused" || placement === "done") continue;
    for (const e of t.topic.path) {
      const lesson = t.lessons.find((l) => l.id === e.lessonId);
      if (!lesson || !lessonAvailability(t.topic, lesson, record).ok) continue;
      const p = record.topics[t.topic.id]?.lessons[lesson.id];
      candidates.push({ t, lessonId: lesson.id, title: e.title, minutes: e.minutes, ...(p && !p.finishedOn ? { resumeAt: p.step } : {}), ...(p?.finishedOn ? { finishedOn: p.finishedOn } : {}) });
    }
  }
  const skipped = new Set(record.days[today]?.skipped ?? []);
  const finishedToday = candidates.find((c) => c.finishedOn === today);
  const pick = candidates.find((c) => c.resumeAt && !skipped.has(c.lessonId)) ?? candidates.find((c) => !c.finishedOn && !skipped.has(c.lessonId));
  const lesson = finishedToday ?? pick;
  if (lesson)
    items.push({
      kind: "lesson",
      topicId: lesson.t.topic.id,
      lessonId: lesson.lessonId,
      title: lesson.title,
      topicTitle: lesson.t.topic.title,
      minutes: lesson.minutes,
      ...(lesson.resumeAt ? { resumeAt: lesson.resumeAt } : {}),
      doneToday: lesson === finishedToday,
    });

  // 3. waiting on her: a topic with a written lesson held back by sources she has not approved (T7)
  for (const t of set) {
    const held = t.lessons.some((l) => {
      const a = lessonAvailability(t.topic, l, record);
      return !a.ok && a.reason === "sources";
    });
    if (!held) continue;
    const count = t.topic.sources.filter((src) => {
      const a = record.approvals[t.topic.id]?.sources[src.id];
      return !a || a.status !== "approved" || a.url !== src.url;
    }).length;
    items.push({ kind: "waiting", what: "approve-sources", topicId: t.topic.id, topicTitle: t.topic.title, count, minutes: count * MINUTES_PER_SOURCE });
  }

  const totalMinutes = items.reduce((n, i) => n + (i.kind === "lesson" && i.doneToday ? 0 : i.minutes), 0);

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((date) => {
    const d = record.days[date];
    return { date, learned: !!d && d.reviewed + d.stepsDone > 0 };
  });

  const counts = new Map<string, number>();
  for (const ts of Object.values(record.topics)) {
    if (ts.placement === "declined") continue;
    for (const e of Object.values(ts.review)) if (!e.retired && e.due > today) counts.set(e.due, (counts.get(e.due) ?? 0) + 1);
  }
  const upcoming = [...counts].sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, 4).map(([date, count]) => ({ date, count }));

  return {
    date: today,
    budgetMinutes: s.budgetMinutes,
    totalMinutes,
    overBudget: totalMinutes > s.budgetMinutes,
    items,
    week,
    upcoming,
    inboxWaiting: record.inbox.filter((i) => i.status === "waiting").length,
    nothingDue: !items.some((i) => i.kind === "review" || (i.kind === "lesson" && !i.doneToday)),
  };
}

function placementRank(r: LearnerRecord, topicId: string): number {
  const ts = r.topics[topicId];
  const p = ts?.placement ?? "up-next";
  return (p === "active" ? 0 : 1000) + (ts?.order ?? 999);
}
