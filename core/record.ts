import { z } from "zod";
import { day, hash, id, label, timezone, url, words } from "./text.ts";

/**
 * Barb's record: one JSON file, written only by the server (see server/store.ts).
 * Everything she has done and decided lives here, so one write saves a whole action.
 */
export const RECORD_VERSION = 1;

import { STEPS } from "./steps.ts";
export { STEPS, type Step } from "./steps.ts";

export const Answer = z.object({ choice: z.union([z.number().int(), z.array(z.number().int())]), correct: z.boolean() });

export const LessonProgress = z.object({
  rev: z.number().int().positive(),
  step: z.enum(STEPS),
  reached: z.enum(STEPS), // the furthest step she has opened
  startedOn: day(),
  finishedOn: day().optional(),
  guesses: z.record(id(), z.number().int()), // S1: predict id -> option picked
  answers: z.record(id(), Answer), // review item id -> her answer
  work: z.record(id(), z.union([words(), z.number().int()])), // her own words and picks inside a step
  explanation: words().optional(),
  checklist: z.array(z.number().int()).optional(), // which explain checklist lines she ticked
  verdict: z.enum(["worked", "mixed", "did-not-work"]).optional(), // A8
  verdictNote: words().optional(),
});
export type LessonProgress = z.infer<typeof LessonProgress>;

export const ReviewEntry = z.object({
  lessonId: id(),
  createdOn: day(), // the day the lesson was finished (S8)
  fingerprint: hash(), // of the item as it was when scheduled
  stage: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]), // index into [2, 7, 21, 60]
  due: day(),
  missStreak: z.number().int().nonnegative(),
  retired: z.boolean().optional(), // R11
  history: z.array(z.object({ on: day(), result: z.enum(["got", "partly", "missed"]), fingerprint: hash() })),
});
export type ReviewEntry = z.infer<typeof ReviewEntry>;

export const TopicState = z.object({
  placement: z.enum(["active", "up-next", "paused", "done", "declined"]),
  order: z.number().int(),
  lessons: z.record(id(), LessonProgress),
  review: z.record(id(), ReviewEntry), // keyed by review item id
  asked: z.array(z.object({ on: day(), lessonId: id(), question: words(), covered: z.boolean() })),
});
export type TopicState = z.infer<typeof TopicState>;

export const DayMark = z.object({
  reviewed: z.number().int().nonnegative(),
  stepsDone: z.number().int().nonnegative(),
  skipped: z.array(id()).optional(), // T5, phase 3
  swappedTo: id().optional(), // T5, phase 3
});
export type DayMark = z.infer<typeof DayMark>;

export const SourceApproval = z.object({
  status: z.enum(["approved", "rejected"]),
  on: day(),
  url: url(), // the address she approved; a changed address lapses the approval
  reason: words().optional(), // her words, when she rejects one
  history: z.array(z.object({ status: z.enum(["approved", "rejected"]), on: day() })),
});
export type SourceApproval = z.infer<typeof SourceApproval>;

export const Approvals = z.object({
  plan: z.object({ accepted: z.boolean(), on: day(), planRev: z.number().int().positive() }).optional(),
  sources: z.record(id(), SourceApproval),
  requests: z.array(
    z.object({
      on: day(),
      kind: z.enum(["change-type", "edit-path", "add-source", "other"]),
      words: words(),
      planRev: z.number().int().positive().optional(), // the plan she was looking at when she asked
    }),
  ),
});
export type Approvals = z.infer<typeof Approvals>;

export const InboxEntry = z.object({
  id: id(),
  on: day(),
  words: words(), // exactly as she typed them
  from: z.enum(["today", "add", "ask", "suggestion"]),
  lessonId: id().optional(),
  status: z.enum(["waiting", "planned", "declined"]),
});

export const Settings = z.object({
  budgetMinutes: z.number().int().positive(),
  reviewCap: z.number().int().positive(),
  activeLimit: z.number().int().positive(),
  minutesPerItem: z.number().positive(),
  timeZone: timezone(),
  askModel: label().optional(), // the model the Ask box uses; default claude-opus-5-5
});
export type Settings = z.infer<typeof Settings>;

export const LearnerRecord = z.object({
  schemaVersion: z.literal(RECORD_VERSION),
  seq: z.number().int().nonnegative(), // rises by one on every write
  lastDay: day(), // the latest day the app has seen; today never goes back past it
  lastBackup: day().optional(),
  settings: Settings,
  nextTopic: id().optional(), // T4, phase 3
  topics: z.record(id(), TopicState),
  days: z.record(day(), DayMark),
  inbox: z.array(InboxEntry),
  approvals: z.record(id(), Approvals),
  suggestions: z.record(id(), z.object({ status: z.enum(["declined", "not-now", "added"]), on: day() })), // G3
  notes: z.array(label()).optional(), // what the server restored, shown once on the home page
  // V4: where she is in each book summary in the Library (docs/library.md). Kept here, never in her vault.
  library: z
    .record(
      id(),
      z.object({
        opened: day(),
        section: id().optional(),
        read: z.array(id()).optional(),
        // V6: what she highlighted to remember, exactly as she selected it, with the part it is in
        highlights: z.array(z.object({ id: id(), part: id(), text: words(), on: day() })).optional(),
      }),
    )
    .optional(),
});
export type LearnerRecord = z.infer<typeof LearnerRecord>;

export const DEFAULT_SETTINGS: Omit<Settings, "timeZone"> = {
  budgetMinutes: 30,
  reviewCap: 10,
  activeLimit: 2,
  minutesPerItem: 0.6,
};

export function emptyRecord(today: string, timeZone: string): LearnerRecord {
  return {
    schemaVersion: RECORD_VERSION,
    seq: 0,
    lastDay: today,
    settings: { ...DEFAULT_SETTINGS, timeZone },
    topics: {},
    days: {},
    inbox: [],
    approvals: {},
    suggestions: {},
  };
}

export function topicState(r: LearnerRecord, topicId: string): TopicState {
  const existing = r.topics[topicId];
  if (existing) return existing;
  const fresh: TopicState = { placement: "up-next", order: Object.keys(r.topics).length, lessons: {}, review: {}, asked: [] };
  r.topics[topicId] = fresh;
  return fresh;
}

export function approvalsFor(r: LearnerRecord, topicId: string): Approvals {
  const existing = r.approvals[topicId];
  if (existing) return existing;
  const fresh: Approvals = { sources: {}, requests: [] };
  r.approvals[topicId] = fresh;
  return fresh;
}

export function markDay(r: LearnerRecord, today: string, field: "reviewed" | "stepsDone", n = 1): void {
  const d = r.days[today] ?? { reviewed: 0, stepsDone: 0 };
  d[field] += n;
  r.days[today] = d;
}
