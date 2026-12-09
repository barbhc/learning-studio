import { describe, expect, it } from "vitest";
import type { TopicContent } from "../../core/check.ts";
import { checkContent } from "../../core/check.ts";
import { lessonAvailability } from "../../core/gate.ts";
import { emptyRecord, topicState, type LearnerRecord } from "../../core/record.ts";
import { topicStage } from "../../core/stage.ts";
import type { HomePayload, TopicPayload, Unanswered } from "../../core/view.ts";
import { createApp } from "../../server/app.ts";
import { openStore } from "../../server/store.ts";
import { builtContent, tempDir } from "./helpers.ts";

const DAY = "2026-12-03";
const PORT = 4321;

function approve(r: LearnerRecord, t: TopicContent, only?: string[]) {
  r.approvals[t.topic.id] = {
    sources: Object.fromEntries(
      t.topic.sources.filter((s) => !only || only.includes(s.id)).map((s) => [s.id, { status: "approved" as const, on: DAY, url: s.url, history: [{ status: "approved" as const, on: DAY }] }]),
    ),
    requests: [],
  };
}

/** The wastewater topic as if Barb had asked for it in the app: it carries her words. */
function asked(set: TopicContent[]) {
  const t = set.find((x) => x.topic.id === "wastewater")!;
  t.topic.origin = { words: "How do sewers work under San Francisco?", askedOn: "2026-12-01" };
  return t;
}

function server(set = builtContent(), seed?: (r: LearnerRecord) => void) {
  const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date(`${DAY}T20:00:00Z`) });
  if (seed) store.update((r) => void seed(r), 0);
  const app = createApp({ store, content: () => set, port: PORT });
  const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
  const get = async <T,>(path: string) => (await (await app.request(path, { headers: h })).json()) as T;
  const post = (path: string, body: Record<string, unknown>) =>
    app.request(path, { method: "POST", headers: { ...h, origin: `http://127.0.0.1:${PORT}`, "content-type": "application/json" }, body: JSON.stringify({ seq: store.read().seq, ...body }) });
  return { set, store, get, post };
}

describe("the plan", () => {
  it("L2 every lesson on a path comes with a type and a one-line reason, and she can ask for another type", async () => {
    const s = server();
    for (const t of s.set) for (const e of t.topic.path) expect(e.typeReason.length).toBeGreaterThan(10);
    const page = await s.get<TopicPayload>("/api/topics/wastewater");
    expect(page.path.map((l) => [l.type, l.typeReason])).toEqual(s.set.find((t) => t.topic.id === "wastewater")!.topic.path.map((e) => [e.type, e.typeReason]));
    const words = 'Make "Primary: Cleaning with Gravity" a Story lesson, not Mechanism.';
    expect((await s.post("/api/topics/wastewater/requests", { kind: "change-type", words })).status).toBe(200);
    expect(s.store.read().approvals.wastewater!.requests).toEqual([{ on: DAY, kind: "change-type", words, planRev: 1 }]);
  });

  it("A4 a topic she asked for opens nothing until she accepts its plan, and a new revision comes back to her", async () => {
    const set = builtContent();
    const t = asked(set);
    const s = server(set, (r) => approve(r, t));
    const lesson = t.lessons[0]!;
    expect(lessonAvailability(t.topic, lesson, s.store.read())).toEqual({ ok: false, reason: "plan" });
    expect((await s.get<TopicPayload>("/api/topics/wastewater")).stage).toEqual({ stage: "plan", lapsed: false });
    expect((await s.post("/api/topics/wastewater/plan", { planRev: 2 })).status).toBe(409); // not the plan she saw
    expect((await s.post("/api/topics/wastewater/plan", { planRev: 1 })).status).toBe(200);
    expect(lessonAvailability(t.topic, lesson, s.store.read())).toEqual({ ok: true });
    // she asks to drop a lesson and add her own source; the job applies them and raises planRev
    await s.post("/api/topics/wastewater/requests", { kind: "edit-path", words: 'Drop "Solids, Biogas and Reuse" from the path.' });
    await s.post("/api/topics/wastewater/requests", { kind: "add-source", words: "https://example.org/my-own-notes, for the history" });
    expect(s.store.read().approvals.wastewater!.requests.map((q) => q.kind)).toEqual(["edit-path", "add-source"]);
    t.topic.planRev = 2;
    expect(topicStage(t, s.store.read())).toEqual({ stage: "plan", lapsed: true });
    expect(lessonAvailability(t.topic, lesson, s.store.read())).toEqual({ ok: false, reason: "plan" });
  });

  it("A5 decisions that shape a whole topic are shown on its page", async () => {
    const s = server();
    const page = await s.get<TopicPayload>("/api/topics/bible");
    expect(page.topic.decisions.map((d) => d.id)).toEqual(["translation", "canon", "framing", "video", "open-all"]);
  });
});

