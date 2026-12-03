import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import type { TopicContent } from "../core/check.ts";
import { lessonAvailability, sourceStatus } from "../core/gate.ts";
import { approvalsFor, markDay, STEPS, topicState, type LearnerRecord, type LessonProgress, type Step } from "../core/record.ts";
import { entriesForFinishedLesson } from "../core/schedule.ts";
import { reviewItemsOf, type Lesson, type Topic } from "../core/schemas.ts";
import { lessonView, revealed, type HomePayload, type LessonPayload, type LessonSummary, type TopicPayload } from "../core/view.ts";
import { ConflictError, TooLargeError, type Store } from "./store.ts";

/** The header the page sends on every /api call. A page from another site cannot send it without a preflight. */
export const APP_HEADER = "x-learning-studio";

export type AppOptions = {
  store: Store;
  content: () => TopicContent[];
  port: number;
  devPort?: number; // the Vite dev server, which forwards /api here
  tutor?: { status: "not-connected" };
};

const step = z.enum(STEPS);
const Action = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("guess"), predictId: z.string(), choice: z.number().int().nonnegative() }),
  z.object({ kind: z.literal("answer"), itemId: z.string(), choice: z.union([z.number().int().nonnegative(), z.array(z.number().int().nonnegative())]) }),
  z.object({ kind: z.literal("relation"), passageId: z.string(), choice: z.string() }),
  z.object({ kind: z.literal("work"), key: z.string().regex(/^[a-z0-9-]+$/), value: z.union([z.string().max(20_000), z.number().int()]) }),
  z.object({ kind: z.literal("step"), step }),
  z.object({ kind: z.literal("explain"), text: z.string().max(20_000), checklist: z.array(z.number().int().nonnegative()) }),
  z.object({ kind: z.literal("finish") }),
]);
type Action = z.infer<typeof Action>;
const Write = z.object({ seq: z.number().int().nonnegative(), action: Action });
const Approval = z.object({ seq: z.number().int().nonnegative(), status: z.enum(["approved", "rejected"]), reason: z.string().max(2_000).optional() });
const Seq = z.object({ seq: z.number().int().nonnegative() });

class HttpError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export function createApp(o: AppOptions) {
  const app = new Hono();
  const hosts = new Set([`127.0.0.1:${o.port}`, `localhost:${o.port}`]);
  const origins = new Set([`http://127.0.0.1:${o.port}`, `http://localhost:${o.port}`]);
  if (o.devPort) {
    hosts.add(`127.0.0.1:${o.devPort}`).add(`localhost:${o.devPort}`);
    origins.add(`http://127.0.0.1:${o.devPort}`).add(`http://localhost:${o.devPort}`);
  }

  /* ------------------------------------------------------------- security */

