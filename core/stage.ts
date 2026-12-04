import type { TopicContent } from "./check.ts";
import { lessonAvailability, planAccepted, sourceStatus, type SourceStatus } from "./gate.ts";
import type { LearnerRecord } from "./record.ts";

/**
 * Where a topic stands in Adding a topic (spec: "Adding a topic"). Never stored: worked out from
 * the topic file and her record, so the two cannot disagree. A request that is not yet a topic is
 * an inbox entry, shown as "on your list".
 */
export type TopicStage =
  | { stage: "failed"; step: string; on: string; error?: string }
  | { stage: "plan"; lapsed: boolean } // check the plan
  | { stage: "sources"; waiting: number } // approve the sources
  | { stage: "writing" } // lesson 1 is being written
  | { stage: "new-source"; lessonId: string; waiting: number } // a later lesson waits on a new source
  | { stage: "ready" };

export function topicStage(t: TopicContent, record: LearnerRecord): TopicStage {
  const { topic } = t;
  if (topic.lastAttempt && !topic.lastAttempt.ok)
    return { stage: "failed", step: topic.lastAttempt.step, on: topic.lastAttempt.on, ...(topic.lastAttempt.error ? { error: topic.lastAttempt.error } : {}) };
  if (!planAccepted(topic, record)) return { stage: "plan", lapsed: !!record.approvals[topic.id]?.plan };

  const status = (id: string): SourceStatus => sourceStatus(record, topic.id, topic.sources.find((s) => s.id === id)!);
  const undecided = topic.sources.filter((s) => {
    const st = sourceStatus(record, topic.id, s);
    return st === "proposed" || st === "lapsed";
  });
  const ready = topic.path.flatMap((e) => {
    const l = t.lessons.find((x) => x.id === e.lessonId);
    return l && e.stage === "ready" ? [l] : [];
  });
  const open = ready.filter((l) => lessonAvailability(topic, l, record).ok);
  if (!open.length && undecided.length) return { stage: "sources", waiting: undecided.length };
  if (!ready.length) return { stage: "writing" };
  // A2: a later lesson that cites a source she has not approved waits on that source alone
  const held = ready.find((l) => !lessonAvailability(topic, l, record).ok && l.sources.some((s) => status(s) !== "approved"));
  if (held && open.length) return { stage: "new-source", lessonId: held.id, waiting: held.sources.filter((s) => status(s) !== "approved").length };
  if (!open.length) return { stage: "sources", waiting: undecided.length };
  return { stage: "ready" };
}

/** A7: lessons written ahead of her on a topic's path, not yet finished. */
export function writtenAhead(t: TopicContent, record: LearnerRecord): string[] {
  const done = record.topics[t.topic.id]?.lessons ?? {};
  return t.topic.path.filter((e) => e.onPath && e.stage === "ready" && !done[e.lessonId]?.finishedOn && !done[e.lessonId]).map((e) => e.lessonId);
}
