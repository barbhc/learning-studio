import { describe, expect, it } from "vitest";
import { addDays } from "../../core/dates.ts";
import type { HomePayload, LessonPayload, TopicPayload } from "../../core/view.ts";
import { createApp } from "../../server/app.ts";
import { openStore } from "../../server/store.ts";
import { allContent, bible, realContent, tempDir } from "./helpers.ts";

const PORT = 4321;
const ORIGIN = `http://127.0.0.1:${PORT}`;

function setup() {
  const dir = tempDir();
  const content = realContent();
  const store = openStore({ dir, timeZone: "America/Los_Angeles", now: () => new Date("2026-12-03T18:00:00Z") });
  const app = createApp({ store, content: () => content, port: PORT });
  const headers = (extra: Record<string, string> = {}) => ({ host: `127.0.0.1:${PORT}`, "x-learning-studio": "1", ...extra });
  const get = (path: string, h = headers()) => app.request(path, { headers: h });
  const post = (path: string, body: unknown, h = headers({ origin: ORIGIN, "content-type": "application/json" })) =>
    app.request(path, { method: "POST", headers: h, body: JSON.stringify(body) });
  let seq = 0;
  const approveAll = async () => {
    for (const s of bible(content).topic.sources) {
      const r = await post(`/api/topics/bible/sources/${s.id}`, { seq, status: "approved" });
      expect(r.status).toBe(200);
      seq = ((await r.json()) as { seq: number }).seq;
    }
  };
  const act = async (action: unknown) => {
    const r = await post("/api/lessons/bible/six-proverbs/progress", { seq, action });
    const j = (await r.json()) as LessonPayload & { result: Record<string, unknown>; error?: string };
    if (r.status === 200) seq = j.seq;
    return { status: r.status, ...j };
  };
  return { store, app, get, post, headers, approveAll, act, dir };
}

describe("local server: who may talk to it", () => {
  it("refuses a request addressed to another host name", async () => {
    const { get, headers } = setup();
    expect((await get("/api/home", headers({ host: "evil.example:4321" }))).status).toBe(421);
  });

  it("refuses an /api call without the app header", async () => {
    const { app } = setup();
    const r = await app.request("/api/home", { headers: { host: `127.0.0.1:${PORT}` } });
    expect(r.status).toBe(403);
  });

  it("refuses a write from another page's origin", async () => {
    const { post, headers } = setup();
    const r = await post("/api/topics/bible/sources/web", { seq: 0, status: "approved" }, headers({ origin: "https://evil.example", "content-type": "application/json" }));
    expect(r.status).toBe(403);
  });

  it("S11 sends a content security policy that allows only its own files", async () => {
    const { get } = setup();
    const r = await get("/api/home");
    expect(r.headers.get("content-security-policy")).toMatch(/default-src 'self'/);
  });
});

