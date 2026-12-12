import { describe, expect, it } from "vitest";
import { checkContent, type TopicContent } from "../../core/check.ts";
import { addDays } from "../../core/dates.ts";
import { answerLabel, DRILLS, inWords, listOf, placesOf, problemOf, readNumber, work } from "../../core/drills.ts";
import { fingerprint, fnv1a } from "../../core/fingerprint.ts";
import type { LessonPayload, ReviewAnswerPayload, ReviewSessionPayload } from "../../core/view.ts";
import { createApp } from "../../server/app.ts";
import { openStore } from "../../server/store.ts";
import { allContent, bible, tempDir } from "./helpers.ts";

const PORT = 4321;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const DAY = "2026-12-04";

/**
 * The mental math topic as it will be once its sources count as read and its first two lessons
 * are marked ready. Test-only: the real topic.json is not changed here.
 */
function mentalMath(): TopicContent[] {
  const t = allContent().find((x) => x.topic.id === "mental-math")!;
  t.topic.sources = t.topic.sources.map((s) => ({ ...s, readInFull: true }));
  t.topic.path = t.topic.path.map((p) => (t.lessons.some((l) => l.id === p.lessonId) ? { ...p, stage: "ready" as const } : p));
  return [t];
}

function setup() {
  const at = { day: DAY };
  const content = mentalMath();
  const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date(`${at.day}T20:00:00Z`) });
  const app = createApp({ store, content: () => content, port: PORT });
  const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
  const get = async <T,>(path: string) => (await (await app.request(path, { headers: h })).json()) as T;
  const send = (path: string, body: unknown) =>
    app.request(path, { method: "POST", headers: { ...h, origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(body) });
  const seq = () => store.read().seq;
  const topic = content[0]!.topic;
  const open = async () => {
    expect((await send(`/api/topics/mental-math/plan`, { seq: seq(), planRev: topic.planRev })).status).toBe(200);
    for (const s of topic.sources) expect((await send(`/api/topics/mental-math/sources/${s.id}`, { seq: seq(), status: "approved" })).status).toBe(200);
  };
  const act = async (lessonId: string, action: unknown) => {
    const r = await send(`/api/lessons/mental-math/${lessonId}/progress`, { seq: seq(), action });
    return { status: r.status, body: (await r.json()) as LessonPayload & { result: Record<string, unknown> } };
  };
  const finish = async (lessonId: string) => {
    for (const s of ["learn", "explore", "rebuild", "quiz", "explain", "record"]) expect((await act(lessonId, { kind: "step", step: s })).status).toBe(200);
    expect((await act(lessonId, { kind: "finish" })).status).toBe(200);
  };
  return { at, store, get, send, seq, open, act, finish };
}

