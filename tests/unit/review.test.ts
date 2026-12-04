import { describe, expect, it } from "vitest";
import type { TopicContent } from "../../core/check.ts";
import { checkContent } from "../../core/check.ts";
import { addDays } from "../../core/dates.ts";
import { buildToday } from "../../core/queue.ts";
import { markDay, topicState, type LearnerRecord } from "../../core/record.ts";
import { entriesForFinishedLesson } from "../../core/schedule.ts";
import { FORMS_BY_TYPE, reviewItemsOf } from "../../core/schemas.ts";
import { arrange, itemHomes, pickSession } from "../../core/session.ts";
import { approvedRecord, bible, realContent } from "./helpers.ts";

const DAY = "2026-12-03";

/** A copy of the Bible topic under another id and lesson type, so a session has two topics to mix. */
function secondTopic(set: TopicContent[]): TopicContent {
  const t = structuredClone(set.find((x) => x.topic.id === "bible")!);
  t.topic.id = "bible-b";
  t.topic.title = "A second topic";
  return t;
}

/** A record where the lesson was finished on `finishedOn`, so its ten items are due two days later. */
function finished(r: LearnerRecord, topicId: string, finishedOn: string, set = realContent()): LearnerRecord {
  const t = set.find((x) => x.topic.id === topicId)!;
  const lesson = t.lessons[0]!;
  const ts = topicState(r, topicId);
  ts.placement = "active";
  ts.lessons[lesson.id] = { rev: lesson.rev, step: "done", reached: "done", startedOn: finishedOn, finishedOn, guesses: {}, answers: {}, work: {} };
  Object.assign(ts.review, entriesForFinishedLesson(lesson.id, reviewItemsOf(lesson), finishedOn, ts.review));
  if (!r.approvals[topicId]) r.approvals[topicId] = structuredClone(r.approvals.bible!);
  return r;
}

describe("review: what a session holds", () => {
  it("R1 items come only from finished lessons, each written with the lesson and citing its sources", () => {
    const { set, lesson } = bible();
    const r = approvedRecord(DAY);
    expect(pickSession(r, itemHomes(set), addDays(DAY, 30), 10).picks).toHaveLength(0);
    finished(r, "bible", DAY, set);
    const s = pickSession(r, itemHomes(set), addDays(DAY, 2), 50);
    expect(s.picks).toHaveLength(10);
    const written = new Set(reviewItemsOf(lesson).map((i) => i.id));
    for (const p of s.picks) {
      expect(written.has(p.itemId)).toBe(true);
      expect(p.lessonId).toBe("six-proverbs");
    }
    // nothing is due before the first interval
    expect(pickSession(r, itemHomes(set), addDays(DAY, 1), 50).picks).toHaveLength(0);
  });

  it("R2 each lesson type has its own item forms, and the content check refuses a form from another type", () => {
    expect(FORMS_BY_TYPE.literature).toContain("finish-line");
    expect(FORMS_BY_TYPE.mechanism).toContain("what-if");
    for (const forms of Object.values(FORMS_BY_TYPE)) expect(forms).toContain("explain");
    const { set } = bible();
    expect(checkContent(set)).toEqual([]);
    const bad = structuredClone(set);
    bad[0]!.lessons[0]!.quiz[0]!.form = "what-if";
    expect(checkContent(bad).join("\n")).toMatch(/what-if/);
  });

  it("R3 a session mixes topics and lessons in one shuffled run, the same order all day", () => {
    const set = realContent();
    set.push(secondTopic(set));
    const r = finished(finished(approvedRecord(DAY), "bible", DAY, set), "bible-b", DAY, set);
    const s = pickSession(r, itemHomes(set), addDays(DAY, 2), 10);
    expect(s.picks).toHaveLength(10);
    const topics = s.picks.map((p) => p.topicId);
    expect(new Set(topics)).toEqual(new Set(["bible", "bible-b"]));
    // round-robin picks five from each, and no two neighbours share a lesson
    expect(topics.filter((x) => x === "bible")).toHaveLength(5);
    for (let i = 1; i < topics.length; i++) expect(topics[i]).not.toBe(topics[i - 1]);
    // seeded by the date: the same day gives the same order, and the order is not the written one
    expect(pickSession(r, itemHomes(set), addDays(DAY, 2), 10).picks.map((p) => p.itemId)).toEqual(s.picks.map((p) => p.itemId));
    const one = pickSession(finished(approvedRecord(DAY), "bible", DAY), itemHomes(realContent()), addDays(DAY, 2), 10).picks.map((p) => p.itemId);
    expect(one).not.toEqual(reviewItemsOf(bible().lesson).map((i) => i.id));
  });

  it("R4 a session holds at most ten items by default, and the rest wait, oldest first", () => {
    const set = realContent();
    set.push(secondTopic(set));
    const r = finished(finished(approvedRecord(DAY), "bible", "2026-11-20", set), "bible-b", DAY, set);
    expect(r.settings.reviewCap).toBe(10);
    const s = pickSession(r, itemHomes(set), addDays(DAY, 2), r.settings.reviewCap);
    expect(s.picks).toHaveLength(10);
    expect(s.moreWaiting).toBe(10);
    expect(s.totalDue).toBe(20);
  });

  it("T6 missed days do not pile up: overdue items are capped and the oldest are served first", () => {
    const set = realContent();
    set.push(secondTopic(set));
    // the first topic's items fell due 20 days ago; the second's are due today
    const r = finished(finished(approvedRecord(DAY), "bible", addDays(DAY, -22), set), "bible-b", addDays(DAY, -2), set);
    const s = pickSession(r, itemHomes(set), DAY, 10);
    expect(s.picks).toHaveLength(10);
    expect(s.picks.every((p) => p.topicId === "bible")).toBe(true);
    const plan = buildToday(set, r, DAY);
    expect(plan.items[0]).toMatchObject({ kind: "review", count: 10, moreWaiting: 10 });
  });

  it("R11 a retired item is never served again", () => {
    const { set } = bible();
    const r = finished(approvedRecord(DAY), "bible", DAY, set);
    r.topics.bible!.review["fl-15-1"]!.retired = true;
    const s = pickSession(r, itemHomes(set), addDays(DAY, 2), 50);
    expect(s.picks.map((p) => p.itemId)).not.toContain("fl-15-1");
    expect(s.picks).toHaveLength(9);
  });

  it("R3 arrange keeps the items it was given, only reordered", () => {
    const { set } = bible();
    const r = finished(approvedRecord(DAY), "bible", DAY, set);
    const picks = pickSession(r, itemHomes(set), addDays(DAY, 2), 50).picks;
    expect([...arrange(picks, "2027-01-01")].map((p) => p.itemId).sort()).toEqual(picks.map((p) => p.itemId).sort());
  });
});

