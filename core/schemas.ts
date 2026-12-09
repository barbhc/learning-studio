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
  kind: z.enum(["primary", "reference", "scholar", "agency", "video", "highlights", "other"]), // highlights: her own, exported from Readwise
  usedFor: label(), // shown to Barb when she approves
  retrievedOn: day(), // the day it was opened in a real browser and read
  readInFull: z.boolean(),
  notesFile: locator(), // notes/<id>.md, relative to the topic folder
  notesHash: hash(), // must match the notes file; see scripts/hash-notes.ts
  limits: label().optional(), // what could not be read, shown with the source
});
export type Source = z.infer<typeof Source>;

/* ------------------------------------------------------------------ topics */

export const LESSON_TYPES = ["mechanism", "story", "literature", "skill", "chapter"] as const; // L1; chapter: one chapter of a Book topic (B1)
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
  // A7: she chose to open every lesson as soon as it is written, instead of two ahead of her
  openAll: z.boolean().optional(),
  // B1: a Book topic. The book is one of the topic's sources, read in full; its chapters are lessons.
  book: z
    .object({
      source: id(),
      author: label(),
      published: label(),
      keepCurrent: z.boolean(), // B6: re-check the fact checks every few months
    })
    .optional(),
  lastAttempt: z.object({ on: day(), step: label(), ok: z.boolean(), error: label().optional() }).optional(),
});
export type Topic = z.infer<typeof Topic>;

/* ------------------------------------------------------------------ ideas */

/**
 * Suggestions that need judgement (spec: "Suggestions"), written by the authoring job into a topic's
 * ideas.json. Each names what it came from: a lesson whose shape she rated well, or a passage in an
 * approved source that mentions something no lesson covers. Its title names a subject and states nothing.
 */
export const Idea = z.object({
  id: id(),
  kind: z.enum(["same-shape", "source-mention"]),
  title: label(),
  type: z.enum(LESSON_TYPES),
  sizeLessons: z.number().int().positive(), // rough, in lessons (G1)
  because: z.object({ lessonId: id().optional(), sourceId: id().optional(), at: locator().optional() }),
  stage: z.enum(["idea", "sources-found"]), // G5: never claims sources it has not found
  addedOn: day(),
});
export type Idea = z.infer<typeof Idea>;

/* ------------------------------------------------------------ review items */

export const REVIEW_FORMS = ["order", "choice", "finish-line", "what-if", "explain", "exercise", "recall"] as const;
export type ReviewForm = (typeof REVIEW_FORMS)[number];

