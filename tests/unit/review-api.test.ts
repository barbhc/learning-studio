import { describe, expect, it } from "vitest";
import { addDays } from "../../core/dates.ts";
import type { ReviewAnswerPayload, ReviewSessionPayload } from "../../core/view.ts";
import type { TodayPlan } from "../../core/queue.ts";
import { createApp } from "../../server/app.ts";
import { openStore } from "../../server/store.ts";
import { ScriptedTutor, type AskReply, type TutorClient } from "../../server/tutor.ts";
import { bible, realContent, tempDir } from "./helpers.ts";

const PORT = 4321;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const DAY = "2026-12-03";

/** A server on a clock she can move: `at.day` is today. */
function setup(tutor?: TutorClient) {
  const at = { day: DAY };
  const content = realContent();
  const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date(`${at.day}T20:00:00Z`) });
  const app = createApp({ store, content: () => content, port: PORT, ...(tutor ? { tutor } : {}) });
  const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
  const get = async <T,>(path: string) => (await (await app.request(path, { headers: h })).json()) as T;
  const send = (method: string, path: string, body: unknown) =>
    app.request(path, { method, headers: { ...h, origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(body) });
  const seq = () => store.read().seq;
  const approveAll = async () => {
    for (const s of bible(content).topic.sources) expect((await send("POST", `/api/topics/bible/sources/${s.id}`, { seq: seq(), status: "approved" })).status).toBe(200);
  };
  const act = (action: unknown) => send("POST", "/api/lessons/bible/six-proverbs/progress", { seq: seq(), action });
  /** Walk the lesson to the end, as she would, so its ten items go into review. */
  const finishLesson = async () => {
    await approveAll();
    await act({ kind: "guess", predictId: "pr-16-18", choice: 0 });
    await act({ kind: "guess", predictId: "pr-26-4", choice: 0 });
    for (const s of ["learn", "explore", "rebuild", "quiz", "explain", "record"]) expect((await act({ kind: "step", step: s })).status).toBe(200);
    await act({ kind: "explain", text: "The second line of 15:1 turns the first around.", checklist: [0] });
    expect((await act({ kind: "finish" })).status).toBe(200);
  };
  const answer = async (body: Record<string, unknown>) => {
    const r = await send("POST", "/api/review/answer", { seq: seq(), topicId: "bible", ...body });
    return { status: r.status, body: (await r.json()) as ReviewAnswerPayload & { error?: string } };
  };
  return { at, store, app, get, send, seq, approveAll, act, finishLesson, answer };
}