describe("Today: the queue", () => {
  it("T1 shows an ordered queue with minutes for each item and for the day", () => {
    const { set } = bible();
    const r = finished(approvedRecord(DAY), "bible", addDays(DAY, -2), set);
    const plan = buildToday(set, r, DAY);
    expect(plan.items.length).toBeGreaterThan(0);
    for (const i of plan.items) expect(i.minutes).toBeGreaterThan(0);
    expect(plan.totalMinutes).toBe(plan.items.reduce((n, i) => n + (i.kind === "lesson" && i.doneToday ? 0 : i.minutes), 0));
  });

  it("T2 orders review first, then one lesson, then what waits on her", () => {
    const set = realContent();
    const second = secondTopic(set);
    second.topic.sources = second.topic.sources.map((s) => ({ ...s, url: `${s.url}#moved` })); // her approvals no longer match
    set.push(second);
    const r = approvedRecord(DAY);
    // finished lesson in the first topic, due today; the second topic's lesson is new
    finished(r, "bible", addDays(DAY, -2), set);
    r.topics.bible!.lessons["six-proverbs"]!.finishedOn = addDays(DAY, -2);
    r.approvals["bible-b"] = structuredClone(r.approvals.bible!);
    const plan = buildToday(set, r, DAY);
    expect(plan.items.map((i) => i.kind)).toEqual(["review", "waiting"]);
    // with the second topic's sources approved at their new addresses, its lesson takes the middle place
    for (const s of second.topic.sources) r.approvals["bible-b"]!.sources[s.id]!.url = s.url;
    const plan2 = buildToday(set, r, DAY);
    expect(plan2.items.map((i) => i.kind)).toEqual(["review", "lesson"]);
    expect(plan2.items[1]).toMatchObject({ topicId: "bible-b", lessonId: "six-proverbs" });
  });

  it("T3 she sets a daily budget, 30 minutes by default, and the plan says when it runs over", () => {
    const { set } = bible();
    const r = approvedRecord(DAY);
    expect(r.settings.budgetMinutes).toBe(30);
    const plan = buildToday(set, r, DAY);
    expect(plan.budgetMinutes).toBe(30);
    expect(plan.overBudget).toBe(plan.totalMinutes > 30);
    r.settings.budgetMinutes = 5;
    expect(buildToday(set, r, DAY).overBudget).toBe(true);
  });

  it("T7 a lesson joins the queue only when it is written and every source is approved; until then it waits on her", () => {
    const { set } = bible();
    const r = approvedRecord(DAY);
    delete r.approvals.bible!.sources.web;
    const plan = buildToday(set, r, DAY);
    expect(plan.items.some((i) => i.kind === "lesson")).toBe(false);
    expect(plan.items).toContainEqual(expect.objectContaining({ kind: "waiting", what: "approve-sources", topicId: "bible", count: 1 }));
    const open = buildToday(set, approvedRecord(DAY), DAY);
    expect(open.items).toContainEqual(expect.objectContaining({ kind: "lesson", lessonId: "six-proverbs" }));
    expect(open.items.some((i) => i.kind === "waiting")).toBe(false);
  });

  it("T9 shows the days she learned this week and when the next reviews fall, with no streak or points", () => {
    const { set } = bible();
    const r = finished(approvedRecord(DAY), "bible", DAY, set);
    markDay(r, addDays(DAY, -3), "stepsDone");
    markDay(r, DAY, "reviewed");
    const plan = buildToday(set, r, DAY);
    expect(plan.week).toHaveLength(7);
    expect(plan.week.filter((d) => d.learned).map((d) => d.date)).toEqual([addDays(DAY, -3), DAY]);
    expect(plan.upcoming[0]).toEqual({ date: addDays(DAY, 2), count: 10 });
    expect(JSON.stringify(plan)).not.toMatch(/streak|points/i);
  });
});