describe("local server: a lesson", () => {
  it("A1 the lesson stays closed, and says why, until she approves its sources", async () => {
    const { get, approveAll } = setup();
    const home = (await (await get("/api/home")).json()) as HomePayload;
    expect(home.topics[0]!.sourcesWaiting).toBe(8);
    expect(home.topics[0]!.lessons[0]!.availability).toMatchObject({ ok: false, reason: "sources" });
    const closed = await get("/api/lessons/bible/six-proverbs");
    expect(closed.status).toBe(403);
    await approveAll();
    expect((await get("/api/lessons/bible/six-proverbs")).status).toBe(200);
  });

  it("A1 a rejection is saved with her reason and the address she saw", async () => {
    const { get, post } = setup();
    await post("/api/topics/bible/sources/krol", { seq: 0, status: "rejected", reason: "Only an excerpt" });
    const t = (await (await get("/api/topics/bible")).json()) as TopicPayload;
    expect(t.sources.find((s) => s.id === "krol")).toMatchObject({ status: "rejected", reason: "Only an excerpt" });
  });

  it("S4 right answers are not sent to the page before she answers", async () => {
    const { get, approveAll, act } = setup();
    await approveAll();
    const text = await (await get("/api/lessons/bible/six-proverbs")).text();
    const p = JSON.parse(text) as LessonPayload;
    expect(p.lesson.quiz.every((q) => !("answer" in q))).toBe(true);
    expect(p.lesson.predict.every((q) => !("answer" in q))).toBe(true);
    expect(text).not.toMatch(/"relation":/);
    const a = await act({ kind: "answer", itemId: "q-16-18-pairs", choice: 0 });
    expect(a.result).toEqual({ correct: false, answer: 1 });
    expect(a.revealed.items["q-16-18-pairs"]).toBe(1);
  });

  it("S1 her first guess is kept, and a second try does not replace it", async () => {
    const { approveAll, act } = setup();
    await approveAll();
    await act({ kind: "guess", predictId: "pr-16-18", choice: 0 });
    const again = await act({ kind: "guess", predictId: "pr-16-18", choice: 1 });
    expect(again.progress!.guesses["pr-16-18"]).toBe(0);
    expect(again.result).toEqual({ answer: 1 });
  });

  it("S2 steps open in order: the explanation before the work", async () => {
    const { approveAll, act } = setup();
    await approveAll();
    expect((await act({ kind: "step", step: "explore" })).status).toBe(400);
    expect((await act({ kind: "step", step: "learn" })).status).toBe(200);
    expect((await act({ kind: "step", step: "explore" })).status).toBe(200);
  });

  it("T10 a lesson resumes at the step she left, with her work", async () => {
    const { approveAll, act, dir } = setup();
    await approveAll();
    await act({ kind: "step", step: "learn" });
    await act({ kind: "step", step: "explore" });
    await act({ kind: "work", key: "own-p-15-1", value: "Being gentle calms things down" });
    await act({ kind: "relation", passageId: "p-15-1", choice: "opp" });
    // a new server on a later day, same record folder
    const store = openStore({ dir, timeZone: "America/Los_Angeles", now: () => new Date("2026-12-05T18:00:00Z") });
    const app = createApp({ store, content: () => realContent(), port: PORT });
    const r = await app.request("/api/lessons/bible/six-proverbs", { headers: { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" } });
    const p = (await r.json()) as LessonPayload;
    expect(p.progress).toMatchObject({ step: "explore", reached: "explore", startedOn: "2026-12-03" });
    expect(p.progress!.work["own-p-15-1"]).toBe("Being gentle calms things down");
    expect(p.revealed.relations["p-15-1"]).toBe("opp");
  });

  it("S8 finishing saves her answers and explanation, and puts ten items in review two days later", async () => {
    const { approveAll, act, store } = setup();
    await approveAll();
    await act({ kind: "guess", predictId: "pr-16-18", choice: 1 });
    for (const s of ["learn", "explore", "rebuild", "quiz", "explain", "record"] as const) {
      if (s === "quiz") await act({ kind: "answer", itemId: "fl-15-1", choice: 0 });
      expect((await act({ kind: "step", step: s })).status).toBe(200);
    }
    expect((await act({ kind: "explain", text: "In 15:1 the second line says the opposite of the first.", checklist: [0, 1, 1, 7] })).status).toBe(200);
    const done = await act({ kind: "finish" });
    expect(done.status).toBe(200);
    expect(done.result).toEqual({ scheduled: 10 });
    const r = store.read();
    const lp = r.topics.bible!.lessons["six-proverbs"]!;
    expect(lp).toMatchObject({ step: "done", finishedOn: "2026-12-03", guesses: { "pr-16-18": 1 }, checklist: [0, 1] });
    expect(lp.answers["fl-15-1"]).toEqual({ choice: 0, correct: true });
    expect(lp.explanation).toMatch(/opposite/);
    const review = Object.values(r.topics.bible!.review);
    expect(review).toHaveLength(10);
    expect(new Set(review.map((e) => e.due))).toEqual(new Set([addDays("2026-12-03", 2)]));
    expect((await act({ kind: "answer", itemId: "fl-16-18", choice: 0 })).status).toBe(409);
  });

  it("S8 finishing is refused before the steps are done", async () => {
    const { approveAll, act } = setup();
    await approveAll();
    expect((await act({ kind: "finish" })).status).toBe(400);
  });

  it("S8 a page that has fallen behind gets a conflict, not a lost write", async () => {
    const { approveAll, post } = setup();
    await approveAll();
    const r = await post("/api/lessons/bible/six-proverbs/progress", { seq: 0, action: { kind: "step", step: "learn" } });
    expect(r.status).toBe(409);
  });
});

describe("local server: a book chapter's recall", () => {
  it("S4 R6 a recall item is marked by her, got, partly or missed, and only got counts as right", async () => {
    const dir = tempDir();
    const content = allContent().filter((x) => x.topic.id === "outlive");
    const store = openStore({ dir, timeZone: "America/Los_Angeles", now: () => new Date("2026-12-07T18:00:00Z") });
    const app = createApp({ store, content: () => content, port: PORT });
    const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
    const get = (path: string) => app.request(path, { headers: h });
    const post = (path: string, body: unknown) =>
      app.request(path, { method: "POST", headers: { ...h, origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(body) });
    let seq = 0;
    const t = (await (await get("/api/topics/outlive")).json()) as TopicPayload;
    for (const s of t.sources) seq = ((await (await post(`/api/topics/outlive/sources/${s.id}`, { seq, status: "approved" })).json()) as { seq: number }).seq;
    seq = ((await (await post("/api/topics/outlive/plan", { seq, planRev: 1 })).json()) as { seq: number }).seq;
    const act = async (action: unknown) => {
      const r = await post("/api/lessons/outlive/ch01-the-long-game/progress", { seq, action });
      const j = (await r.json()) as LessonPayload & { result: Record<string, unknown> };
      if (r.status === 200) seq = j.seq;
      return { status: r.status, ...j };
    };
    for (const step of ["learn", "explore", "rebuild"]) expect((await act({ kind: "step", step })).status).toBe(200);
    expect((await act({ kind: "answer", itemId: "rc1", choice: 5 })).status).toBe(400);
    expect((await act({ kind: "answer", itemId: "rc1", choice: 1 })).result).toEqual({ correct: false, answer: null });
    expect((await act({ kind: "answer", itemId: "rc2", choice: 0 })).result).toEqual({ correct: true, answer: null });
  });
});