describe("sources", () => {
  it("A2 approval is per topic, and a later lesson that needs a new source waits on that source alone", () => {
    const set = builtContent();
    const t = set.find((x) => x.topic.id === "wastewater")!;
    const r = emptyRecord(DAY, "America/Los_Angeles");
    expect(topicStage(t, r)).toEqual({ stage: "sources", waiting: 6 });
    approve(r, t);
    expect(topicStage(t, r)).toEqual({ stage: "ready" });
    expect(r.approvals.bible).toBeUndefined(); // the other topic's sources are still hers to decide
    // a later lesson cites a new source she has not seen
    const later = structuredClone(t.lessons[0]!);
    later.id = "primary-treatment";
    later.sources = [...later.sources, "new-source"];
    t.lessons.push(later);
    t.topic.sources.push({ ...t.topic.sources[0]!, id: "new-source", url: "https://www.sfpuc.gov/new" });
    t.topic.path.find((e) => e.lessonId === "primary-treatment")!.stage = "ready";
    expect(topicStage(t, r)).toEqual({ stage: "new-source", lessonId: "primary-treatment", waiting: 1 });
    expect(lessonAvailability(t.topic, t.lessons[0]!, r).ok).toBe(true);
    expect(lessonAvailability(t.topic, later, r)).toMatchObject({ ok: false, reason: "sources", waiting: [{ source: { id: "new-source" }, status: "proposed" }] });
  });

  it("A3 a claim may rest only on a source that was read in full and has its notes", () => {
    const set = builtContent();
    const bad = structuredClone(set);
    const t = bad.find((x) => x.topic.id === "wastewater")!;
    t.topic.sources.find((s) => s.id === "pe-pump")!.readInFull = false;
    t.notes.delete("epa-cso");
    const errors = checkContent(bad).join("\n");
    expect(errors).toMatch(/rests on source pe-pump, which was not read in full/);
    expect(errors).toMatch(/source epa-cso has no notes file/);
  });
});

describe("placement and pace", () => {
  it("A6 adding a third topic while two are active: park it in Up next, or pause one in the same step", async () => {
    const set = builtContent();
    const third = structuredClone(set[0]!);
    third.topic.id = "third";
    set.push(third);
    const s = server(set, (r) => {
      topicState(r, "bible").placement = "active";
      topicState(r, "wastewater").placement = "active";
    });
    const page = await s.get<TopicPayload>("/api/topics/third");
    expect(page.active.map((a) => a.id).sort()).toEqual(["bible", "wastewater"]);
    expect((await s.post("/api/topics/third/placement", { placement: "active" })).status).toBe(409);
    expect((await s.post("/api/topics/third/placement", { placement: "up-next" })).status).toBe(200);
    expect((await s.post("/api/topics/third/placement", { placement: "active", pause: "bible" })).status).toBe(200);
    const r = s.store.read();
    expect([r.topics.bible!.placement, r.topics.wastewater!.placement, r.topics.third!.placement]).toEqual(["paused", "active", "active"]);
  });

  it("A7 the check with her record fails when more than two lessons are written ahead of her", () => {
    const set = builtContent();
    const t = set.find((x) => x.topic.id === "wastewater")!;
    const r = emptyRecord(DAY, "America/Los_Angeles");
    approve(r, t);
    approve(r, set.find((x) => x.topic.id === "bible")!);
    expect(checkContent(set, { record: r })).toEqual([]);
    for (const id of ["journey-of-a-flush", "primary-treatment"]) {
      const l = structuredClone(t.lessons[0]!);
      l.id = id;
      for (const it of [...l.rebuild, ...l.quiz, ...l.review.extra]) it.id = `${id}-${it.id}`;
      l.review.use = l.review.use.map((u) => `${id}-${u}`);
      t.lessons.push(l);
      t.topic.path.find((e) => e.lessonId === id)!.stage = "ready";
    }
    expect(checkContent(set, { record: r }).join("\n")).toMatch(/3 lessons are written ahead of her/);
    t.topic.openAll = true; // she chose to open them all as they are written
    expect(checkContent(set, { record: r })).toEqual([]);
  });
});

