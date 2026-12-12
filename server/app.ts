import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import type { TopicContent } from "../core/check.ts";
import { lessonAvailability, sourceStatus } from "../core/gate.ts";
import { approvalsFor, markDay, STEPS, topicState, type LearnerRecord, type LessonProgress, type Step } from "../core/record.ts";
import { claimsOf } from "../core/check.ts";
import { fingerprint } from "../core/fingerprint.ts";
import { afterFinish, buildToday, pickLesson } from "../core/queue.ts";
import { entriesForFinishedLesson, reschedule } from "../core/schedule.ts";
import { reviewItemsOf, type Claim, type ClaimOrRef, type Lesson, type ReviewItem, type Topic } from "../core/schemas.ts";
import { warmupItems } from "../core/warmup.ts";
import { topicStage } from "../core/stage.ts";
import { itemHomes, pickSession } from "../core/session.ts";
import { reviewCalendar } from "../core/calendar.ts";
import { pendingApprovals } from "../core/approvals.ts";
import { latestVerdicts, nextAfter, pickSuggestions, allSuggestions } from "../core/suggest.ts";
import {
  answerFor,
  itemView,
  lessonSeed,
  lessonView,
  reviewSeed,
  warmupSeed,
  pickKeys,
  revealed,
  withAncestors,
  type HomePayload,
  type LessonPayload,
  type LessonSummary,
  type ReviewAnswerPayload,
  type ReviewCard,
  type ReviewSessionPayload,
  type SuggestionsPayload,
  type TopicPayload,
} from "../core/view.ts";
import { meta, partText, placeTitle, shelfBooks, squash, type Shelf } from "../core/library.ts";
import type { BookPayload, LibraryPayload } from "../core/view.ts";
import { ConflictError, TooLargeError, type Store } from "./store-shared.ts";
import type { Inbox } from "./add-book.ts";
import { InboxError, type AddBookPayload } from "../core/add-book.ts";
import { checkReply, lessonMaterial, NotConnected, type TutorClient } from "./tutor.ts";

/** The header the page sends on every /api call. A page from another site cannot send it without a preflight. */
export const APP_HEADER = "x-learning-studio";

export type AppOptions = {
  store: Store;
  content: () => TopicContent[];
  port: number;
  devPort?: number; // the Vite dev server, which forwards /api here
  tutor?: TutorClient;
  trying?: string; // LEARNING_STUDIO_TODAY: a chosen date, against a copy of the record
  /**
   * The phone app runs these same routes inside its own page, with no network at all
   * (app/phone/boot.ts). There is no host name or origin to check there, so those two checks
   * are left out. The Mac's server never sets this.
   */
  inPage?: boolean;
  /** Her book summaries (docs/library.md): the Mac reads the vault's Books folder; read only. */
  library?: () => Shelf;
  /** C4: where the content is read from, shown in Settings (docs/content-folder.md). */
  contentWhere?: () => ContentWhere;
  /** K2: the book inbox in iCloud Drive (docs/add-a-book.md). Only the Mac has it for now. */
  inbox?: Inbox;
};

/** Where the app's lessons come from: the live folder in iCloud Drive, or the copy inside the app. */
export type ContentWhere = { where: string; live: boolean; held: number; canPick?: boolean };