describe("review over the local server", () => {
  it("R5 after each answer she sees whether it was right, the reason, its sources and the date it returns", async () => {
    const s = setup();
    await s.finishLesson();
    s.at.day = addDays(DAY, 2);
    const session = await s.get<ReviewSessionPayload>("/api/review/session");
    expect(session.cards).toHaveLength(10);
    const card = session.cards.find((c) => c.item.id === "fl-15-1")!;
    expect(card.item).not.toHaveProperty("answer"); // no right answer before she answers
    expect(card.sources.map((x) => x.n)).toEqual(bible().lesson.sources.map((_, i) => i + 1));

    const right = await s.answer({ itemId: "fl-15-1", choice: 0 });
    expect(right.status).toBe(200);
    expect(right.body).toMatchObject({ result: "got", answer: 0, nextDue: addDays(s.at.day, 7) });
    expect(right.body.reason[0]).toMatchObject({ kind: "text", cite: [{ src: "web", at: "15:1" }] });

    const wrong = await s.answer({ itemId: "fl-16-18", choice: 2 });
    expect(wrong.body).toMatchObject({ result: "missed", answer: 0, nextDue: addDays(s.at.day, 2), missStreak: 1 });
    // answering twice in a day is refused: it is not due again yet
    expect((await s.answer({ itemId: "fl-15-1", choice: 0 })).status).toBe(409);
  });

  it("R6 explain-it-again shows the key points beside her first answer, and she marks herself", async () => {
    const s = setup();
    await s.finishLesson();
    s.at.day = addDays(DAY, 2);
    const card = (await s.get<ReviewSessionPayload>("/api/review/session")).cards.find((c) => c.item.form === "explain")!;
    expect(card.firstExplanation).toBe("The second line of 15:1 turns the first around.");
    expect(card.keyPoints).toEqual(bible().lesson.explain.keyPoints);
    // every key point arrives with its claim, so the page can show its tag and sources
    for (const k of card.keyPoints!) expect(card.claims.map((c) => c.id)).toContain(k);
    expect((await s.answer({ itemId: card.item.id })).status).toBe(400); // no mark, no grade
    const r = await s.answer({ itemId: card.item.id, mark: "partly" });
    expect(r.body).toMatchObject({ result: "partly", nextDue: addDays(s.at.day, 2) });
    // nothing she wrote in review is kept
    expect(JSON.stringify(s.store.read())).not.toMatch(/from memory/);
  });

  it("R7 each card carries its spot in the lesson", async () => {
    const s = setup();
    await s.finishLesson();
    s.at.day = addDays(DAY, 2);
    const cards = (await s.get<ReviewSessionPayload>("/api/review/session")).cards;
    expect(cards.find((c) => c.item.id === "fl-15-1")!.item.spot).toEqual({ block: "desk", item: "p-15-1" });
    for (const c of cards) expect(c.item.spot.block).toBeTruthy();
  });

  it("R8 she can stop at any item, and the rest are still due tomorrow with nothing held against her", async () => {
    const s = setup();
    await s.finishLesson();
    s.at.day = addDays(DAY, 2);
    const first = (await s.get<ReviewSessionPayload>("/api/review/session")).cards[0]!;
    await s.answer(first.item.form === "explain" ? { itemId: first.item.id, mark: "got" } : { itemId: first.item.id, choice: 0 });
    s.at.day = addDays(DAY, 3);
    const next = await s.get<ReviewSessionPayload>("/api/review/session");
    expect(next.cards).toHaveLength(9);
    for (const c of next.cards) {
      const e = s.store.read().topics.bible!.review[c.item.id]!;
      expect(e).toMatchObject({ stage: 0, missStreak: 0, history: [] });
    }
  });

  it("R11 she can retire an item, and bring it back", async () => {
    const s = setup();
    await s.finishLesson();
    s.at.day = addDays(DAY, 2);
    expect((await s.send("POST", "/api/review/retire", { seq: s.seq(), topicId: "bible", itemId: "fl-15-1", retired: true })).status).toBe(200);
    let cards = (await s.get<ReviewSessionPayload>("/api/review/session")).cards;
    expect(cards.map((c) => c.item.id)).not.toContain("fl-15-1");
    expect((await s.answer({ itemId: "fl-15-1", choice: 0 })).status).toBe(404);
    await s.send("POST", "/api/review/retire", { seq: s.seq(), topicId: "bible", itemId: "fl-15-1", retired: false });
    cards = (await s.get<ReviewSessionPayload>("/api/review/session")).cards;
    expect(cards.map((c) => c.item.id)).toContain("fl-15-1");
  });

  it("R4 she can lower the session cap in settings", async () => {
    const s = setup();
    await s.finishLesson();
    expect((await s.send("PUT", "/api/settings", { seq: s.seq(), budgetMinutes: 30, reviewCap: 4 })).status).toBe(200);
    s.at.day = addDays(DAY, 2);
    const session = await s.get<ReviewSessionPayload>("/api/review/session");
    expect(session.cards).toHaveLength(4);
    expect(session.moreWaiting).toBe(6);
  });
});