  // Only this Mac, by its own name: a page on another site that rebinds a name to 127.0.0.1 is refused.
  app.use("*", async (c, next) => {
    if (!hosts.has(c.req.header("host") ?? "")) return c.text("Unknown host", 421);
    await next();
    c.header("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
    c.header("Cross-Origin-Resource-Policy", "same-origin");
  });
  app.use("/api/*", async (c, next) => {
    if (c.req.header(APP_HEADER) !== "1") return c.json({ error: "missing app header" }, 403);
    if (c.req.method !== "GET") {
      const origin = c.req.header("origin");
      if (!origin || !origins.has(origin)) return c.json({ error: "writes come only from this app's own page" }, 403);
      if (!(c.req.header("content-type") ?? "").startsWith("application/json")) return c.json({ error: "send JSON" }, 415);
    }
    c.header("Cache-Control", "no-store");
    await next();
  });
  app.use("/api/*", bodyLimit({ maxSize: 256 * 1024, onError: (c) => c.json({ error: "too large" }, 413) }));

  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message, ...err.extra }, err.status);
    if (err instanceof ConflictError) return c.json({ error: err.message, seq: err.actual }, 409);
    if (err instanceof TooLargeError) return c.json({ error: err.message }, 413);
    if (err instanceof z.ZodError) return c.json({ error: "bad request", issues: err.issues.map((i) => i.message) }, 400);
    console.error(err);
    return c.json({ error: "Something went wrong on the server. Nothing was saved." }, 500);
  });

  /* --------------------------------------------------------------- helpers */

  const find = (topicId: string, lessonId?: string) => {
    const t = o.content().find((x) => x.topic.id === topicId);
    if (!t) throw new HttpError(404, "no such topic");
    if (lessonId === undefined) return { t, lesson: undefined };
    const lesson = t.lessons.find((l) => l.id === lessonId);
    if (!lesson) throw new HttpError(404, "no such lesson");
    return { t, lesson };
  };

  const body = async <T,>(c: Context, schema: z.ZodType<T>): Promise<T> => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      throw new HttpError(400, "send JSON");
    }
    return schema.parse(raw);
  };

  const summary = (topic: Topic, lesson: Lesson | undefined, entry: Topic["path"][number], r: LearnerRecord): LessonSummary => {
    const p = lesson ? r.topics[topic.id]?.lessons[lesson.id] : undefined;
    return {
      topicId: topic.id,
      lessonId: entry.lessonId,
      title: entry.title,
      minutes: entry.minutes,
      type: entry.type,
      availability: lesson ? lessonAvailability(topic, lesson, r) : { ok: false, reason: "not-written" },
      step: p?.step ?? null,
      ...(p?.finishedOn ? { finishedOn: p.finishedOn } : {}),
    };
  };

  const lessonPayload = (t: TopicContent, lesson: Lesson, r: LearnerRecord, today: string): LessonPayload => {
    const progress = r.topics[t.topic.id]?.lessons[lesson.id] ?? null;
    return {
      seq: r.seq,
      today,
      topicTitle: t.topic.title,
      lesson: lessonView(lesson),
      sources: lesson.sources.flatMap((sid, i) => {
        const s = t.topic.sources.find((x) => x.id === sid);
        return s ? [{ ...s, n: i + 1, status: sourceStatus(r, t.topic.id, s) }] : [];
      }),
      progress,
      revealed: revealed(lesson, progress),
    };
  };

  /** A1: every read and write of a lesson checks the gate against the record itself. */
  const gate = (topic: Topic, lesson: Lesson, r: LearnerRecord) => {
    const a = lessonAvailability(topic, lesson, r);
    if (!a.ok) throw new HttpError(403, "This lesson is not open yet.", { availability: a });
  };

  /* ---------------------------------------------------------------- routes */

  app.get("/api/home", (c) => {
    const r = o.store.read();
    const payload: HomePayload = {
      seq: r.seq,
      today: o.store.today(),
      notes: r.notes ?? [],
      topics: o.content().map(({ topic, lessons }) => ({
        id: topic.id,
        title: topic.title,
        summary: topic.summary,
        sourcesWaiting: topic.sources.filter((s) => sourceStatus(r, topic.id, s) !== "approved").length,
        lessons: topic.path.map((e) => summary(topic, lessons.find((l) => l.id === e.lessonId), e, r)),
      })),
    };
    return c.json(payload);
  });

  app.post("/api/notes/dismiss", async (c) => {
    const { seq } = await body(c, Seq);
    const r = o.store.update((rec) => {
      delete rec.notes;
    }, seq);
    return c.json({ seq: r.seq });
  });

  app.get("/api/topics/:topicId", (c) => {
    const { t } = find(c.req.param("topicId"));
    const r = o.store.read();
    const payload: TopicPayload = {
      seq: r.seq,
      topic: { id: t.topic.id, title: t.topic.title, summary: t.topic.summary },
      sources: t.topic.sources.map((s) => {
        const a = r.approvals[t.topic.id]?.sources[s.id];
        return { ...s, status: sourceStatus(r, t.topic.id, s), ...(a?.reason ? { reason: a.reason } : {}), ...(a ? { on: a.on } : {}) };
      }),
    };
    return c.json(payload);
  });

  app.post("/api/topics/:topicId/sources/:sourceId", async (c) => {
    const { t } = find(c.req.param("topicId"));
    const s = t.topic.sources.find((x) => x.id === c.req.param("sourceId"));
    if (!s) throw new HttpError(404, "no such source");
    const b = await body(c, Approval);
    const r = o.store.update((rec, today) => {
      const ap = approvalsFor(rec, t.topic.id);
      const prev = ap.sources[s.id];
      ap.sources[s.id] = {
        status: b.status,
        on: today,
        url: s.url,
        ...(b.status === "rejected" && b.reason ? { reason: b.reason } : {}),
        history: [...(prev?.history ?? []), { status: b.status, on: today }],
      };
    }, b.seq);
    return c.json({ seq: r.seq, status: sourceStatus(r, t.topic.id, s) });
  });

  app.get("/api/lessons/:topicId/:lessonId", (c) => {
    const { t, lesson } = find(c.req.param("topicId"), c.req.param("lessonId"));
    const r = o.store.read();
    gate(t.topic, lesson!, r);
    return c.json(lessonPayload(t, lesson!, r, o.store.today()));
  });

  app.post("/api/lessons/:topicId/:lessonId/progress", async (c) => {
    const { t, lesson } = find(c.req.param("topicId"), c.req.param("lessonId"));
    const l = lesson!;
    const b = await body(c, Write);
    let result: Record<string, unknown> = {};
    const r = o.store.update((rec, today) => {
      gate(t.topic, l, rec);
      result = apply(rec, today, t.topic, l, b.action);
    }, b.seq);
    return c.json({ ...lessonPayload(t, l, r, o.store.today()), result });
  });

  app.post("/api/ask", async (c) => {
    await body(c, z.object({ topicId: z.string(), lessonId: z.string(), question: z.string().max(2_000) }));
    // Phase 1: the tutor is not connected yet. Phase 2 connects it (spec: "The Ask box").
    return c.json({ status: o.tutor?.status ?? "not-connected" });
  });

  app.all("/api/*", (c) => c.json({ error: "not found" }, 404));
  return app;
}