const step = z.enum(STEPS);
const Action = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("guess"), predictId: z.string(), choice: z.number().int().nonnegative() }),
  z.object({ kind: z.literal("answer"), itemId: z.string(), choice: z.union([z.number().int().nonnegative(), z.array(z.number().int().nonnegative())]) }),
  z.object({ kind: z.literal("relation"), passageId: z.string(), choice: z.string() }),
  z.object({ kind: z.literal("work"), key: z.string().regex(/^[a-z0-9-]+$/), value: z.union([z.string().max(20_000), z.number().int()]) }),
  z.object({ kind: z.literal("step"), step }),
  z.object({ kind: z.literal("explain"), text: z.string().max(20_000), checklist: z.array(z.number().int().nonnegative()) }),
  z.object({ kind: z.literal("finish") }),
  z.object({ kind: z.literal("pick"), key: z.string().regex(/^[a-z0-9-]+$/), choice: z.number().int().nonnegative() }),
  z.object({ kind: z.literal("warmup"), itemId: z.string(), choice: z.number().int().nonnegative() }),
  z.object({ kind: z.literal("verdict"), verdict: z.enum(["worked", "mixed", "did-not-work"]), note: z.string().max(2_000).optional() }),
]);
type Action = z.infer<typeof Action>;
const Write = z.object({ seq: z.number().int().nonnegative(), action: Action });
const Approval = z.object({ seq: z.number().int().nonnegative(), status: z.enum(["approved", "rejected"]), reason: z.string().max(2_000).optional() });
const Seq = z.object({ seq: z.number().int().nonnegative() });
const Part = z.string().regex(/^[a-z0-9-]+$/).max(200);
const NewHighlight = z.object({ seq: z.number().int().nonnegative(), part: Part, text: z.string().min(2).max(4_000) });
const Place = z.object({ seq: z.number().int().nonnegative(), section: Part.optional(), read: z.object({ part: Part, done: z.boolean() }).optional() });
const ManyApprovals = z.object({ seq: z.number().int().nonnegative(), status: z.enum(["approved", "rejected"]), ids: z.array(z.string()).min(1).max(200) });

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
    if (!o.inPage && !hosts.has(c.req.header("host") ?? "")) return c.text("Unknown host", 421);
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
      if (!o.inPage && (!origin || !origins.has(origin))) return c.json({ error: "writes come only from this app's own page" }, 403);
      if (!(c.req.header("content-type") ?? "").startsWith("application/json")) return c.json({ error: "send JSON" }, 415);
    }
    c.header("Cache-Control", "no-store");
    await next();
  });
  app.use("/api/*", bodyLimit({ maxSize: 256 * 1024, onError: (c) => c.json({ error: "too large" }, 413) }));

  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message, ...err.extra }, err.status);
    if (err instanceof InboxError) return c.json({ error: err.message }, err.status);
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
      typeReason: entry.typeReason,
      onPath: entry.onPath,
      stage: entry.stage,
      ...(p?.verdict ? { verdict: p.verdict } : {}),
      availability: lesson ? lessonAvailability(topic, lesson, r) : { ok: false, reason: "not-written" },
      step: p?.step ?? null,
      ...(p?.finishedOn ? { finishedOn: p.finishedOn } : {}),
    };
  };

  const numbered = (t: TopicContent, l: Lesson, r: LearnerRecord) =>
    l.sources.flatMap((sid, i) => {
      const s = t.topic.sources.find((x) => x.id === sid);
      return s ? [{ ...s, n: i + 1, status: sourceStatus(r, t.topic.id, s) }] : [];
    });

  const lessonPayload = (t: TopicContent, lesson: Lesson, r: LearnerRecord, today: string): LessonPayload => {
    const progress = r.topics[t.topic.id]?.lessons[lesson.id] ?? null;
    const shown = revealed(lesson, progress);
    const wu = warmupItems(t, lesson, r);
    if (wu && progress)
      for (const it of wu.items)
        if (`warm-${it.id}` in progress.work) {
          const all = new Map(claimsOf(wu.from).map((x) => [x.id, x]));
          shown.warmups[it.id] = { answer: answerFor(it, warmupSeed(lesson.id, it.id)), reason: it.reason, claims: withAncestors(it.reason.map((x) => ("see" in x ? x.see : x.id)), all) };
        }
    const path = t.topic.path.map((e) => ({
      lessonId: e.lessonId,
      title: e.title,
      type: e.type,
      onPath: e.onPath,
      here: e.lessonId === lesson.id,
      finished: !!r.topics[t.topic.id]?.lessons[e.lessonId]?.finishedOn,
      written: t.lessons.some((l) => l.id === e.lessonId),
    }));
    const next = progress?.finishedOn ? nextAfter(o.content(), r, t.topic.id, lesson.id, today) : undefined;
    return {
      path,
      ...(next ? { next } : {}),
      ...(wu
        ? { warmup: { fromLesson: wu.from.id, fromTitle: wu.from.title, items: wu.items.map((it) => itemView(it, warmupSeed(lesson.id, it.id))), sources: numbered(t, wu.from, r) } }
        : {}),
      seq: r.seq,
      today,
      topicTitle: t.topic.title,
      lesson: lessonView(lesson),
      sources: lesson.sources.flatMap((sid, i) => {
        const s = t.topic.sources.find((x) => x.id === sid);
        return s ? [{ ...s, n: i + 1, status: sourceStatus(r, t.topic.id, s) }] : [];
      }),
      progress,
      revealed: shown,
    };
  };

  /** S10: questions the Ask box could not answer and that are not on her list yet. */
  const unanswered = (r: LearnerRecord) =>
    o.content().flatMap((t) =>
      (r.topics[t.topic.id]?.asked ?? [])
        .filter((q) => !q.covered && !r.inbox.some((e) => e.words === q.question))
        .map((q) => ({ topicId: t.topic.id, topicTitle: t.topic.title, lessonId: q.lessonId, lessonTitle: t.lessons.find((l) => l.id === q.lessonId)?.title ?? q.lessonId, question: q.question, on: q.on })),
    );

  /** G6: a topic ends when every lesson on its path is finished, or she marks it done. */
  const topicFinished = (t: TopicContent, r: LearnerRecord) => {
    const ts = r.topics[t.topic.id];
    if (ts?.placement === "done") return true;
    const on = t.topic.path.filter((e) => e.onPath);
    return on.length > 0 && on.every((e) => !!ts?.lessons[e.lessonId]?.finishedOn);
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
        stage: topicStage({ topic, lessons, notes: new Map() }, r),
        placement: r.topics[topic.id]?.placement ?? "up-next",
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
    const ap = r.approvals[t.topic.id];
    const placement = r.topics[t.topic.id]?.placement ?? "up-next";
    const payload: TopicPayload = {
      seq: r.seq,
      topic: {
        id: t.topic.id,
        title: t.topic.title,
        summary: t.topic.summary,
        planRev: t.topic.planRev,
        decisions: t.topic.decisions,
        ...(t.topic.origin ? { origin: t.topic.origin } : {}),
      },
      stage: topicStage(t, r),
      placement,
      active: o
        .content()
        .filter((x) => x.topic.id !== t.topic.id && r.topics[x.topic.id]?.placement === "active")
        .map((x) => ({ id: x.topic.id, title: x.topic.title })),
      activeLimit: r.settings.activeLimit,
      ...(ap?.plan ? { plan: ap.plan } : {}),
      requests: ap?.requests ?? [],
      path: t.topic.path.map((e) => summary(t.topic, t.lessons.find((l) => l.id === e.lessonId), e, r)),
      sources: t.topic.sources.map((s) => {
        const a = ap?.sources[s.id];
        return { ...s, status: sourceStatus(r, t.topic.id, s), ...(a?.reason ? { reason: a.reason } : {}), ...(a ? { on: a.on } : {}) };
      }),
      // G6: at the end of a topic, the three
      ...(topicFinished(t, r) ? { suggestions: pickSuggestions(o.content(), r, o.store.today()) } : {}),
    };
    return c.json(payload);
  });

  /** A4: she accepts the plan she is looking at. A later revision comes back to her. */
  app.post("/api/topics/:topicId/plan", async (c) => {
    const { t } = find(c.req.param("topicId"));
    const b = await body(c, z.object({ seq: z.number().int().nonnegative(), planRev: z.number().int().positive() }));
    if (b.planRev !== t.topic.planRev) throw new HttpError(409, "The plan changed while you were reading it. Look at the new one.");
    const r = o.store.update((rec, today) => {
      approvalsFor(rec, t.topic.id).plan = { accepted: true, on: today, planRev: t.topic.planRev };
    }, b.seq);
    return c.json({ seq: r.seq });
  });

  /** A4: a change she asks for (type, path, a source of her own), kept in her words for the authoring job. */
  app.post("/api/topics/:topicId/requests", async (c) => {
    const { t } = find(c.req.param("topicId"));
    const b = await body(
      c,
      z.object({ seq: z.number().int().nonnegative(), kind: z.enum(["change-type", "edit-path", "add-source", "other"]), words: z.string().trim().min(1).max(2_000) }),
    );
    const r = o.store.update((rec, today) => {
      approvalsFor(rec, t.topic.id).requests.push({ on: today, kind: b.kind, words: b.words, planRev: t.topic.planRev });
    }, b.seq);
    return c.json({ seq: r.seq });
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

  /** A11: several sources of one topic decided in one tap, saved one by one in a single write. */
  app.post("/api/topics/:topicId/sources", async (c) => {
    const { t } = find(c.req.param("topicId"));
    const b = await body(c, ManyApprovals);
    const chosen = b.ids.map((id) => {
      const s = t.topic.sources.find((x) => x.id === id);
      if (!s) throw new HttpError(404, `no such source: ${id}`);
      return s;
    });
    const r = o.store.update((rec, today) => {
      const ap = approvalsFor(rec, t.topic.id);
      for (const s of chosen) {
        const prev = ap.sources[s.id];
        ap.sources[s.id] = { status: b.status, on: today, url: s.url, history: [...(prev?.history ?? []), { status: b.status, on: today }] };
      }
    }, b.seq);
    return c.json({ seq: r.seq, statuses: Object.fromEntries(chosen.map((s) => [s.id, sourceStatus(r, t.topic.id, s)])) });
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
      result = apply(rec, today, t.topic, l, b.action, warmupItems(t, l, rec));
      if (b.action.kind === "finish") afterFinish(o.content(), rec, t.topic.id);
    }, b.seq);
    return c.json({ ...lessonPayload(t, l, r, o.store.today()), result });
  });

  /* ---------------------------------------------------------------- today */

  app.get("/api/today", (c) => {
    const r = o.store.read();
    return c.json({
      seq: r.seq,
      notes: r.notes ?? [],
      trying: o.trying,
      plan: buildToday(o.content(), r, o.store.today()),
      approvals: pendingApprovals(o.content(), r).count,
    });
  });

  /** A10: every plan and source waiting on her, across all topics, in one place. */
  app.get("/api/approvals", (c) => {
    const r = o.store.read();
    return c.json({ seq: r.seq, ...pendingApprovals(o.content(), r) });
  });

  /** T5: skip today's lesson, or swap it for the other topic's. Both last for today only. */
  app.post("/api/today/lesson", async (c) => {
    const b = await body(c, z.object({ seq: z.number().int().nonnegative(), action: z.enum(["skip", "swap", "undo"]) }));
    const r = o.store.update((rec, today) => {
      const mark = rec.days[today] ?? { reviewed: 0, stepsDone: 0 };
      const choice = pickLesson(o.content(), rec, today);
      if (b.action === "undo") {
        delete mark.skipped;
        delete mark.swappedTo;
      } else if (!choice.lesson) throw new HttpError(409, "There is no lesson today to change.");
      else if (b.action === "skip") mark.skipped = [...new Set([...(mark.skipped ?? []), choice.lesson.lessonId])];
      else {
        if (!choice.alternative) throw new HttpError(409, "The other topic has no lesson ready to swap in.");
        mark.swappedTo = choice.alternative.lessonId;
      }
      rec.days[today] = mark;
    }, b.seq);
    return c.json({ seq: r.seq, plan: buildToday(o.content(), r, o.store.today()) });
  });

  /** T4: activate, pause or park a topic. At most the active limit are active at once. */
  app.post("/api/topics/:topicId/placement", async (c) => {
    const { t } = find(c.req.param("topicId"));
    const b = await body(c, z.object({ seq: z.number().int().nonnegative(), placement: z.enum(["active", "paused", "up-next"]), pause: z.string().optional() }));
    const r = o.store.update((rec) => {
      // A6: she may pause an active topic to make room, in the same write
      if (b.pause && b.placement === "active") {
        const other = rec.topics[b.pause];
        if (!other || other.placement !== "active") throw new HttpError(400, "That topic is not active.");
        other.placement = "paused";
        if (rec.nextTopic === b.pause) delete rec.nextTopic;
      }
      const ts = topicState(rec, t.topic.id);
      if (b.placement === "active" && ts.placement !== "active") {
        const active = Object.values(rec.topics).filter((x) => x.placement === "active").length;
        if (active >= rec.settings.activeLimit) throw new HttpError(409, `${active} topics are already active. Pause one first, or put this one in Up next.`);
      }
      ts.placement = b.placement;
      if (b.placement !== "active" && rec.nextTopic === t.topic.id) delete rec.nextTopic;
    }, b.seq);
    return c.json({ seq: r.seq, placement: r.topics[t.topic.id]!.placement });
  });

  app.post("/api/inbox", async (c) => {
    const b = await body(
      c,
      z.object({ seq: z.number().int().nonnegative(), words: z.string().trim().min(1).max(2_000), from: z.enum(["today", "add", "ask"]).optional(), lessonId: z.string().optional() }),
    );
    const r = o.store.update((rec, today) => {
      if (b.from === "ask") {
        // S10: only a question the Ask box could not answer, as she asked it
        const asked = Object.values(rec.topics).some((ts) => ts.asked.some((q) => !q.covered && q.question === b.words && q.lessonId === b.lessonId));
        if (!asked) throw new HttpError(400, "That is not a question Ask could not answer.");
        if (rec.inbox.some((e) => e.from === "ask" && e.words === b.words)) throw new HttpError(409, "That question is already on your list.");
      }
      // T8: kept exactly as she typed it, and not started
      rec.inbox.push({
        id: `in-${rec.seq + 1}-${rec.inbox.length + 1}`,
        on: today,
        words: b.words,
        from: b.from ?? "today",
        ...(b.from === "ask" && b.lessonId ? { lessonId: b.lessonId } : {}),
        status: "waiting",
      });
    }, b.seq);
    return c.json({ seq: r.seq, inbox: r.inbox });
  });

  app.get("/api/inbox", (c) => {
    const r = o.store.read();
    return c.json({ seq: r.seq, inbox: r.inbox, unanswered: unanswered(r) });
  });

  /** She takes something off her list, or puts it back. Nothing is deleted. */
  app.post("/api/inbox/:id", async (c) => {
    const b = await body(c, z.object({ seq: z.number().int().nonnegative(), status: z.enum(["waiting", "declined"]) }));
    const r = o.store.update((rec) => {
      const e = rec.inbox.find((x) => x.id === c.req.param("id"));
      if (!e) throw new HttpError(404, "no such entry");
      if (e.status === "planned") throw new HttpError(409, "This one is already a topic.");
      e.status = b.status;
    }, b.seq);
    return c.json({ seq: r.seq, inbox: r.inbox, unanswered: unanswered(r) });
  });

  /* ----------------------------------------------------------- what next */

  const suggestionsPayload = (r: LearnerRecord): SuggestionsPayload => {
    const today = o.store.today();
    return {
      seq: r.seq,
      today,
      suggestions: pickSuggestions(o.content(), r, today),
      own: r.inbox.filter((e) => e.status === "waiting"),
      verdicts: [...latestVerdicts(o.content(), r)].map(([type, v]) => ({ type, verdict: v.verdict, title: v.title })),
    };
  };

  app.get("/api/suggestions", (c) => c.json(suggestionsPayload(o.store.read())));

  /**
   * G3, G4: add to Up next, not now, or not interested. Adding puts it on her list in its own
   * words, where it waits for a plan like any request of hers. Nothing starts.
   */
  app.post("/api/suggestions/:id", async (c) => {
    const id = decodeURIComponent(c.req.param("id"));
    const b = await body(c, z.object({ seq: z.number().int().nonnegative(), action: z.enum(["add", "not-now", "not-interested"]) }));
    const r = o.store.update((rec, today) => {
      const s = allSuggestions(o.content(), rec).find((x) => x.id === id);
      if (!s || s.kind === "next-on-path") throw new HttpError(404, "There is no such suggestion.");
      if (b.action === "add") {
        if (rec.suggestions[id]?.status === "added") throw new HttpError(409, "It is already on your list.");
        rec.inbox.push({
          id: `in-${rec.seq + 1}-${rec.inbox.length + 1}`,
          on: today,
          words: s.title,
          from: "suggestion",
          ...(s.lessonId ? { lessonId: s.lessonId } : {}),
          status: "waiting",
        });
      }
      rec.suggestions[id] = { status: b.action === "add" ? "added" : b.action === "not-now" ? "not-now" : "declined", on: today };
    }, b.seq);
    return c.json(suggestionsPayload(r));
  });

  /* -------------------------------------------------------------- settings */

  app.get("/api/settings", (c) => {
    const r = o.store.read();
    return c.json({ seq: r.seq, settings: r.settings, ...(o.contentWhere ? { content: o.contentWhere() } : {}) });
  });

  app.put("/api/settings", async (c) => {
    const b = await body(
      c,
      z.object({ seq: z.number().int().nonnegative(), budgetMinutes: z.number().int().min(5).max(240), reviewCap: z.number().int().min(1).max(50) }),
    );
    const r = o.store.update((rec) => {
      rec.settings.budgetMinutes = b.budgetMinutes;
      rec.settings.reviewCap = b.reviewCap;
    }, b.seq);
    return c.json({ seq: r.seq, settings: r.settings });
  });

  /* ---------------------------------------------------------------- review */

  const lessonClaims = (lesson: Lesson) => new Map<string, Claim>(claimsOf(lesson).map((x) => [x.id, x]));
  const refIds = (reason: ClaimOrRef[]) => reason.map((x) => ("see" in x ? x.see : x.id));

  app.get("/api/review/session", (c) => {
    const r = o.store.read();
    const today = o.store.today();
    const set = o.content();
    const homes = itemHomes(set);
    const session = pickSession(r, homes, today, r.settings.reviewCap);
    const cards: ReviewCard[] = session.picks.map((p) => {
      const home = homes.get(`${p.topicId}/${p.itemId}`)!;
      const t = set.find((x) => x.topic.id === p.topicId)!;
      const lesson = home.lesson;
      const item = itemView(home.item, reviewSeed(p.itemId, p.entry));
      const explain = item.form === "explain";
      const recall = item.form === "recall";
      return {
        topicId: p.topicId,
        topicTitle: t.topic.title,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        lessonType: lesson.type,
        item,
        due: p.entry.due,
        sources: lesson.sources.flatMap((sid, i) => {
          const s = t.topic.sources.find((x) => x.id === sid);
          return s ? [{ ...s, n: i + 1, status: sourceStatus(r, t.topic.id, s) }] : [];
        }),
        ...(explain
          ? { keyPoints: lesson.explain.keyPoints, firstExplanation: r.topics[p.topicId]?.lessons[lesson.id]?.explanation ?? "" }
          : {}),
        claims: explain ? withAncestors(lesson.explain.keyPoints, lessonClaims(lesson)) : recall ? withAncestors(refIds(item.reason), lessonClaims(lesson)) : [],
      };
    });
    const payload: ReviewSessionPayload = { seq: r.seq, today, cards, moreWaiting: session.moreWaiting, ...(o.trying ? { trying: o.trying } : {}) };
    return c.json(payload);
  });

  app.post("/api/review/answer", async (c) => {
    const b = await body(
      c,
      z.object({
        seq: z.number().int().nonnegative(),
        topicId: z.string(),
        itemId: z.string(),
        choice: z.union([z.number().int().nonnegative(), z.array(z.number().int().nonnegative())]).optional(),
        mark: z.enum(["got", "partly", "missed"]).optional(),
      }),
    );
    const home = itemHomes(o.content()).get(`${b.topicId}/${b.itemId}`);
    if (!home) throw new HttpError(404, "no such review item");
    const it = home.item;
    let result: "got" | "partly" | "missed" = "missed";
    const marked = it.form === "explain" || it.form === "recall";
    if (marked) {
      // R6: she marks herself; nothing reads or grades her writing
      if (!b.mark) throw new HttpError(400, "mark it got, partly or missed");
      result = b.mark;
    } else if (b.choice === undefined) throw new HttpError(400, "send her answer");
    let saved: ReviewAnswerPayload["nextDue"] = "";
    let streak = 0;
    let answer: number | number[] | null = it.answer;
    const r = o.store.update((rec, today) => {
      const e = rec.topics[b.topicId]?.review[b.itemId];
      if (!e || e.retired) throw new HttpError(404, "this item is not in review");
      if (e.due > today) throw new HttpError(409, "this item is not due yet");
      if (!marked) {
        // an exercise is graded against the problem she was shown, which comes from the entry before this answer
        answer = answerFor(it, reviewSeed(b.itemId, e));
        result = isCorrect(answer, b.choice!) ? "got" : "missed";
      }
      // an item whose question or answer changed starts again (spec: "Content model")
      const fp = fingerprint(it);
      const base = e.fingerprint === fp ? e : { ...e, fingerprint: fp, stage: 0 as const, missStreak: 0 };
      const next = reschedule(base, result, today);
      rec.topics[b.topicId]!.review[b.itemId] = next;
      markDay(rec, today, "reviewed");
      saved = next.due;
      streak = next.missStreak;
    }, b.seq);
    const payload: ReviewAnswerPayload = {
      seq: r.seq,
      result,
      ...(marked ? {} : { answer }),
      reason: it.reason,
      claims: withAncestors(refIds(it.reason), lessonClaims(home.lesson)),
      nextDue: saved,
      missStreak: streak,
    };
    return c.json(payload);
  });

  app.post("/api/review/retire", async (c) => {
    const b = await body(c, z.object({ seq: z.number().int().nonnegative(), topicId: z.string(), itemId: z.string(), retired: z.boolean() }));
    const r = o.store.update((rec) => {
      const e = rec.topics[b.topicId]?.review[b.itemId];
      if (!e) throw new HttpError(404, "this item is not in review");
      if (b.retired) e.retired = true;
      else delete e.retired;
    }, b.seq);
    return c.json({ seq: r.seq });
  });

  /** R9, R10: what returns on which day for the next 60 days, and the items she keeps missing. */
  app.get("/api/review/calendar", (c) => {
    const set = o.content();
    const titles = new Map(set.map((t) => [t.topic.id, t.topic.title]));
    return c.json(reviewCalendar(o.store.read(), itemHomes(set), titles, o.store.today()));
  });

  /* ------------------------------------------------------------------- ask */

  app.post("/api/ask", async (c) => {
    const b = await body(c, z.object({ topicId: z.string(), lessonId: z.string(), question: z.string().trim().min(1).max(2_000) }));
    const { t, lesson } = find(b.topicId, b.lessonId);
    gate(t.topic, lesson!, o.store.read());
    const tutor = o.tutor ?? new NotConnected();
    if (tutor.name === "not-connected") return c.json({ status: "not-connected" });
    let reply;
    try {
      reply = await tutor.answer(lessonMaterial(t, lesson!), b.question);
    } catch (e) {
      console.error(`Ask failed: ${(e as Error).message}`);
      return c.json({ status: "unavailable" });
    }
    const { kept, dropped } = checkReply(t, lesson!, reply);
    const covered = kept.length > 0;
    // the question is kept with whether the sources covered it; uncovered ones feed suggestions (S10)
    const saved = o.store.update((rec, today) => {
      topicState(rec, t.topic.id).asked.push({ on: today, lessonId: lesson!.id, question: b.question, covered });
    });
    const nums = new Map(lesson!.sources.map((sid, i) => [sid, i + 1]));
    return c.json({ seq: saved.seq, status: covered ? "answered" : "not-covered", parts: kept.map((p) => ({ ...p, n: nums.get(p.sourceId) })), dropped });
  });

  /* ------------------------------------------------------------ add a book */
  // docs/add-a-book.md. The book files and its request live in the inbox folder, not in her record.

  app.get("/api/books-inbox", (c) => {
    if (!o.inbox) return c.json({ canAdd: false, where: "", loose: [], books: [] } satisfies AddBookPayload);
    return c.json(o.inbox.list());
  });

  app.post("/api/books-inbox", async (c) => {
    if (!o.inbox) throw new HttpError(409, "Add a book works in the Learning Studio app on your Mac.");
    const b = await body(
      c,
      z.object({
        title: z.string().trim().min(1).max(200),
        kind: z.enum(["nonfiction", "fiction"]),
        output: z.enum(["summary", "course", "both"]).optional(),
        from: z.enum(["files", "libby"]),
        pick: z.array(z.string().min(1).max(300)).max(20).optional(),
        main: z.string().min(1).max(300).optional(),
      }),
    );
    const book = o.inbox.add(b, o.store.today());
    return c.json({ book, ...o.inbox.list() });
  });

  app.post("/api/books-inbox/:id/:action", async (c) => {
    if (!o.inbox) throw new HttpError(409, "Add a book works in the Learning Studio app on your Mac.");
    const id = c.req.param("id");
    const action = c.req.param("action");
    if (action === "main") {
      const b = await body(c, z.object({ main: z.string().min(1).max(300) }));
      o.inbox.setMain(id, b.main);
    } else if (action === "start") o.inbox.start(id);
    else if (action === "stop") o.inbox.stop(id);
    else throw new HttpError(404, "no such action");
    return c.json(o.inbox.list());
  });

  /* ------------------------------------------------------------- library */
  // Her book summaries, read from the vault's Books folder (docs/library.md). Read only: the
  // vault is never written. Where she is in each book is kept in her record (V4).

  const shelf = () => o.library?.() ?? { found: false, where: "", files: [] };

  app.get("/api/library", (c) => {
    const r = o.store.read();
    const s = shelf();
    const books = shelfBooks(s).map((b) => {
      const place = r.library?.[b.id];
      return { ...meta(b), chapters: b.sections.reduce((n, x) => n + x.parts.length, 0), ...(place ? { place, at: placeTitle(b, place.section) } : {}) };
    });
    const payload: LibraryPayload = { seq: r.seq, today: o.store.today(), found: s.found, where: s.where, books };
    return c.json(payload);
  });

  const findBook = (bookId: string) => {
    const b = shelfBooks(shelf()).find((x) => x.id === bookId);
    if (!b) throw new HttpError(404, "That summary is not in your Books folder any more.");
    return b;
  };

  app.get("/api/library/:bookId", (c) => {
    const b = findBook(c.req.param("bookId"));
    const r = o.store.read();
    const payload: BookPayload = { seq: r.seq, book: b, ...(r.library?.[b.id] ? { place: r.library[b.id] } : {}) };
    return c.json(payload);
  });

  app.post("/api/library/:bookId/place", async (c) => {
    const b = findBook(c.req.param("bookId"));
    const { seq, section, read } = await body(c, Place);
    const ids = new Set(b.sections.flatMap((s) => [s.id, ...s.parts.map((p) => p.id)]));
    if (section && !ids.has(section)) throw new HttpError(400, "no such part of this summary");
    if (read && !ids.has(read.part)) throw new HttpError(400, "no such part of this summary");
    const saved = o.store.update((rec, today) => {
      const lib = (rec.library ??= {});
      const p = lib[b.id] ?? { opened: today };
      p.opened = today;
      if (section) p.section = section;
      if (read) {
        const set = new Set(p.read ?? []);
        if (read.done) set.add(read.part);
        else set.delete(read.part);
        p.read = [...set];
      }
      lib[b.id] = p;
    }, seq);
    return c.json({ seq: saved.seq, place: saved.library![b.id] });
  });

  // V6: she selects text in a summary to remember it. Kept in her record, never in the vault.
  app.post("/api/library/:bookId/highlights", async (c) => {
    const b = findBook(c.req.param("bookId"));
    const { seq, part, text } = await body(c, NewHighlight);
    const where = partText(b, part);
    if (where === undefined) throw new HttpError(400, "no such part of this summary");
    const words = text.replace(/\s+/g, " ").trim();
    if (!squash(where).includes(squash(words))) throw new HttpError(400, "That text is not in this part of the summary.");
    const saved = o.store.update((rec, today) => {
      const lib = (rec.library ??= {});
      const p = lib[b.id] ?? { opened: today };
      const list = (p.highlights ??= []);
      if (!list.some((h) => h.part === part && squash(h.text) === squash(words))) {
        const n = list.reduce((m, h) => Math.max(m, Number(h.id.replace(/^h/, "")) || 0), 0) + 1;
        list.push({ id: `h${n}`, part, text: words, on: today });
      }
      lib[b.id] = p;
    }, seq);
    return c.json({ seq: saved.seq, place: saved.library![b.id] });
  });

  app.post("/api/library/:bookId/highlights/:hid/remove", async (c) => {
    const b = findBook(c.req.param("bookId"));
    const { seq } = await body(c, Seq);
    const hid = c.req.param("hid");
    const saved = o.store.update((rec) => {
      const p = rec.library?.[b.id];
      if (!p?.highlights?.some((h) => h.id === hid)) throw new HttpError(404, "no such highlight");
      p.highlights = p.highlights.filter((h) => h.id !== hid);
    }, seq);
    return c.json({ seq: saved.seq, place: saved.library![b.id] });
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
export function apply(rec: LearnerRecord, today: string, topic: Topic, l: Lesson, a: Action, warmup?: { items: ReviewItem[] } | null): Record<string, unknown> {
  const p = progressFor(rec, today, topic.id, l);
  if (p.finishedOn && a.kind !== "step" && a.kind !== "verdict") throw new HttpError(409, "This lesson is finished; its answers are saved.");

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
      const answer = answerFor(it, lessonSeed(l.id, it.id));
      if (it.form === "exercise" && typeof a.choice !== "number") throw new HttpError(400, "an exercise takes one number");
      // a recall item is marked by her: 0 got it, 1 partly, 2 missed it
      if (it.form === "recall" && (typeof a.choice !== "number" || a.choice > 2)) throw new HttpError(400, "mark it got, partly or missed");
      const correct = it.form === "recall" ? a.choice === 0 : isCorrect(answer, a.choice);
      if (!(it.id in p.answers)) p.answers[it.id] = { choice: a.choice, correct };
      return { correct: p.answers[it.id]!.correct, answer };
    }
    case "relation": {
      const ps = deskPassages(l).find((x) => x.id === a.passageId);
      if (!ps) throw new HttpError(400, "no such passage");
      const key = `rel-${ps.id}`;
      if (!(key in p.work)) p.work[key] = a.choice;
      return { correct: p.work[key] === ps.relation, answer: ps.relation };
    }
    case "work": {
      // picks and warm-ups reveal an answer, so they are saved only through their own actions
      if (pickKeys(l).has(a.key) || /^(rel|warm)-/.test(a.key)) throw new HttpError(400, "use the pick action for this");
      p.work[a.key] = a.value;
      return {};
    }
    case "pick": {
      const keys = pickKeys(l);
      if (!keys.has(a.key)) throw new HttpError(400, "no such choice in this lesson");
      if (!(a.key in p.work)) p.work[a.key] = a.choice; // the first pick is the one kept
      const answer = keys.get(a.key) ?? null;
      return { answer, correct: answer === null ? null : p.work[a.key] === answer };
    }
    case "warmup": {
      const wu = warmup?.items.find((x) => x.id === a.itemId);
      if (!wu) throw new HttpError(400, "no such warm-up");
      const key = `warm-${wu.id}`;
      if (!(key in p.work)) p.work[key] = a.choice;
      const answer = answerFor(wu, warmupSeed(l.id, wu.id));
      return { answer, correct: isCorrect(answer, p.work[key] as number) };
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
    case "verdict": {
      // A8: one tap after the lesson, with an optional note in her words; she can change it later
      if (stepIndex(p.reached) < stepIndex("record")) throw new HttpError(400, "give a verdict at the end of the lesson");
      p.verdict = a.verdict;
      if (a.note?.trim()) p.verdictNote = a.note.trim();
      else delete p.verdictNote;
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