describe("after a lesson", () => {
  it("A8 she gives a one-tap verdict with an optional note, at the end, and can change it", async () => {
    const set = builtContent();
    const s = server(set, (r) => approve(r, set.find((t) => t.topic.id === "wastewater")!));
    const act = (action: unknown) => s.post("/api/lessons/wastewater/sewers-slope-pumps/progress", { action });
    expect((await act({ kind: "verdict", verdict: "worked" })).status).toBe(400); // not at the end yet
    await act({ kind: "guess", predictId: "p-mover", choice: 1 });
    for (const step of ["learn", "explore", "rebuild", "quiz", "explain", "record"]) await act({ kind: "step", step });
    await act({ kind: "finish" });
    expect((await act({ kind: "verdict", verdict: "mixed", note: "The model was good; too much reading." })).status).toBe(200);
    expect(s.store.read().topics.wastewater!.lessons["sewers-slope-pumps"]).toMatchObject({ verdict: "mixed", verdictNote: "The model was good; too much reading." });
    await act({ kind: "verdict", verdict: "worked" });
    const p = s.store.read().topics.wastewater!.lessons["sewers-slope-pumps"]!;
    expect(p.verdict).toBe("worked");
    expect(p.verdictNote).toBeUndefined();
    const home = await s.get<HomePayload>("/api/home");
    expect(home.topics.find((t) => t.id === "wastewater")!.lessons.find((l) => l.lessonId === "sewers-slope-pumps")!.verdict).toBe("worked");
  });

  it("S10 a question Ask could not answer is kept as a possible topic, and she can put it on her list", async () => {
    const question = "Who decides where a new pump station goes?";
    const s = server(builtContent(), (r) => {
      topicState(r, "wastewater").asked.push({ on: DAY, lessonId: "sewers-slope-pumps", question, covered: false });
      topicState(r, "wastewater").asked.push({ on: DAY, lessonId: "sewers-slope-pumps", question: "What is a force main?", covered: true });
    });
    let inbox = await s.get<{ unanswered: Unanswered[] }>("/api/inbox");
    expect(inbox.unanswered).toEqual([expect.objectContaining({ question, lessonTitle: "Sewers, Slope and Pumps", topicId: "wastewater" })]);
    expect((await s.post("/api/inbox", { words: "Something never asked", from: "ask", lessonId: "sewers-slope-pumps" })).status).toBe(400);
    expect((await s.post("/api/inbox", { words: question, from: "ask", lessonId: "sewers-slope-pumps" })).status).toBe(200);
    expect(s.store.read().inbox).toEqual([expect.objectContaining({ words: question, from: "ask", lessonId: "sewers-slope-pumps", status: "waiting" })]);
    inbox = await s.get<{ unanswered: Unanswered[] }>("/api/inbox");
    expect(inbox.unanswered).toEqual([]);
    expect((await s.post("/api/inbox", { words: question, from: "ask", lessonId: "sewers-slope-pumps" })).status).toBe(409);
  });

  it("A1 her own topic request starts nothing: it waits on her list until a plan comes back", async () => {
    const s = server();
    const before = s.store.read().topics;
    expect((await s.post("/api/inbox", { words: "The Raven, read closely", from: "add" })).status).toBe(200);
    const id = s.store.read().inbox[0]!.id;
    expect(s.store.read().topics).toEqual(before);
    expect((await s.post(`/api/inbox/${id}`, { status: "declined" })).status).toBe(200);
    expect(s.store.read().inbox[0]!.status).toBe("declined");
  });
});
