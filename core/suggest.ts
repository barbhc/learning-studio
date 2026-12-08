import type { TopicContent } from "./check.ts";
import { addDays } from "./dates.ts";
import { lessonAvailability, sourceStatus } from "./gate.ts";
import type { LearnerRecord } from "./record.ts";
import type { LessonType } from "./schemas.ts";

/**
 * Suggestions (spec: "Suggestions"; G1 to G7). Picked by a pure function from the content and her
 * record. The reason line is a fixed template filled with titles and her own words, never free
 * text, so a suggestion cannot state a fact about its subject.
 */
export type SuggestionKind = "next-on-path" | "deep-dive" | "asked" | "source-mention" | "same-shape";
export type SuggestionStage = "idea" | "sources-found" | "approved" | "ready"; // G5

export type Suggestion = {
  id: string; // kind plus target, joined by "--", so a dismissal sticks (and it is a valid record key)
  kind: SuggestionKind;
  title: string;
  reason: string; // G1, one line
  type?: LessonType; // G1: absent until a plan proposes one
  sizeLessons?: number; // G1: rough
  stage: SuggestionStage;
  topicId?: string;
  lessonId?: string;
  question?: string;
};

const TYPE: Record<string, string> = { mechanism: "Mechanism", story: "Story", literature: "Literature", skill: "Skill", chapter: "Book chapter" };
const NOT_NOW_DAYS = 14;
const key = (...parts: string[]) => parts.join("--");
/** "the Bible story path", "the San Francisco wastewater path": a title that already says path keeps it once. */
const pathOf = (title: string) => (/\bpath$/i.test(title) ? title : `${title} path`);

/** G7: her latest verdict on a lesson of each type. */
export function latestVerdicts(set: TopicContent[], record: LearnerRecord): Map<LessonType, { verdict: string; title: string; on: string }> {
  const out = new Map<LessonType, { verdict: string; title: string; on: string }>();
  for (const t of set)
    for (const l of t.lessons) {
      const p = record.topics[t.topic.id]?.lessons[l.id];
      if (!p?.verdict || !p.finishedOn) continue;
      const prev = out.get(l.type);
      if (!prev || prev.on <= p.finishedOn) out.set(l.type, { verdict: p.verdict, title: l.title, on: p.finishedOn });
    }
  return out;
}

/**
 * G5: a lesson not yet written is only an idea, because nobody has found sources for it. A written
 * one has its sources: approved when she approved every one of them, ready when it opens.
 */
function stageOf(t: TopicContent, lessonId: string, record: LearnerRecord): SuggestionStage {
  const l = t.lessons.find((x) => x.id === lessonId);
  const e = t.topic.path.find((x) => x.lessonId === lessonId);
  if (!l || !e || e.stage !== "ready") return "idea";
  if (lessonAvailability(t.topic, l, record).ok) return "ready";
  const approved = l.sources.every((sid) => {
    const s = t.topic.sources.find((x) => x.id === sid);
    return !!s && sourceStatus(record, t.topic.id, s) === "approved";
  });
  return approved ? "approved" : "sources-found";
}