/* --------------------------------------------------------- lesson actions */

const stepIndex = (s: Step) => STEPS.indexOf(s);

function progressFor(rec: LearnerRecord, today: string, topicId: string, l: Lesson): LessonProgress {
  const ts = topicState(rec, topicId);
  if (ts.placement === "up-next") ts.placement = "active";
  const existing = ts.lessons[l.id];
  if (existing) return existing;
  const fresh: LessonProgress = { rev: l.rev, step: "guess", reached: "guess", startedOn: today, guesses: {}, answers: {}, work: {} };
  ts.lessons[l.id] = fresh;
  return fresh;
}

/** One action of hers, applied to the record inside a single write. Returns what the page needs to show. */
export function apply(rec: LearnerRecord, today: string, topic: Topic, l: Lesson, a: Action): Record<string, unknown> {
  const p = progressFor(rec, today, topic.id, l);
  if (p.finishedOn && a.kind !== "step") throw new HttpError(409, "This lesson is finished; its answers are saved.");

  switch (a.kind) {
    case "guess": {
      const pr = l.predict.find((x) => x.id === a.predictId);
      if (!pr || a.choice >= pr.options.length) throw new HttpError(400, "no such guess");
      if (!(pr.id in p.guesses)) p.guesses[pr.id] = a.choice; // S1: the first guess is the one kept
      return { answer: pr.answer ?? null };
    }
    case "answer": {
      const it = [...l.rebuild, ...l.quiz].find((x) => x.id === a.itemId);
      if (!it) throw new HttpError(400, "no such question");
      const correct = isCorrect(it.answer, a.choice);
      if (!(it.id in p.answers)) p.answers[it.id] = { choice: a.choice, correct };
      return { correct: p.answers[it.id]!.correct, answer: it.answer };
    }
    case "relation": {
      const ps = deskPassages(l).find((x) => x.id === a.passageId);
      if (!ps) throw new HttpError(400, "no such passage");
      const key = `rel-${ps.id}`;
      if (!(key in p.work)) p.work[key] = a.choice;
      return { correct: p.work[key] === ps.relation, answer: ps.relation };
    }
    case "work": {
      p.work[a.key] = a.value;
      return {};
    }
    case "explain": {
      p.explanation = a.text;
      p.checklist = [...new Set(a.checklist)].filter((i) => i < l.explain.checklist.length).sort();
      return {};
    }
    case "step": {
      const to = stepIndex(a.step);
      if (a.step === "done") throw new HttpError(400, "finish the lesson to mark it done");
      if (to > stepIndex(p.reached) + 1) throw new HttpError(400, "steps open in order");
      if (to > stepIndex(p.reached)) {
        p.reached = a.step;
        markDay(rec, today, "stepsDone");
      }
      p.step = a.step;
      return {};
    }
    case "finish": {
      if (stepIndex(p.reached) < stepIndex("record")) throw new HttpError(400, "finish the steps first");
      // S8: her guesses, answers and explanation are already saved; this adds the review items in the same write.
      p.finishedOn = today;
      p.step = "done";
      p.reached = "done";
      const ts = topicState(rec, topic.id);
      Object.assign(ts.review, entriesForFinishedLesson(l.id, reviewItemsOf(l), today, ts.review));
      markDay(rec, today, "stepsDone");
      return { scheduled: reviewItemsOf(l).length };
    }
  }
}

function isCorrect(answer: number | number[] | null, choice: number | number[]): boolean {
  if (answer === null) return true; // explain items have no marked answer
  if (Array.isArray(answer)) return Array.isArray(choice) && choice.length === answer.length && choice.every((x, i) => x === answer[i]);
  return choice === answer;
}

function deskPassages(l: Lesson) {
  return [...l.learn, ...l.explore].flatMap((b) => (b.block === "ReadingDesk" ? b.props.passages : []));
}

