import { describe, expect, it } from "vitest";
import type { TopicContent } from "../../core/check.ts";
import { checkContent } from "../../core/check.ts";
import { addDays } from "../../core/dates.ts";
import { afterFinish, buildToday, pickLesson, turnTopics } from "../../core/queue.ts";
import { emptyRecord, topicState, type LearnerRecord } from "../../core/record.ts";
import { entriesForFinishedLesson } from "../../core/schedule.ts";
import { ANCHOR_BLOCKS, Lesson, allBlocks, reviewItemsOf } from "../../core/schemas.ts";
import type { TodayPlan } from "../../core/queue.ts";
import type { LessonPayload } from "../../core/view.ts";
import { lessonView, pickKeys } from "../../core/view.ts";
import { warmupItems } from "../../core/warmup.ts";
import { createApp } from "../../server/app.ts";
import { openStore } from "../../server/store.ts";
import { builtContent, tempDir } from "./helpers.ts";

const DAY = "2026-12-03";
const PORT = 4321;

/** A record with every source of every topic approved at its current address. */
function approvedAll(set: TopicContent[], day = DAY): LearnerRecord {
  const r = emptyRecord(day, "America/Los_Angeles");
  for (const t of set)
    r.approvals[t.topic.id] = {
      sources: Object.fromEntries(t.topic.sources.map((s) => [s.id, { status: "approved", on: day, url: s.url, history: [{ status: "approved", on: day }] }])),
      requests: [],
    };
  return r;
}

/** Mark a lesson finished on `on`, as the finish action would, and pass the turn. */
function finish(set: TopicContent[], r: LearnerRecord, topicId: string, lessonId: string, on: string) {
  const t = set.find((x) => x.topic.id === topicId)!;
  const l = t.lessons.find((x) => x.id === lessonId)!;
  const ts = topicState(r, topicId);
  ts.lessons[l.id] = { rev: l.rev, step: "done", reached: "done", startedOn: on, finishedOn: on, guesses: {}, answers: {}, work: {} };
  Object.assign(ts.review, entriesForFinishedLesson(l.id, reviewItemsOf(l), on, ts.review));
  afterFinish(set, r, topicId);
}

const lessonOf = (set: TopicContent[], id: string) => set.flatMap((t) => t.lessons).find((l) => l.id === id)!;