/** Every candidate, before dismissals and the cap. */
export function allSuggestions(set: TopicContent[], record: LearnerRecord): Suggestion[] {
  const out: Suggestion[] = [];
  const verdicts = latestVerdicts(set, record);
  for (const t of set) {
    const ts = record.topics[t.topic.id];
    const placement = ts?.placement ?? "up-next";
    const done = (id: string) => !!ts?.lessons[id];

    // next on an active path: the first on-path lesson she has not started
    if (placement === "active") {
      const next = t.topic.path.find((e) => e.onPath && !done(e.lessonId));
      if (next)
        out.push({
          id: key("next-on-path", t.topic.id, next.lessonId),
          kind: "next-on-path",
          title: next.title,
          reason: `Next on the ${pathOf(t.topic.title)}.`,
          type: next.type,
          sizeLessons: 1,
          stage: stageOf(t, next.lessonId, record),
          topicId: t.topic.id,
          lessonId: next.lessonId,
        });
    }
    // deep dives she has not started, in topics she has not turned down
    if (placement !== "declined")
      for (const e of t.topic.path.filter((x) => !x.onPath && !done(x.lessonId)))
        out.push({
          id: key("deep-dive", t.topic.id, e.lessonId),
          kind: "deep-dive",
          title: e.title,
          reason: `A deep dive off the ${pathOf(t.topic.title)}.`,
          type: e.type,
          sizeLessons: 1,
          stage: stageOf(t, e.lessonId, record),
          topicId: t.topic.id,
          lessonId: e.lessonId,
        });
    // questions the Ask box could not answer, in her words
    for (const q of ts?.asked ?? []) {
      if (q.covered || record.inbox.some((i) => i.words === q.question)) continue;
      const lesson = t.lessons.find((l) => l.id === q.lessonId);
      out.push({
        id: key("asked", t.topic.id, q.lessonId, q.on, String(q.question.length)),
        kind: "asked",
        title: q.question,
        reason: `You asked this in ${lesson ? `“${lesson.title}”` : "a lesson"}, and its sources did not cover it.`,
        stage: "idea",
        topicId: t.topic.id,
        lessonId: q.lessonId,
        question: q.question,
      });
    }
    // ideas the authoring job wrote, each naming what it came from
    for (const i of t.ideas ?? []) {
      if (i.kind === "same-shape") {
        const v = verdicts.get(i.type);
        if (v?.verdict !== "worked") continue; // G7: only a shape she said worked
        out.push({
          id: key("same-shape", t.topic.id, i.id),
          kind: "same-shape",
          title: i.title,
          reason: `You said the ${TYPE[i.type]} lesson “${v.title}” worked; this would be another ${TYPE[i.type]} lesson.`,
          type: i.type,
          sizeLessons: i.sizeLessons,
          stage: i.stage,
          topicId: t.topic.id,
        });
      } else {
        const s = t.topic.sources.find((x) => x.id === i.because.sourceId);
        out.push({
          id: key("source-mention", t.topic.id, i.id),
          kind: "source-mention",
          title: i.title,
          reason: s
            ? `${s.publisher}’s “${s.title}” mentions it, and no lesson covers it yet.`
            : "One of the sources mentions it, and no lesson covers it yet.",
          type: i.type,
          sizeLessons: i.sizeLessons,
          stage: i.stage,
          topicId: t.topic.id,
        });
      }
    }
  }
  return out;
}

const PICK_ORDER: SuggestionKind[] = ["asked", "deep-dive", "same-shape", "source-mention"];

/** What she has set aside: not interested for good, not now for 14 days, or already added. */
export function hidden(record: LearnerRecord, id: string, today: string): boolean {
  const s = record.suggestions[id];
  if (!s) return false;
  if (s.status === "not-now") return addDays(s.on, NOT_NOW_DAYS) > today;
  return true;
}

/**
 * G2: at most three, one from each kind in turn (asked, deep dive, same shape, source mention),
 * then filled from the same order. G7: a kind she rated well leads, and its reason says so.
 */
export function pickSuggestions(set: TopicContent[], record: LearnerRecord, today: string, cap = 3): Suggestion[] {
  // anything already on her list, in the same words, is shown there instead
  const listed = new Set(record.inbox.filter((i) => i.status !== "declined").map((i) => i.words.trim().toLowerCase()));
  const pool = allSuggestions(set, record).filter(
    (s) => s.kind !== "next-on-path" && !hidden(record, s.id, today) && !listed.has(s.title.trim().toLowerCase()),
  );
  const verdicts = latestVerdicts(set, record);
  const liked = (s: Suggestion) => (s.type && verdicts.get(s.type)?.verdict === "worked" ? 0 : 1);
  const byKind = PICK_ORDER.map((k) => pool.filter((s) => s.kind === k).sort((a, b) => liked(a) - liked(b)));
  const out: Suggestion[] = [];
  for (const list of byKind) if (list.length && out.length < cap) out.push(list.shift()!);
  for (const list of byKind) while (list.length && out.length < cap) out.push(list.shift()!);
  return out.map((s) => (liked(s) === 0 && s.kind !== "same-shape" ? { ...s, reason: `${s.reason} You said ${TYPE[s.type!]} lessons work for you.` } : s));
}

/** G6: the one suggestion at the end of a lesson: what comes next on its path, if anything. */
export function nextAfter(set: TopicContent[], record: LearnerRecord, topicId: string, lessonId: string, today: string): Suggestion | undefined {
  const t = set.find((x) => x.topic.id === topicId);
  if (!t) return undefined;
  const ts = record.topics[topicId];
  const at = t.topic.path.findIndex((e) => e.lessonId === lessonId);
  const next = t.topic.path.slice(at + 1).find((e) => e.onPath && !ts?.lessons[e.lessonId]);
  if (next)
    return {
      id: key("next-on-path", topicId, next.lessonId),
      kind: "next-on-path",
      title: next.title,
      reason: `Next on the ${pathOf(t.topic.title)}.`,
      type: next.type,
      sizeLessons: 1,
      stage: stageOf(t, next.lessonId, record),
      topicId,
      lessonId: next.lessonId,
    };
  return pickSuggestions(set, record, today, 1)[0];
}