/** What each drill's answer must be, worked out here the plain way, independent of the drill's steps. */
function expectedAnswer(name: string, a: number, b: number): number {
  if (name.startsWith("add")) return a + b;
  if (name.startsWith("sub") || name === "comp-100") return a - b;
  if (/^(mul|square-two|square-five|same-first)/.test(name)) return a * b;
  if (name === "times-11") return a * 11;
  if (name.startsWith("div")) return a / b;
  if (name === "tip-15") return (a * 15) / 100;
  if (name === "tip-20") return (a * 20) / 100;
  if (name === "tip-25") return a / 4;
  if (name === "est-product") {
    const big = Math.max(a, b);
    const r = Math.round(big / 10) * 10;
    return r * (Math.min(a, b) - (r - big));
  }
  if (name === "mod-sum") return 1 + ((a - 1) % 9);
  if (name === "check-product") return 1 + ((a * b - 1) % 9);
  if (name === "square-three") return a * a;
  if (name === "cube-root") return Math.round(Math.cbrt(a));
  if (name === "year-code") return yearCodeByCalendar(a);
  if (name === "angle-straight" || name === "angle-co-interior") return 180 - a;
  if (name === "angle-triangle") return 180 - a - b;
  if (name === "polygon-sum") return (a - 2) * 180;
  if (name === "regular-angle") return ((a - 2) * 180) / a;
  if (name === "hypotenuse" || name === "missing-leg" || name === "grid-distance") return -1; // checked below by a² + b² = c²
  if (name === "word-number") return [1, 2, 10, 32, 42, 74, 86, 67, 93, 55, 826, 951, 367, 17, 82, 741, 805, 922, 746, 9205, 362, 793, 12, 97, 8261][a]!;
  if (name === "day-of-week") return new Date(Date.UTC(a, Math.floor(b / 100) - 1, b % 100)).getUTCDay();
  if (name === "pct-of") return (a * b) / 100;
  if (name === "pct-what") return (a * 100) / b;
  if (name === "pct-up" || name === "pct-down") return (Math.abs(b - a) * 100) / a;
  if (name === "ratio-split") return (a / (Math.floor(b / 100) + (b % 100))) * Math.floor(b / 100);
  if (name === "scale-recipe") return (a % 100) * b;
  if (name === "sale-price") return a - (a * b) / 100;
  if (name === "original-price") return a;
  if (name === "simple-interest") return (a * Math.floor(b / 100) * (b % 100)) / 100;
  if (name === "compound-years") return Math.round(a * (1 + Math.floor(b / 10) / 100) ** (b % 10));
  if (name === "rule-70") return 70 / a;
  if (name === "eval-linear") return Math.floor(b / 100) * a + (b % 100);
  if (name === "collect-terms") return Math.floor(a / 100) + (a % 100) + b;
  if (name === "expand-bracket") return a * b;
  if (name === "solve-two-step") return (b - (a % 100)) / Math.floor(a / 100);
  if (name === "solve-both-sides" || name === "solve-inequality") return ((b % 100) + (a % 100)) / (Math.floor(a / 100) - Math.floor(b / 100));
  if (name === "solve-for-t") return a / b;
  if (name === "f-to-c") return ((a - 32) * 5) / 9;
  if (name === "perimeter-length") return (a - 2 * b) / 2;
  if (name === "flip-inequality") return b / a;
  if (name === "budget-count") return Math.floor((a - Math.floor(b / 100)) / (b % 100));
  if (name === "slope-points") return ((b % 10) - (a % 10)) / (Math.floor(b / 10) - Math.floor(a / 10));
  if (name === "two-offers") return a / (Math.floor(b / 100) - (b % 100));
  if (name === "system-add") return (a - b) / 2;
  if (name === "factor-quadratic") return a % 100;
  if (name === "square-root-solve") return Math.sqrt(a);
  if (name === "mean-of") { const xs = listOf(a, b); return xs.reduce((s, x) => s + x, 0) / b; }
  if (name === "median-of") { const xs = listOf(a, b).sort((x, y) => x - y); return b % 2 ? xs[(b - 1) / 2]! : (xs[b / 2 - 1]! + xs[b / 2]!) / 2; }
  if (name === "one-in-x") return b / a;
  if (name === "expected-pct") return (a * b) / 100;
  if (name === "test-positives") return (a * Math.floor(b / 100)) / 100 + ((1000 - a) * (b % 100)) / 100;
  if (name === "risk-new") return a + (a * b) / 100;
  if (name === "risk-relative") return (Math.abs(b - a) * 100) / a;
  if (name === "number-needed") return 1000 / (a - b);
  throw new Error(`no expected answer for ${name}`);
}

/**
 * May's month code is 0 in every year, so May 7 falls on the weekday of the year code (7 is 0).
 */
function yearCodeByCalendar(y: number): number {
  return new Date(Date.UTC(y, 4, 7)).getUTCDay();
}