describe("three lesson types", () => {
  it("L3 the first build ships Mechanism, Story and Literature lessons, and every one passes the content check", () => {
    const set = builtContent();
    expect(checkContent(set)).toEqual([]);
    const types = new Set(set.flatMap((t) => t.lessons.map((l) => l.type)));
    for (const ty of ["mechanism", "story", "literature"]) expect(types).toContain(ty);
  });

  it("S3 each type pins its own anchor: the path strip for Story, the system picture for Mechanism", () => {
    const set = builtContent();
    for (const l of set.flatMap((t) => t.lessons)) {
      const anchor = allBlocks(l).find((b) => b.id === l.anchor)!;
      expect(ANCHOR_BLOCKS[l.type]).toContain(anchor.block);
    }
    expect(allBlocks(lessonOf(set, "creation-eden")).find((b) => b.id === "path")!.block).toBe("PathStrip");
    expect(allBlocks(lessonOf(set, "sewers-slope-pumps")).find((b) => b.id === "system")!.block).toBe("SystemPicture");
  });

  it("S4 no right answer for a Sorter, a What if or a Debate reaches the page before she picks", () => {
    const set = builtContent();
    for (const id of ["creation-eden", "sewers-slope-pumps"]) {
      const l = lessonOf(set, id);
      const page = JSON.stringify(lessonView(l));
      expect(pickKeys(l).size).toBeGreaterThan(0);
      for (const b of [...l.learn, ...l.explore])
        if (b.block === "WhatIf" || b.block === "Sorter") {
          const viewed = [...lessonView(l).learn, ...lessonView(l).explore].find((x) => x.id === b.id)!;
          expect(JSON.stringify(viewed)).not.toMatch(/"answer"/);
        }
      expect(page).not.toMatch(/"answer":\s*\[/); // order answers stay on the server too
    }
  });

  it("S6 a Debate names at least two views, and the check refuses one that names only one", () => {
    const set = builtContent();
    const bad = structuredClone(set);
    const l = bad.find((t) => t.topic.id === "bible")!.lessons.find((x) => x.id === "creation-eden")!;
    const d = l.explore.find((b) => b.id === "days")!;
    if (d.block !== "Debate") throw new Error("days is a Debate");
    d.props.notes = d.props.notes.filter((c) => c.kind !== "debated" || c.side === "Bob McCabe");
    expect(checkContent(bad).join("\n")).toMatch(/two named views/);
  });

  it("L5 a lesson may borrow one block from another type, and no more", () => {
    const set = builtContent();
    const sewers = lessonOf(set, "sewers-slope-pumps");
    expect(sewers.borrowed).toHaveLength(1);
    expect(sewers.borrowed![0]!.block).toBe("Timeline"); // a Story block in a Mechanism lesson
    const two = structuredClone(sewers);
    two.borrowed = [...two.borrowed!, ...two.borrowed!];
    expect(Lesson.safeParse(two).success).toBe(false);
  });

  it("A1 every new source is read in full or says why not, and every Facts figure is in its claim's words", () => {
    const set = builtContent();
    const bad = structuredClone(set);
    const l = bad.find((t) => t.topic.id === "wastewater")!.lessons[0]!;
    const f = l.explore.find((b) => b.block === "Facts")!;
    if (f.block !== "Facts") throw new Error("Facts block");
    f.props.facts[0]!.big = "About 2,000";
    expect(checkContent(bad).join("\n")).toMatch(/About 2,000/);
  });
});

describe("warm-ups", () => {
  it("S9 the first lesson on a path has no warm-up; the next lesson opens with two one-tap questions from the one before", () => {
    const set = builtContent();
    const t = set.find((x) => x.topic.id === "bible")!;
    const r = approvedAll(set);
    const eden = lessonOf(set, "creation-eden");
    const proverbs = lessonOf(set, "six-proverbs");
    expect(warmupItems(t, eden, r)).toBeNull();
    expect(warmupItems(t, proverbs, r)).toBeNull(); // nothing before it is finished yet
    finish(set, r, "bible", "creation-eden", DAY);
    const wu = warmupItems(t, proverbs, r)!;
    expect(wu.from.id).toBe("creation-eden");
    expect(wu.items).toHaveLength(2);
    for (const it of wu.items) expect(["choice", "finish-line", "what-if"]).toContain(it.form);
  });

  it("S9 over the server, a warm-up arrives without its answer, and her first tap is kept and revealed", async () => {
    const set = builtContent();
    const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date(`${DAY}T20:00:00Z`) });
    store.update((r) => {
      Object.assign(r.approvals, approvedAll(set).approvals);
      finish(set, r, "bible", "creation-eden", addDays(DAY, -1));
    }, 0);
    const app = createApp({ store, content: () => set, port: PORT });
    const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
    const page = (await (await app.request("/api/lessons/bible/six-proverbs", { headers: h })).json()) as LessonPayload;
    expect(page.warmup!.fromTitle).toBe("Creation and Eden");
    expect(JSON.stringify(page.warmup)).not.toMatch(/"answer"/);
    const item = page.warmup!.items[0]!;
    const send = (choice: number) =>
      app.request("/api/lessons/bible/six-proverbs/progress", {
        method: "POST",
        headers: { ...h, origin: `http://127.0.0.1:${PORT}`, "content-type": "application/json" },
        body: JSON.stringify({ seq: store.read().seq, action: { kind: "warmup", itemId: item.id, choice } }),
      });
    const first = (await (await send(3)).json()) as LessonPayload & { result: { answer: number; correct: boolean } };
    expect(first.result).toMatchObject({ correct: false });
    expect(first.revealed.warmups[item.id]!.reason.length).toBeGreaterThan(0);
    await send(first.result.answer); // a second tap does not change what was kept
    expect(store.read().topics.bible!.lessons["six-proverbs"]!.work[`warm-${item.id}`]).toBe(3);
  });
});

