import { z } from "zod";
import { claimText, day, hash, id, label, locator, question, quote, url } from "./text.ts";

export const SCHEMA_VERSION = 1;

/* ------------------------------------------------------------------ claims */

export const CLAIM_KINDS = ["text", "context", "debated", "reasoning"] as const; // S5 tags
export type ClaimKind = (typeof CLAIM_KINDS)[number];

/** Where a claim comes from: a source id and the locator of a passage in that source's notes. */
export const Cite = z.object({ src: id(), at: locator() });
export type Cite = z.infer<typeof Cite>;

export const Claim = z
  .object({
    id: id(),
    kind: z.enum(CLAIM_KINDS),
    text: claimText(),
    cite: z.array(Cite), // required, except for "reasoning"
    basedOn: z.array(id()).optional(), // "reasoning" only: the claims it reasons from
    side: label().optional(), // "debated" only: who holds this view, by name
  })
  .superRefine((c, ctx) => {
    if (c.kind === "reasoning") {
      if (!c.basedOn?.length) ctx.addIssue({ code: "custom", message: `claim ${c.id}: a reasoning claim must name the claims it is based on` });
      if (c.cite.length) ctx.addIssue({ code: "custom", message: `claim ${c.id}: a reasoning claim cites through basedOn, not directly` });
    } else {
      if (!c.cite.length) ctx.addIssue({ code: "custom", message: `claim ${c.id}: a ${c.kind} claim needs at least one source` });
      if (c.basedOn) ctx.addIssue({ code: "custom", message: `claim ${c.id}: only reasoning claims have basedOn` });
    }
    if (c.kind === "debated" && !c.side) ctx.addIssue({ code: "custom", message: `claim ${c.id}: a debated claim must name whose view it is` });
    if (c.kind !== "debated" && c.side) ctx.addIssue({ code: "custom", message: `claim ${c.id}: only debated claims have a side` });
  });
export type Claim = z.infer<typeof Claim>;

/** A claim written once elsewhere in the lesson, used again by id. */
export const ClaimRef = z.object({ see: id() });
export type ClaimRef = z.infer<typeof ClaimRef>;
export const ClaimOrRef = z.union([Claim, ClaimRef]);
export type ClaimOrRef = z.infer<typeof ClaimOrRef>;

/** Words copied from a source. The content check finds them in that source's notes at `at`. */
export const Quote = z.object({ text: quote(), src: id(), at: locator() });
export type Quote = z.infer<typeof Quote>;

/* ----------------------------------------------------------------- sources */

export const Source = z.object({
  id: id(),
  publisher: label(),
  title: label(),
  url: url(), // the final address, after any redirect
  author: label().optional(),
  published: label().optional(),
  kind: z.enum(["primary", "reference", "scholar", "agency", "video", "other"]),
  usedFor: label(), // shown to Barb when she approves
  retrievedOn: day(), // the day it was opened in a real browser and read
  readInFull: z.boolean(),
  notesFile: locator(), // notes/<id>.md, relative to the topic folder
  notesHash: hash(), // must match the notes file; see scripts/hash-notes.ts
  limits: label().optional(), // what could not be read, shown with the source
});
export type Source = z.infer<typeof Source>;

/* ------------------------------------------------------------------ topics */

export const LESSON_TYPES = ["mechanism", "story", "literature", "skill"] as const; // L1
export type LessonType = (typeof LESSON_TYPES)[number];

export const PathEntry = z.object({
  lessonId: id(),
  title: label(),
  minutes: z.number().int().positive(),
  type: z.enum(LESSON_TYPES),
  typeReason: label(), // L2
  onPath: z.boolean(), // false means a deep dive
  stage: z.enum(["outlined", "drafted", "ready"]),
});
export type PathEntry = z.infer<typeof PathEntry>;

export const Topic = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: id(),
  title: label(),
  summary: label(),
  // Her own words when she asked (A1). Absent for topics seeded from the prototypes.
  origin: z.object({ words: quote(), askedOn: day() }).optional(),
  planRev: z.number().int().positive(),
  decisions: z.array(z.object({ id: id(), question: question(), choice: label(), decidedOn: day() })), // A5
  sources: z.array(Source),
  path: z.array(PathEntry),
  lastAttempt: z.object({ on: day(), step: label(), ok: z.boolean(), error: label().optional() }).optional(),
});
export type Topic = z.infer<typeof Topic>;

/* ------------------------------------------------------------ review items */

export const REVIEW_FORMS = ["order", "choice", "finish-line", "what-if", "explain"] as const;
export type ReviewForm = (typeof REVIEW_FORMS)[number];

export const ReviewItem = z.object({
  id: id(),
  form: z.enum(REVIEW_FORMS),
  prompt: question(),
  cue: Quote.optional(), // finish-line: the line she is given
  options: z.array(label()).optional(),
  answer: z.union([z.number().int().nonnegative(), z.array(z.number().int().nonnegative()), z.null()]), // null for "explain"
  reason: z.array(ClaimOrRef).min(1), // the sourced statement of the right answer (R5)
  spot: z.object({ block: id(), item: id().optional() }), // where to reopen the lesson (R7)
});
export type ReviewItem = z.infer<typeof ReviewItem>;

