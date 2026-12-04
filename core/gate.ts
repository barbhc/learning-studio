import type { LearnerRecord } from "./record.ts";
import type { Lesson, Source, Topic } from "./schemas.ts";

export type SourceStatus = "approved" | "rejected" | "proposed" | "lapsed";

/** A source's status in her record. An approval lapses when the source's address has changed since. */
export function sourceStatus(record: LearnerRecord, topicId: string, source: Source): SourceStatus {
  const a = record.approvals[topicId]?.sources[source.id];
  if (!a) return "proposed";
  if (a.url !== source.url) return "lapsed";
  return a.status;
}

export type Availability =
  | { ok: true }
  | { ok: false; reason: "not-ready" }
  | { ok: false; reason: "sources"; waiting: { source: Source; status: SourceStatus }[] }
  | { ok: false; reason: "plan" };

/**
 * A1, T7: a lesson is offered only when it is written (stage ready) and every source it cites is
 * approved in her record, at the address she approved. Checked on every load, against the record itself.
 */
export function lessonAvailability(topic: Topic, lesson: Lesson, record: LearnerRecord): Availability {
  const entry = topic.path.find((p) => p.lessonId === lesson.id);
  if (!entry || entry.stage !== "ready" || lesson.type === "skill") return { ok: false, reason: "not-ready" };
  if (!planAccepted(topic, record)) return { ok: false, reason: "plan" };
  const waiting: { source: Source; status: SourceStatus }[] = [];
  for (const sid of lesson.sources) {
    const s = topic.sources.find((x) => x.id === sid);
    if (!s) return { ok: false, reason: "not-ready" };
    const status = sourceStatus(record, topic.id, s);
    if (status !== "approved") waiting.push({ source: s, status });
  }
  return waiting.length ? { ok: false, reason: "sources", waiting } : { ok: true };
}

/**
 * A4: a topic added through the app carries her words, and nothing in it opens until she accepts
 * its plan. An acceptance names the plan revision she saw, so a changed plan comes back to her.
 * Topics seeded from the prototypes had their plans agreed in chat and need no acceptance.
 */
export function planAccepted(topic: Topic, record: LearnerRecord): boolean {
  const plan = record.approvals[topic.id]?.plan;
  if (!topic.origin && !plan) return true;
  return !!plan && plan.accepted && plan.planRev === topic.planRev;
}