export const ReviewItem = z.object({
  id: id(),
  form: z.enum(REVIEW_FORMS),
  prompt: question(),
  cue: Quote.optional(), // finish-line: the line she is given
  options: z.array(label()).optional(),
  answer: z.union([z.number().int().nonnegative(), z.array(z.number().int().nonnegative()), z.null()]), // null for "explain", "exercise" and "recall"
  // "exercise" (Skill, L4): a registered drill makes a fresh problem from a seed, and its answer is worked out, not written
  drill: id().optional(),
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

/* Story blocks (phase 3) */

/** Story anchor (S3): her place on the topic's path. The path itself comes from the topic. */
export const PathStripBlock = z.object({ ...blockBase, block: z.literal("PathStrip"), props: z.object({ heading: label().optional() }) });

/** The source text in beats, verse by verse, each beat with a sourced one-line summary. */
export const BeatReaderBlock = z.object({
  ...blockBase,
  block: z.literal("BeatReader"),
  props: z.object({
    textSource: id(),
    textLabel: label(), // such as "World English Bible"
    beats: z
      .array(
        z.object({
          id: id(),
          name: label(),
          range: label(), // such as "1:1 to 2:3"
          verses: z.array(z.object({ at: locator(), text: quote() })).min(1),
          summary: Claim,
        }),
      )
      .min(1),
  }),
});

/** People in the story, each described by a claim. */
export const CastBlock = z.object({
  ...blockBase,
  block: z.literal("Cast"),
  props: z.object({ heading: label().optional(), people: z.array(z.object({ name: label(), role: label(), claim: Claim })).min(1) }),
});

const Side = z.object({ label: label(), quote: Quote });

/** Two passages side by side, with what they show. */
export const CompareBlock = z.object({
  ...blockBase,
  block: z.literal("Compare"),
  props: z.object({ heading: label().optional(), a: Side, b: Side, claims: z.array(Claim).min(1) }),
});

/**
 * Two passages in tension and a question with no marked answer (S6). She picks a reading; then
 * each named view is shown, none marked right.
 */
export const DebateBlock = z.object({
  ...blockBase,
  block: z.literal("Debate"),
  props: z.object({ heading: label().optional(), a: Side, b: Side, question: question(), options: z.array(label()).min(2), notes: z.array(Claim).min(2) }),
});

/** Sort statements into columns; each has a marked answer and sourced notes. */
export const SorterBlock = z.object({
  ...blockBase,
  block: z.literal("Sorter"),
  props: z.object({
    heading: label().optional(),
    prompt: question(),
    columns: z.array(label()).min(2),
    items: z.array(z.object({ id: id(), text: label(), answer: z.number().int().nonnegative(), notes: z.array(Claim).min(1) })).min(1),
    note: Claim.optional(),
  }),
});

/** Dated spans on a line. Each row's words are a claim. Years are negative for BCE. */
export const TimelineBlock = z.object({
  ...blockBase,
  block: z.literal("Timeline"),
  props: z.object({
    heading: label().optional(),
    from: z.number().int(),
    to: z.number().int(),
    rows: z.array(z.object({ claim: Claim, from: z.number().int(), to: z.number().int() })).min(1),
    claims: z.array(Claim).optional(),
  }),
});

/** One or more ordered lists of steps side by side, each step a claim. */
export const SequenceBlock = z.object({
  ...blockBase,
  block: z.literal("Sequence"),
  props: z.object({ heading: label().optional(), intro: label().optional(), columns: z.array(z.object({ label: label(), steps: z.array(Claim).min(1) })).min(1) }),
});

/* Mechanism blocks (phase 3) */

/** Mechanism anchor (S3): the whole system as a labelled picture of named parts. */
export const SystemPictureBlock = z.object({
  ...blockBase,
  block: z.literal("SystemPicture"),
  props: z.object({ heading: label().optional(), parts: z.array(z.object({ id: id(), name: label(), claim: Claim })).min(2) }),
});

/**
 * A registered interactive (spec: "One-off interactives"). The interactive draws; every sentence
 * it shows arrives here as a claim. Each control has states, and each state has its claims.
 */
export const WorkingModelBlock = z.object({
  ...blockBase,
  block: z.literal("WorkingModel"),
  props: z.object({
    interactive: id(),
    heading: label().optional(),
    controls: z
      .array(
        z.object({
          id: id(),
          label: label(),
          states: z.array(z.object({ id: id(), label: label(), tone: z.enum(["ok", "warn", "plain"]), claims: z.array(Claim).min(1) })).min(2),
        }),
      )
      .min(1),
    after: z.array(Claim).optional(),
  }),
});

/** Change one thing, pick the consequence, see the reason. */
export const WhatIfBlock = z.object({
  ...blockBase,
  block: z.literal("WhatIf"),
  props: z.object({ prompt: question(), options: z.array(label()).min(2), answer: z.number().int().nonnegative(), reason: z.array(Claim).min(1) }),
});

/** A few figures, each set large, each the words of a claim. */
export const FactsBlock = z.object({
  ...blockBase,
  block: z.literal("Facts"),
  props: z.object({ heading: label().optional(), facts: z.array(z.object({ big: label(), claim: Claim })).min(1), note: Claim.optional() }),
});

/* Skill blocks (L4) */

/**
 * Skill anchor (S3): one problem from the source, worked as a tape of shrinking problems. The
 * drill does the arithmetic; what the lesson says about the method is in the claims.
 */
export const WorkedExampleBlock = z.object({
  ...blockBase,
  block: z.literal("WorkedExample"),
  props: z.object({ heading: label().optional(), drill: id(), a: z.number().int().nonnegative(), b: z.number().int().nonnegative(), say: Claim }),
});

/**
 * Practice with app-graded steps. Each level is a registered drill: she types each step, the app
 * marks each one and then shows the model tape beside her answers.
 */
export const PracticeBlock = z.object({
  ...blockBase,
  block: z.literal("Practice"),
  props: z.object({ heading: label().optional(), levels: z.array(z.object({ drill: id(), name: label(), note: label() })).min(1) }),
});

/**
 * Skill anchor for tile games (S3): the tiles laid out by group, one cited sentence per row. It
 * stays in view while she learns and practises, and is hidden when she rebuilds from memory.
 */
export const TileTrayBlock = z.object({
  ...blockBase,
  block: z.literal("TileTray"),
  props: z.object({
    heading: label().optional(),
    rows: z.array(z.object({ name: label(), tiles: z.array(z.number().int().min(0).max(33)).min(1), claim: Claim })).min(1),
  }),
});

/* Book blocks (B2 to B6): the chapter shape of Barb's Sapiens reading companion */

/**
 * B2: read before the chapter. What to watch for and the key terms, each a claim, and one question
 * to carry. Nothing in it may cite the book past the chapter she is on (B5).
 */
export const PrimerBlock = z.object({
  ...blockBase,
  block: z.literal("Primer"),
  props: z.object({
    watchFor: z.array(z.object({ name: label(), claim: Claim })).min(1),
    terms: z.array(z.object({ term: label(), claim: Claim })).optional(),
    carry: question(), // a question to carry while reading
  }),
});

/**
 * A figure beside a move of the argument: a labelled scale with bands and marks, drawn from
 * sourced numbers. The book's own figures are placed the same way; nothing is drawn without claims.
 */
export const ScaleFigure = z.object({
  kind: z.literal("scale"),
  title: label(),
  unit: label(),
  min: z.number(),
  max: z.number(),
  bands: z.array(z.object({ from: z.number(), to: z.number(), label: label(), tone: z.enum(["calm", "watch", "alert"]) })).min(2),
  marks: z.array(z.object({ at: z.number(), label: label() })),
  notice: question().optional(), // one line on what to notice
  claims: z.array(Claim).min(1), // what the figure shows, with its sources
});

/**
 * A schematic chart redrawn from what a book's figure shows (or from sourced numbers): a few labelled
 * curves on plain axes. Never a copy of the book's image; the caption says it is a schematic.
 */
export const CurvesFigure = z.object({
  kind: z.literal("curves"),
  title: label(),
  x: z.object({ label: label(), min: z.number(), max: z.number(), ticks: z.array(z.number()) }),
  y: z.object({ label: label(), min: z.number(), max: z.number() }),
  series: z
    .array(z.object({ label: label(), line: z.enum(["solid", "dashed", "dotted"]), points: z.array(z.tuple([z.number(), z.number()])).min(2) }))
    .min(1),
  guide: z.object({ y: z.number(), label: label() }).optional(), // a horizontal reference line
  notice: question().optional(),
  claims: z.array(Claim).min(1),
});
export const Figure = z.discriminatedUnion("kind", [ScaleFigure, CurvesFigure]);

/** Chapter anchor (S3): the chapter's argument as one line and the moves that build it. */
export const ArgumentMapBlock = z.object({
  ...blockBase,
  block: z.literal("ArgumentMap"),
  props: z.object({
    heading: label().optional(),
    thesis: Claim,
    steps: z.array(z.object({ id: id(), name: label(), claims: z.array(Claim).min(1), figure: Figure.optional() })).min(2),
  }),
});

/** B3: her own highlights, word for word from her export, each placed beside a move of the argument. */
export const HighlightsBlock = z.object({
  ...blockBase,
  block: z.literal("Highlights"),
  props: z.object({
    heading: label().optional(),
    items: z.array(z.object({ id: id(), quote: Quote, beside: id(), note: Quote.optional() })).min(1),
  }),
});

export const VERDICTS = ["holds-up", "updated", "disputed", "interpretation"] as const;
export type FactVerdict = (typeof VERDICTS)[number];

/**
 * B4: the book's checkable claims, each labelled Holds up, Updated, Disputed or Interpretation,
 * with what the evidence says now, citing dated sources, and the day it was checked.
 */
export const FactCheckBlock = z.object({
  ...blockBase,
  block: z.literal("FactCheck"),
  props: z.object({
    heading: label().optional(),
    summary: Claim.optional(),
    rows: z
      .array(
        z.object({
          id: id(),
          claim: Claim,
          verdict: z.enum(VERDICTS),
          now: z.array(Claim).min(1),
          checkedOn: day(),
          beside: id().optional(), // the move of the argument it sits under, in the Notes
        }),
      )
      .min(1),
  }),
});

/** Every registered block. A lesson can name no other. */
export const Block = z.discriminatedUnion("block", [
  ClaimsBlock,
  MovesBlock,
  VideoBlock,
  ReadingDeskBlock,
  PathStripBlock,
  BeatReaderBlock,
  CastBlock,
  CompareBlock,
  DebateBlock,
  SorterBlock,
  TimelineBlock,
  SequenceBlock,
  SystemPictureBlock,
  WorkingModelBlock,
  WhatIfBlock,
  FactsBlock,
  WorkedExampleBlock,
  PracticeBlock,
  TileTrayBlock,
  PrimerBlock,
  ArgumentMapBlock,
  HighlightsBlock,
  FactCheckBlock,
]);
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
  skill: ["exercise", "choice", "explain"],
  chapter: ["order", "choice", "explain", "recall"], // recall: the ideas worth keeping, for books where the order is not the point
};

/** Which blocks may be a lesson's anchor, by lesson type (S3). */
export const ANCHOR_BLOCKS: Record<LessonType, BlockName[]> = {
  literature: ["ReadingDesk"],
  story: ["PathStrip"],
  mechanism: ["SystemPicture"],
  skill: ["WorkedExample", "TileTray"],
  chapter: ["ArgumentMap"],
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
  // B1: a chapter lesson names its chapter. Its primer is read before the chapter (B2).
  chapter: z.object({ n: z.number().int().nonnegative(), title: label() }).optional(),
  primer: PrimerBlock.optional(),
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
  return [...(lesson.primer ? [lesson.primer] : []), ...lesson.learn, ...lesson.explore, ...(lesson.borrowed ?? []), ...(lesson.watch ?? [])];
}
