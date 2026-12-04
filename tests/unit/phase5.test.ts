import { describe, expect, it } from "vitest";
import { reviewCalendar } from "../../core/calendar.ts";
import type { TopicContent } from "../../core/check.ts";
import { checkContent } from "../../core/check.ts";
import { addDays } from "../../core/dates.ts";
import { emptyRecord, topicState, type LearnerRecord } from "../../core/record.ts";
import { entriesForFinishedLesson } from "../../core/schedule.ts";
import { reviewItemsOf } from "../../core/schemas.ts";
import { itemHomes } from "../../core/session.ts";
import { allSuggestions, hidden, nextAfter, pickSuggestions } from "../../core/suggest.ts";
import type { LessonPayload, ReviewAnswerPayload, SuggestionsPayload, TopicPayload } from "../../core/view.ts";
import { createApp } from "../../server/app.ts";
import { openStore } from "../../server/store.ts";
import { builtContent, tempDir } from "./helpers.ts";

const DAY = "2026-12-03";
const PORT = 4321;
const QUESTION = "Who decides where a new pump station goes?";

function approve(r: LearnerRecord, t: TopicContent) {
  r.approvals[t.topic.id] = {
    sources: Object.fromEntries(
      t.topic.sources.map((s) => [s.id, { status: "approved" as const, on: DAY, url: s.url, history: [{ status: "approved" as const, on: DAY }] }]),
    ),
    requests: [],
  };
}

function verdict(r: LearnerRecord, topicId: string, lessonId: string, v: "worked" | "mixed" | "did-not-work", on = DAY) {
  topicState(r, topicId).lessons[lessonId] = { step: "done", reached: "done", startedOn: on, finishedOn: on, answers: {}, work: {}, verdict: v } as never;
}

function server(set = builtContent(), seed?: (r: LearnerRecord) => void) {
  const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date(`${DAY}T20:00:00Z`) });
  if (seed) store.update((r) => void seed(r), 0);
  const app = createApp({ store, content: () => set, port: PORT });
  const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
  const get = async <T>(path: string) => (await (await app.request(path, { headers: h })).json()) as T;
  const post = (path: string, body: Record<string, unknown>) =>
    app.request(path, {
      method: "POST",
      headers: { ...h, origin: `http://127.0.0.1:${PORT}`, "content-type": "application/json" },
      body: JSON.stringify({ seq: store.read().seq, ...body }),
    });
  return { set, store, get, post };
}

const fresh = () => emptyRecord(DAY, "America/Los_Angeles");