describe("two topics take turns", () => {
  it("T4 up to two topics are active, and the new lesson alternates between them", () => {
    const set = builtContent();
    const r = approvedAll(set);
    expect(r.settings.activeLimit).toBe(2);
    expect(turnTopics(set, r).map((t) => t.topic.id)).toHaveLength(2);
    const first = pickLesson(set, r, DAY).lesson!;
    finish(set, r, first.t.topic.id, first.lessonId, addDays(DAY, -1));
    const second = pickLesson(set, r, DAY).lesson!;
    expect(second.t.topic.id).not.toBe(first.t.topic.id);
    finish(set, r, second.t.topic.id, second.lessonId, DAY);
    expect(r.nextTopic).toBe(first.t.topic.id);
  });

  it("T4 a paused topic offers nothing, and its place goes to the other", () => {
    const set = builtContent();
    const r = approvedAll(set);
    topicState(r, "bible").placement = "paused";
    const plan = buildToday(set, r, DAY);
    const lesson = plan.items.find((i) => i.kind === "lesson");
    expect(lesson).toMatchObject({ topicId: "wastewater", lessonId: "sewers-slope-pumps" });
    expect(lesson && "alternative" in lesson ? lesson.alternative : undefined).toBeUndefined();
  });

  it("T4 over the server, activating a third topic is refused until one is paused", async () => {
    const set = builtContent();
    const third = structuredClone(set[0]!);
    third.topic.id = "third";
    set.push(third);
    const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date(`${DAY}T20:00:00Z`) });
    const app = createApp({ store, content: () => set, port: PORT });
    const place = (id: string, placement: string) =>
      app.request(`/api/topics/${id}/placement`, {
        method: "POST",
        headers: { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1", origin: `http://127.0.0.1:${PORT}`, "content-type": "application/json" },
        body: JSON.stringify({ seq: store.read().seq, placement }),
      });
    expect((await place("bible", "active")).status).toBe(200);
    expect((await place("wastewater", "active")).status).toBe(200);
    expect((await place("third", "active")).status).toBe(409);
    expect((await place("bible", "paused")).status).toBe(200);
    expect((await place("third", "active")).status).toBe(200);
  });
});

describe("changing today's lesson", () => {
  function server() {
    const set = builtContent();
    const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date(`${DAY}T20:00:00Z`) });
    store.update((r) => void Object.assign(r.approvals, approvedAll(set).approvals), 0);
    const app = createApp({ store, content: () => set, port: PORT });
    const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
    const today = async () => ((await (await app.request("/api/today", { headers: h })).json()) as { plan: TodayPlan }).plan;
    const change = (action: string) =>
      app.request("/api/today/lesson", {
        method: "POST",
        headers: { ...h, origin: `http://127.0.0.1:${PORT}`, "content-type": "application/json" },
        body: JSON.stringify({ seq: store.read().seq, action }),
      });
    return { set, store, today, change };
  }
  const lessonIn = (p: TodayPlan) => p.items.find((i) => i.kind === "lesson" && !i.optional) as Extract<TodayPlan["items"][number], { kind: "lesson" }> | undefined;

  it("T5 she can swap today's lesson for the other active topic's, and undo it", async () => {
    const s = server();
    const before = lessonIn(await s.today())!;
    expect(before.alternative).toBeDefined();
    expect((await s.change("swap")).status).toBe(200);
    const after = await s.today();
    expect(lessonIn(after)!.lessonId).toBe(before.alternative!.lessonId);
    expect(after.lessonChanged).toBe(true);
    expect((await s.change("undo")).status).toBe(200);
    expect(lessonIn(await s.today())!.lessonId).toBe(before.lessonId);
  });

  it("T5 she can skip it for today; tomorrow it is offered again", async () => {
    const s = server();
    const before = lessonIn(await s.today())!;
    expect((await s.change("skip")).status).toBe(200);
    expect(lessonIn(await s.today())?.lessonId).not.toBe(before.lessonId);
    const r = s.store.read();
    expect(pickLesson(s.set, r, addDays(DAY, 1)).lesson!.lessonId).toBe(before.lessonId);
  });

  it("T5 once today's lesson is finished, a second one is offered, not counted in the day's minutes", () => {
    const set = builtContent();
    const r = approvedAll(set);
    const first = pickLesson(set, r, DAY).lesson!;
    finish(set, r, first.t.topic.id, first.lessonId, DAY);
    const plan = buildToday(set, r, DAY);
    const second = plan.items.find((i) => i.kind === "lesson" && i.optional);
    expect(second).toBeDefined();
    expect(second && second.kind === "lesson" ? second.topicId : "").not.toBe(first.t.topic.id);
    expect(plan.totalMinutes).toBe(plan.items.reduce((n, i) => n + (i.kind === "lesson" && (i.doneToday || i.optional) ? 0 : i.minutes), 0));
  });
});