describe("Skill lessons (L4)", () => {
  it("L4 every drill makes the same problem from the same seed, and its steps arrive at the answer", () => {
    for (const name of Object.keys(DRILLS).filter((n) => /^(add|sub|comp)-/.test(n))) {
      for (let i = 0; i < 300; i++) {
        const p = problemOf(name, `seed-${i}`);
        expect(problemOf(name, `seed-${i}`)).toEqual(p);
        const w = work(p);
        const expected = expectedAnswer(name, p.a, p.b);
        if (expected >= 0) expect(w.answer).toBe(expected);
        else {
          // a right-triangle drill: its last three steps are a² + b², c² and c, with c² = a² + b²
          const sq = w.steps.at(-2)!.ans;
          expect(w.answer * w.answer).toBe(sq);
        }
        expect(w.answer).toBeGreaterThanOrEqual(0);
        expect(w.steps.at(-1)!.ans).toBe(w.answer);
        expect(w.tape.at(-1)).toMatchObject({ final: true, line: String(w.answer) });
        for (const s of w.steps) expect(Number.isInteger(s.ans) && s.ans >= 0).toBe(true);
      }
    }
    // the kinds keep the shapes the lessons promise
    for (let i = 0; i < 200; i++) {
      const two = problemOf("sub-two", `s${i}`);
      expect(two.b % 10).toBeGreaterThan(two.a % 10); // would need borrowing
      const place = problemOf("sub-places", `s${i}`);
      const pa = String(place.a);
      expect([...String(place.b).padStart(pa.length, "0")].every((d, j) => +d <= +pa[j]!)).toBe(true);
      const three = problemOf("sub-three", `s${i}`);
      expect(three.b % 100).toBeGreaterThan(three.a % 100);
      const comp = problemOf("comp-100", `s${i}`);
      expect(comp.b % 10).not.toBe(0);
    }
    expect(placesOf(327)).toEqual([300, 20, 7]);
    expect(placesOf(205)).toEqual([200, 5]);
    expect(work({ drill: "add-three", a: 538, b: 327 }).tape.map((r) => r.held ?? 0)).toEqual([6, 5, 4, 0]); // the book's six, five, four digits
    expect(readNumber(" 1,255 ")).toBe(1255);
    expect(readNumber("12a")).toBeNull();
  });

  it("L4 a question asked in words labels its answer box with the answer asked for, never a first step", () => {
    for (const name of Object.keys(DRILLS)) {
      for (let i = 0; i < 20; i++) {
        const w = work(problemOf(name, `label-${i}`));
        if (w.steps.length === 1 && w.steps[0]!.options) continue; // a pick, not a typed box
        if (w.answerText === undefined && !inWords(w.head)) continue; // a sum finished in the box itself
        const label = answerLabel(w);
        if (w.steps.length > 1) expect(w.steps.map((s) => s.q), `${name}: ${label}`).not.toContain(label);
      }
    }
    const collect = work({ drill: "collect-terms", a: 306, b: 4 });
    expect(answerLabel(collect)).toBe("Number of xs:");
    expect(answerLabel(work({ drill: "expand-bracket", a: 7, b: 7 }))).toBe("7x +");
  });

  it("L4 the content check accepts both mental math lessons once their sources are read, and holds exercises to their drills", () => {
    expect(checkContent(mentalMath())).toEqual([]);

    const bad = mentalMath();
    const l = bad[0]!.lessons.find((x) => x.id === "add-left-to-right")!;
    l.rebuild[0]!.drill = "add-five";
    l.rebuild[1]!.options = ["865", "875"];
    l.rebuild[2]!.answer = 865;
    l.quiz[0]!.drill = "add-two";
    const worked = l.learn.find((b) => b.block === "WorkedExample")!;
    if (worked.block === "WorkedExample") worked.props.b = 328;
    const practice = l.explore.find((b) => b.block === "Practice")!;
    if (practice.block === "Practice") practice.props.levels[0]!.drill = "nope";
    const errors = checkContent(bad).join("\n");
    expect(errors).toContain("add-rb-1: an exercise item needs a registered drill");
    expect(errors).toContain("add-rb-2: an exercise item has no options");
    expect(errors).toContain("add-rb-3: an exercise item's answer is worked out by its drill");
    expect(errors).toContain("add-q-1: only an exercise item names a drill");
    expect(errors).toContain("the answer 866 is not in the words of claim say");
    expect(errors).toContain("names drill nope, which is not registered");
  });

  it("L4 the real topic passes the content check, with its cited sources read in full and lessons 1 and 2 ready", () => {
    const real = allContent().filter((x) => x.topic.id === "mental-math");
    expect(checkContent(real)).toEqual([]);
    const t = real[0]!.topic;
    for (const id of ["benjamin-shermer", "cornell-mec"]) expect(t.sources.find((s) => s.id === id)?.readInFull).toBe(true);
    for (const id of ["add-left-to-right", "subtract-and-complements"]) expect(t.path.find((p) => p.lessonId === id)?.stage).toBe("ready");
  });

  it("L4 the page gets the problem and never the answer; the server grades what she types", async () => {
    const s = setup();
    await s.open();
    const page = await s.get<LessonPayload>("/api/lessons/mental-math/add-left-to-right");
    const item = page.lesson.rebuild[0]!;
    expect(item).not.toHaveProperty("answer");
    expect(item.problem).toMatchObject({ drill: "add-two" });
    const again = await s.get<LessonPayload>("/api/lessons/mental-math/add-left-to-right");
    expect(again.lesson.rebuild[0]!.problem).toEqual(item.problem); // a reload shows the same problem
    const right = item.problem!.a + item.problem!.b;

    await s.act("add-left-to-right", { kind: "guess", predictId: "p-cold", choice: 1 });
    await s.act("add-left-to-right", { kind: "guess", predictId: "p-way", choice: 1 });
    const ok = await s.act("add-left-to-right", { kind: "answer", itemId: item.id, choice: right });
    expect(ok.body.result).toMatchObject({ correct: true, answer: right });
    expect(ok.body.revealed.items[item.id]).toBe(right);

    const wrong = page.lesson.rebuild[1]!;
    const miss = await s.act("add-left-to-right", { kind: "answer", itemId: wrong.id, choice: 1 });
    expect(miss.body.result).toMatchObject({ correct: false, answer: wrong.problem!.a + wrong.problem!.b });
    expect((await s.act("add-left-to-right", { kind: "answer", itemId: page.lesson.rebuild[2]!.id, choice: [1, 2] })).status).toBe(400);
  });

  it("L4 an exercise comes back in review with fresh numbers, graded against the problem shown", async () => {
    const s = setup();
    await s.open();
    await s.act("add-left-to-right", { kind: "guess", predictId: "p-cold", choice: 1 });
    await s.act("add-left-to-right", { kind: "guess", predictId: "p-way", choice: 1 });
    await s.finish("add-left-to-right");
    const lessonProblem = (await s.get<LessonPayload>("/api/lessons/mental-math/add-left-to-right")).lesson.rebuild[1]!.problem;

    s.at.day = addDays(DAY, 2);
    const first = await s.get<ReviewSessionPayload>("/api/review/session");
    const card = first.cards.find((c) => c.item.id === "add-rb-2")!;
    expect(card.item).not.toHaveProperty("answer");
    expect(card.item.problem).toMatchObject({ drill: "add-three" });
    expect(card.item.problem).not.toEqual(lessonProblem);
    const p = card.item.problem!;
    const r = await s.send("/api/review/answer", { seq: s.seq(), topicId: "mental-math", itemId: "add-rb-2", choice: p.a + p.b });
    expect((await r.json()) as ReviewAnswerPayload).toMatchObject({ result: "got", answer: p.a + p.b, nextDue: addDays(s.at.day, 7) });

    s.at.day = addDays(s.at.day, 7);
    const next = (await s.get<ReviewSessionPayload>("/api/review/session")).cards.find((c) => c.item.id === "add-rb-2")!;
    expect(next.item.problem).not.toEqual(p); // a new problem of the same kind
    const miss = await s.send("/api/review/answer", { seq: s.seq(), topicId: "mental-math", itemId: "add-rb-2", choice: p.a + p.b });
    const body = (await miss.json()) as ReviewAnswerPayload;
    expect(body.answer).toBe(next.item.problem!.a + next.item.problem!.b);
  });

  it("L4 the next lesson warms up with a fresh sum from the one before", async () => {
    const s = setup();
    await s.open();
    await s.act("add-left-to-right", { kind: "guess", predictId: "p-cold", choice: 1 });
    await s.act("add-left-to-right", { kind: "guess", predictId: "p-way", choice: 1 });
    await s.finish("add-left-to-right");
    const page = await s.get<LessonPayload>("/api/lessons/mental-math/subtract-and-complements");
    const wu = page.warmup!.items.find((i) => i.form === "exercise")!;
    expect(wu.problem).toBeDefined();
    const res = await s.act("subtract-and-complements", { kind: "warmup", itemId: wu.id, choice: wu.problem!.a + wu.problem!.b });
    expect(res.body.result).toMatchObject({ correct: true });
  });

  it("L4 items with no drill keep the fingerprints they were scheduled under", () => {
    const it0 = bible().lesson.rebuild[0]!;
    const old = fnv1a(JSON.stringify({ form: it0.form, prompt: it0.prompt, cue: it0.cue?.text ?? null, options: it0.options ?? null, answer: it0.answer }));
    expect(fingerprint(it0)).toBe(old);
  });
});