describe("suggestions", () => {
  it("G1 every suggestion gives its reason in one line, and its type and rough size once a plan or idea names them", () => {
    const set = builtContent();
    const r = fresh();
    topicState(r, "wastewater").asked.push({ on: DAY, lessonId: "sewers-slope-pumps", question: QUESTION, covered: false });
    topicState(r, "wastewater").placement = "active";
    verdict(r, "bible", "six-proverbs", "worked");
    const all = allSuggestions(set, r);
    expect(new Set(all.map((s) => s.kind))).toEqual(new Set(["next-on-path", "asked", "same-shape", "source-mention"]));
    for (const s of all) {
      expect(s.reason).not.toMatch(/\n/);
      expect(s.reason.length).toBeLessThan(200);
      if (s.kind !== "asked") expect([s.type, s.sizeLessons].every((x) => x !== undefined)).toBe(true);
    }
    // the reason is a template: it names the lesson or source it came from, never a fact about the subject
    expect(all.find((s) => s.kind === "source-mention")!.reason).toBe("Encyclopaedia Britannica’s “Enuma elish” mentions it, and no lesson covers it yet.");
    expect(all.find((s) => s.kind === "asked")!.reason).toBe("You asked this in “Sewers, Slope and Pumps”, and its sources did not cover it.");
  });

  it("G2 at most three, one of each kind first; her own list is shown in full and does not count", async () => {
    const r = fresh();
    const ts = topicState(r, "wastewater");
    for (const q of [QUESTION, "Why do some sewers smell?"]) ts.asked.push({ on: DAY, lessonId: "sewers-slope-pumps", question: q, covered: false });
    const picks = pickSuggestions(builtContent(), r, DAY);
    expect(picks.map((s) => s.kind)).toEqual(["asked", "deep-dive", "source-mention"]);
    // the gap is filled from the same order
    expect(pickSuggestions(builtContent(), r, DAY, 4).map((s) => s.kind)).toEqual(["asked", "deep-dive", "source-mention", "asked"]);

    const s = server(builtContent(), (rec) => {
      Object.assign(rec.topics, r.topics);
      for (const [i, w] of ["Bread baking", "The Raven, read closely", "How tides work", "Latin, a little"].entries())
        rec.inbox.push({ id: `in-${i}`, on: DAY, words: w, from: "today", status: "waiting" });
    });
    const page = await s.get<SuggestionsPayload>("/api/suggestions");
    expect(page.suggestions).toHaveLength(3);
    expect(page.own.map((e) => e.words)).toEqual(["Bread baking", "The Raven, read closely", "How tides work", "Latin, a little"]);
  });

  it("G3 add to Up next, not now for two weeks, or not interested for good", async () => {
    const s = server();
    const page = await s.get<SuggestionsPayload>("/api/suggestions");
    const [deep, mention] = [page.suggestions.find((x) => x.kind === "deep-dive")!, page.suggestions.find((x) => x.kind === "source-mention")!];
    expect((await s.post(`/api/suggestions/${encodeURIComponent(mention.id)}`, { action: "not-now" })).status).toBe(200);
    expect((await s.post(`/api/suggestions/${encodeURIComponent(deep.id)}`, { action: "not-interested" })).status).toBe(200);
    const r = s.store.read();
    expect(r.suggestions[mention.id]).toEqual({ status: "not-now", on: DAY });
    expect(r.suggestions[deep.id]).toEqual({ status: "declined", on: DAY });
    expect((await s.get<SuggestionsPayload>("/api/suggestions")).suggestions).toEqual([]);
    // not now comes back after 14 days; not interested never does
    expect(hidden(r, mention.id, addDays(DAY, 13))).toBe(true);
    expect(hidden(r, mention.id, addDays(DAY, 14))).toBe(false);
    expect(hidden(r, deep.id, addDays(DAY, 400))).toBe(true);
    expect((await s.post("/api/suggestions/not-a-suggestion", { action: "add" })).status).toBe(404);
  });

  it("G4 adding one starts nothing: it goes on her list in its own words and waits for a plan", async () => {
    const s = server();
    const before = structuredClone(s.store.read().topics);
    const page = await s.get<SuggestionsPayload>("/api/suggestions");
    const deep = page.suggestions.find((x) => x.kind === "deep-dive")!;
    const after = await (await s.post(`/api/suggestions/${encodeURIComponent(deep.id)}`, { action: "add" })).json();
    const r = s.store.read();
    expect(r.topics).toEqual(before);
    expect(r.inbox).toEqual([expect.objectContaining({ words: deep.title, from: "suggestion", lessonId: deep.lessonId, status: "waiting" })]);
    expect(r.suggestions[deep.id]!.status).toBe("added");
    expect((after as SuggestionsPayload).own.map((e) => e.words)).toEqual([deep.title]);
    expect((after as SuggestionsPayload).suggestions.some((x) => x.id === deep.id)).toBe(false);
    expect((await s.post(`/api/suggestions/${encodeURIComponent(deep.id)}`, { action: "add" })).status).toBe(409);
  });

  it("G5 a suggestion claims sources only once they are found, and says which stage it is at", () => {
    const set = builtContent();
    const r = fresh();
    const stage = (kind: string) => allSuggestions(set, r).find((s) => s.kind === kind)!.stage;
    expect(stage("source-mention")).toBe("idea"); // one source mentions it; nobody has looked for more
    expect(stage("deep-dive")).toBe("sources-found"); // written from sources she has not approved yet
    approve(r, set.find((t) => t.topic.id === "bible")!);
    expect(stage("deep-dive")).toBe("ready");
    topicState(r, "wastewater").placement = "active";
    topicState(r, "wastewater").lessons["sewers-slope-pumps"] = {
      step: "done",
      reached: "done",
      startedOn: DAY,
      finishedOn: DAY,
      answers: {},
      work: {},
    } as never;
    expect(stage("next-on-path")).toBe("idea"); // primary treatment is only outlined
    // an idea file may say "idea" or "sources found", never "approved" or "ready"
    const bad = structuredClone(set);
    (bad.find((t) => t.topic.id === "bible")!.ideas![1] as { because: { at: string } }).because.at = "no-such-passage";
    expect(checkContent(bad).join("\n")).toMatch(/idea akitu must point at a passage in brit-ee's notes/);
  });

  it("G6 the end of a lesson offers one, the next on its path; the end of a topic offers up to three", async () => {
    const set = builtContent();
    const s = server(set, (r) => approve(r, set.find((t) => t.topic.id === "wastewater")!));
    const act = (action: unknown) => s.post("/api/lessons/wastewater/sewers-slope-pumps/progress", { action });
    await act({ kind: "guess", predictId: "p-mover", choice: 1 });
    for (const step of ["learn", "explore", "rebuild", "quiz", "explain", "record"]) await act({ kind: "step", step });
    expect((await s.get<LessonPayload>("/api/lessons/wastewater/sewers-slope-pumps")).next).toBeUndefined();
    await act({ kind: "finish" });
    const lesson = await s.get<LessonPayload>("/api/lessons/wastewater/sewers-slope-pumps");
    expect(lesson.next).toMatchObject({ kind: "next-on-path", lessonId: "primary-treatment", reason: "Next on the San Francisco wastewater path." });
    // with nothing left on the path, it falls back to the best of the three
    const r = s.store.read();
    for (const e of set.find((t) => t.topic.id === "wastewater")!.topic.path)
      topicState(r, "wastewater").lessons[e.lessonId] ??= r.topics.wastewater!.lessons["sewers-slope-pumps"]!;
    expect(nextAfter(set, r, "wastewater", "storms-and-rebuild", DAY)!.kind).not.toBe("next-on-path");

    expect((await s.get<TopicPayload>("/api/topics/wastewater")).suggestions).toBeUndefined();
    s.store.update((rec) => void (topicState(rec, "wastewater").placement = "done"), s.store.read().seq);
    const topic = await s.get<TopicPayload>("/api/topics/wastewater");
    expect(topic.suggestions!.length).toBeGreaterThan(0);
    expect(topic.suggestions!.length).toBeLessThanOrEqual(3);
  });

  it("G7 the same shape on a new subject comes only after she said that shape worked, and says so", () => {
    const set = builtContent();
    const r = fresh();
    const raven = () => allSuggestions(set, r).find((s) => s.kind === "same-shape");
    expect(raven()).toBeUndefined();
    verdict(r, "bible", "six-proverbs", "mixed");
    expect(raven()).toBeUndefined();
    verdict(r, "bible", "six-proverbs", "worked");
    expect(raven()).toMatchObject({
      title: "The Raven, read closely",
      reason: "You said the Literature lesson “Six Proverbs, Read Slowly” worked; this would be another Literature lesson.",
    });
    // a kind she rated well leads, and its reason says so
    verdict(r, "bible", "creation-eden", "worked");
    const akitu = pickSuggestions(set, r, DAY).find((s) => s.kind === "source-mention")!;
    expect(akitu.reason).toMatch(/You said Story lessons work for you\.$/);
  });
});

describe("the review calendar", () => {
  function scheduled(set = builtContent()) {
    const r = fresh();
    const t = set.find((x) => x.topic.id === "wastewater")!;
    const lesson = t.lessons.find((l) => l.id === "sewers-slope-pumps")!;
    const entries = entriesForFinishedLesson(lesson.id, reviewItemsOf(lesson), "2026-11-20", {});
    topicState(r, "wastewater").review = entries;
    return { r, set, ids: Object.keys(entries), titles: new Map(set.map((x) => [x.topic.id, x.topic.title])) };
  }

  it("R9 shows what returns on which day for the next 60 days, with anything overdue counted today", () => {
    const { r, set, ids, titles } = scheduled();
    const review = r.topics.wastewater!.review;
    review[ids[1]!]!.due = "2026-12-10";
    review[ids[2]!]!.due = "2027-01-31"; // the 60th day
    review[ids[3]!]!.due = "2027-02-01"; // past the window
    review[ids[4]!]!.retired = true;
    const cal = reviewCalendar(r, itemHomes(set), titles, DAY);
    expect(cal.days).toHaveLength(60);
    expect(cal.days.at(-1)!.day).toBe("2027-01-31");
    const overdue = ids.length - 4; // all but the four changed above were due 2026-11-22
    expect(cal.overdue).toBe(overdue);
    expect(cal.days[0]).toMatchObject({ day: DAY, count: overdue, lessons: [{ lessonTitle: "Sewers, Slope and Pumps", count: overdue }] });
    expect(cal.days.find((d) => d.day === "2026-12-10")!.count).toBe(1);
    expect(cal.days.at(-1)!.count).toBe(1);
    expect(cal.days.reduce((n, d) => n + d.count, 0)).toBe(overdue + 2);
  });

  it("R10 an item missed three times in a row is flagged, with the spot to reopen", async () => {
    const set = builtContent();
    const t = set.find((x) => x.topic.id === "wastewater")!;
    const { r, ids, titles } = scheduled(set);
    const id = ids[0]!;
    const s = server(set, (rec) => {
      approve(rec, t);
      rec.topics = r.topics;
      rec.topics.wastewater!.review[id]!.missStreak = 2;
    });
    const home = itemHomes(set).get(`wastewater/${id}`)!;
    const wrong = home.item.form === "order" ? [...(home.item.answer as number[])].reverse() : ((home.item.answer as number) + 1) % home.item.options!.length;
    const res = (await (await s.post("/api/review/answer", { topicId: "wastewater", itemId: id, choice: wrong })).json()) as ReviewAnswerPayload;
    expect(res).toMatchObject({ result: "missed", missStreak: 3 });
    const cal = reviewCalendar(s.store.read(), itemHomes(set), titles, DAY);
    expect(cal.flagged).toEqual([expect.objectContaining({ itemId: id, missStreak: 3, lessonId: "sewers-slope-pumps", spot: home.item.spot })]);
    expect((await s.get<{ flagged: unknown[] }>("/api/review/calendar")).flagged).toHaveLength(1);
  });
});
