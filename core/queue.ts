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
      optional?: boolean; // T5: a second lesson, offered once the first is finished
      alternative?: { topicId: string; lessonId: string; title: string; topicTitle: string }; // T5: swap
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
  lessonChanged: boolean; // T5: she skipped or swapped today's lesson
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

  // 2. one lesson (T4, T5): see pickLesson
  const choice = pickLesson(set, record, today);
  if (choice.finishedToday) items.push(lessonItem(choice.finishedToday, { doneToday: true }));
  if (choice.lesson)
    items.push(
      lessonItem(choice.lesson, {
        doneToday: false,
        optional: !!choice.finishedToday,
        ...(choice.alternative && !choice.finishedToday ? { alternative: { topicId: choice.alternative.t.topic.id, lessonId: choice.alternative.lessonId, title: choice.alternative.title, topicTitle: choice.alternative.t.topic.title } } : {}),
      }),
    );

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

  const totalMinutes = items.reduce((n, i) => n + (i.kind === "lesson" && (i.doneToday || i.optional) ? 0 : i.minutes), 0);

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
    lessonChanged: !!(record.days[today]?.skipped?.length || record.days[today]?.swappedTo),
    nothingDue: !items.some((i) => i.kind === "review" || (i.kind === "lesson" && !i.doneToday && !i.optional)),
  };
}


/* -------------------------------------------------------- whose turn it is */

type Candidate = { t: TopicContent; lessonId: string; title: string; minutes: number; resumeAt?: Step; finishedOn?: string };

function lessonItem(c: Candidate, extra: { doneToday: boolean; optional?: boolean; alternative?: { topicId: string; lessonId: string; title: string; topicTitle: string } }): QueueItem {
  return {
    kind: "lesson",
    topicId: c.t.topic.id,
    lessonId: c.lessonId,
    title: c.title,
    topicTitle: c.t.topic.title,
    minutes: c.minutes,
    ...(c.resumeAt ? { resumeAt: c.resumeAt } : {}),
    ...extra,
  };
}

/**
 * The topics lessons come from: the active ones, then Up next in order, up to the active limit (T4).
 * A paused, finished or declined topic offers nothing.
 */
export function turnTopics(set: TopicContent[], record: LearnerRecord): TopicContent[] {
  const placed = (t: TopicContent) => record.topics[t.topic.id]?.placement ?? "up-next";
  const order = (t: TopicContent) => record.topics[t.topic.id]?.order ?? 999;
  const active = set.filter((t) => placed(t) === "active").sort((a, b) => order(a) - order(b));
  const next = set.filter((t) => placed(t) === "up-next").sort((a, b) => order(a) - order(b));
  return [...active, ...next].slice(0, Math.max(record.settings.activeLimit, active.length));
}

function candidatesOf(t: TopicContent, record: LearnerRecord): Candidate[] {
  const out: Candidate[] = [];
  for (const e of t.topic.path) {
    const lesson = t.lessons.find((l) => l.id === e.lessonId);
    if (!lesson || e.stage !== "ready" || !lessonAvailability(t.topic, lesson, record).ok) continue;
    const p = record.topics[t.topic.id]?.lessons[lesson.id];
    out.push({ t, lessonId: lesson.id, title: e.title, minutes: e.minutes, ...(p && !p.finishedOn ? { resumeAt: p.step } : {}), ...(p?.finishedOn ? { finishedOn: p.finishedOn } : {}) });
  }
  return out;
}

/**
 * Today's lesson (spec: "Whose turn it is"). A lesson in progress comes first. Otherwise the next
 * ready lesson of the topic whose turn it is, or of the other topic when that one has none. The
 * other topic's next lesson is the swap. A skip removes the lesson for today; a swap replaces it.
 * Once a lesson is finished today, the next one is offered as an optional second.
 */
export function pickLesson(set: TopicContent[], record: LearnerRecord, today: string): { lesson?: Candidate; alternative?: Candidate; finishedToday?: Candidate } {
  const topics = turnTopics(set, record);
  const all = topics.flatMap((t) => candidatesOf(t, record));
  const mark = record.days[today];
  const skipped = new Set(mark?.skipped ?? []);
  const finishedToday = all.find((c) => c.finishedOn === today);
  const nextOf = (t: TopicContent | undefined) => (t ? all.find((c) => c.t === t && !c.finishedOn) : undefined);

  const turn = topics.find((t) => t.topic.id === record.nextTopic) ?? topics[0];
  const other = topics.find((t) => t !== turn);
  const inProgress = all.find((c) => c.resumeAt && c.t === turn) ?? all.find((c) => c.resumeAt);
  let lesson = inProgress ?? nextOf(turn) ?? nextOf(other);
  const alternative = lesson ? (lesson.t === turn ? nextOf(other) : nextOf(turn)) : undefined;
  if (mark?.swappedTo) lesson = all.find((c) => c.lessonId === mark.swappedTo && !c.finishedOn) ?? lesson;
  if (lesson && skipped.has(lesson.lessonId)) lesson = undefined;
  if (finishedToday) {
    // a second lesson: the next one, now that the turn has passed (T5)
    const second = all.find((c) => !c.finishedOn && c !== finishedToday && !skipped.has(c.lessonId) && c.t.topic.id === (record.nextTopic ?? c.t.topic.id)) ?? all.find((c) => !c.finishedOn && !skipped.has(c.lessonId));
    return { finishedToday, ...(second ? { lesson: second } : {}) };
  }
  return { ...(lesson ? { lesson } : {}), ...(alternative && lesson && alternative !== lesson ? { alternative } : {}) };
}

/**
 * After a lesson is finished, in the same write (spec: "Topic placement"). The turn passes to the
 * other topic. A topic whose every on-path lesson is finished is done, and the first Up next topic
 * takes its place.
 */
export function afterFinish(set: TopicContent[], record: LearnerRecord, topicId: string): void {
  const t = set.find((x) => x.topic.id === topicId);
  const ts = record.topics[topicId];
  if (!t || !ts) return;
  ts.placement = "active";
  const onPath = t.topic.path.filter((e) => e.onPath);
  if (onPath.length && onPath.every((e) => ts.lessons[e.lessonId]?.finishedOn)) ts.placement = "done";
  const topics = turnTopics(set, record);
  const other = topics.find((x) => x.topic.id !== topicId);
  record.nextTopic = other?.topic.id ?? (ts.placement === "done" ? undefined : topicId);
  if (record.nextTopic === undefined) delete record.nextTopic;
}