/* ------------------------------------------------------------------ blocks */

const blockBase = { id: id() };

export const ClaimsBlock = z.object({
  ...blockBase,
  block: z.literal("Claims"),
  props: z.object({ heading: label().optional(), folded: z.boolean().optional(), claims: z.array(Claim).min(1) }),
});

export const MovesBlock = z.object({
  ...blockBase,
  block: z.literal("Moves"),
  props: z.object({ moves: z.array(z.object({ name: label(), text: question() })).min(1) }),
});

export const VideoBlock = z.object({
  ...blockBase,
  block: z.literal("Video"),
  props: z.object({ source: id(), title: label(), length: label(), what: label() }),
});

export const MARKS = ["a", "b", "c"] as const;

export const Passage = z.object({
  id: id(),
  at: locator(), // the locator of this passage in the text source's notes
  short: label(),
  lines: z.array(z.array(z.object({ t: quote(), m: z.enum(MARKS).optional() })).min(1)).min(1),
  looks: z.array(z.object({ mark: z.enum(MARKS), claim: Claim })).min(1),
  relation: id(), // a key of the desk's relations
  hint: question(),
  weigh: z.object({ prompt: question(), options: z.array(label()).min(2), notes: z.array(Claim).min(1) }),
});
export type Passage = z.infer<typeof Passage>;

export const ReadingDeskBlock = z.object({
  ...blockBase,
  block: z.literal("ReadingDesk"),
  props: z.object({
    textSource: id(),
    textLabel: label(), // such as "World English Bible"
    passageLabel: label(), // such as "Proverbs"
    relations: z.record(id(), z.object({ label: label(), note: Claim })),
    passages: z.array(Passage).min(1),
  }),
});

/** Every registered block. A lesson can name no other. */
export const Block = z.discriminatedUnion("block", [ClaimsBlock, MovesBlock, VideoBlock, ReadingDeskBlock]);
export type Block = z.infer<typeof Block>;
export type BlockName = Block["block"];

/**
 * R2: the item forms each lesson type asks in review, from the Topic types table.
 * Explain-it-again is open to every type. "choice" carries Literature's "how do the lines relate"
 * and Story's "who, where, what came next".
 */
export const FORMS_BY_TYPE: Record<LessonType, ReviewForm[]> = {
  mechanism: ["order", "choice", "what-if", "explain"],
  story: ["order", "choice", "explain"],
  literature: ["finish-line", "choice", "explain"],
  skill: ["explain"],
};

/** Which blocks may be a lesson's anchor, by lesson type (S3). */
export const ANCHOR_BLOCKS: Record<LessonType, BlockName[]> = {
  literature: ["ReadingDesk"],
  story: [],
  mechanism: [],
  skill: [],
};

/* ----------------------------------------------------------------- lessons */

export const Predict = z.object({
  id: id(),
  prompt: question(),
  options: z.array(label()).min(2),
  answer: z.number().int().nonnegative().optional(),
  reveal: z.array(Claim).min(1),
});
export type Predict = z.infer<typeof Predict>;

export const Lesson = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: id(),
  topicId: id(),
  rev: z.number().int().positive(),
  type: z.enum(LESSON_TYPES),
  title: label(),
  summary: question(), // what the lesson asks of her, shown at the top
  minutes: z.number().int().positive(),
  goals: z.array(question()).min(1),
  sources: z.array(id()).min(1), // the topic sources this lesson cites
  predict: z.array(Predict).min(1), // S1
  learn: z.array(Block).min(1), // S2: explanation comes first
  explore: z.array(Block).min(1),
  anchor: id(), // S3: a block in learn or explore that stays in view
  rebuild: z.array(ReviewItem).min(1), // S4
  quiz: z.array(ReviewItem).min(1),
  explain: z.object({ prompt: question(), checklist: z.array(question()).min(1), keyPoints: z.array(id()).min(1) }),
  review: z.object({ use: z.array(id()), extra: z.array(ReviewItem) }), // R1: what comes back later
  borrowed: z.array(Block).max(1).optional(), // L5: one folded block from another type
  watch: z.array(VideoBlock).optional(),
});
export type Lesson = z.infer<typeof Lesson>;

/** All review items of a lesson, keyed by id. */
export function allItems(lesson: Lesson): Map<string, ReviewItem> {
  const m = new Map<string, ReviewItem>();
  for (const it of [...lesson.rebuild, ...lesson.quiz, ...lesson.review.extra]) m.set(it.id, it);
  return m;
}

/** The items that come back in review when the lesson is finished (S8, R1). */
export function reviewItemsOf(lesson: Lesson): ReviewItem[] {
  const all = allItems(lesson);
  const used = lesson.review.use.map((i) => all.get(i)).filter((x): x is ReviewItem => !!x);
  return [...used, ...lesson.review.extra];
}

/** Every block of a lesson. */
export function allBlocks(lesson: Lesson): Block[] {
  return [...lesson.learn, ...lesson.explore, ...(lesson.borrowed ?? []), ...(lesson.watch ?? [])];
}