describe("Today over the local server", () => {
  it("T3 she sets her daily budget, and it is checked", async () => {
    const s = setup();
    expect((await s.get<{ settings: { budgetMinutes: number } }>("/api/settings")).settings.budgetMinutes).toBe(30);
    expect((await s.send("PUT", "/api/settings", { seq: s.seq(), budgetMinutes: 45, reviewCap: 10 })).status).toBe(200);
    expect((await s.get<{ plan: TodayPlan }>("/api/today")).plan.budgetMinutes).toBe(45);
    expect((await s.send("PUT", "/api/settings", { seq: s.seq(), budgetMinutes: 0, reviewCap: 10 })).status).toBe(400);
  });

  it("T8 she can type a topic or question on Today; it goes to her list and nothing starts", async () => {
    const s = setup();
    const before = s.store.read();
    const r = await s.send("POST", "/api/inbox", { seq: s.seq(), words: "How do sewers work under Market Street?" });
    expect(r.status).toBe(200);
    const after = s.store.read();
    expect(after.inbox).toEqual([expect.objectContaining({ words: "How do sewers work under Market Street?", from: "today", status: "waiting", on: DAY })]);
    expect(after.topics).toEqual(before.topics); // no topic was started
    expect((await s.get<{ plan: TodayPlan }>("/api/today")).plan.inboxWaiting).toBe(1);
    expect((await s.send("POST", "/api/inbox", { seq: s.seq(), words: "   " })).status).toBe(400);
  });

  it("T6 a lesson waits through missed days and is still the one offered", async () => {
    const s = setup();
    await s.approveAll();
    await s.act({ kind: "step", step: "learn" });
    s.at.day = addDays(DAY, 9);
    const plan = (await s.get<{ plan: TodayPlan }>("/api/today")).plan;
    expect(plan.items).toEqual([expect.objectContaining({ kind: "lesson", lessonId: "six-proverbs", resumeAt: "learn" })]);
  });
});

describe("Ask over the local server", () => {
  const quote = "A gentle answer turns away wrath";
  const reply = (r: AskReply) => new ScriptedTutor(() => r);

  it("S7 answers only from the lesson's sources: a part whose quote is not in the notes is dropped", async () => {
    const s = setup(
      reply({
        covered: true,
        parts: [
          { text: "The saying sets a gentle answer against a harsh word.", quote, sourceId: "web", ref: "15:1" },
          { text: "Solomon wrote it in 950 BC.", quote: "Solomon wrote this in 950 BC", sourceId: "web" },
          { text: "A source the lesson does not use.", quote, sourceId: "somewhere-else" },
        ],
      }),
    );
    await s.approveAll();
    const r = await s.send("POST", "/api/ask", { topicId: "bible", lessonId: "six-proverbs", question: "What does 15:1 contrast?" });
    const j = (await r.json()) as { status: string; parts: { text: string; n: number }[]; dropped: number };
    expect(j.status).toBe("answered");
    expect(j.parts).toEqual([expect.objectContaining({ text: "The saying sets a gentle answer against a harsh word.", n: 1 })]);
    expect(j.dropped).toBe(2);
    expect(s.store.read().topics.bible!.asked).toEqual([{ on: DAY, lessonId: "six-proverbs", question: "What does 15:1 contrast?", covered: true }]);
  });

  it("S7 says so when the sources do not cover the question", async () => {
    const s = setup(reply({ covered: false, parts: [] }));
    await s.approveAll();
    const j = (await (await s.send("POST", "/api/ask", { topicId: "bible", lessonId: "six-proverbs", question: "Who was Agur's father?" })).json()) as { status: string };
    expect(j.status).toBe("not-covered");
    expect(s.store.read().topics.bible!.asked[0]!.covered).toBe(false);
  });

  it("S7 is closed until the lesson's sources are approved, and says when it is not connected or fails", async () => {
    const off = setup();
    expect((await off.send("POST", "/api/ask", { topicId: "bible", lessonId: "six-proverbs", question: "Who was Agur?" })).status).toBe(403);
    await off.approveAll();
    expect(await (await off.send("POST", "/api/ask", { topicId: "bible", lessonId: "six-proverbs", question: "Who was Agur?" })).json()).toEqual({ status: "not-connected" });
    const broken = setup(new ScriptedTutor(() => new Error("timed out")));
    await broken.approveAll();
    expect(await (await broken.send("POST", "/api/ask", { topicId: "bible", lessonId: "six-proverbs", question: "Who was Agur?" })).json()).toEqual({ status: "unavailable" });
  });
});
