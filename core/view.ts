import { problemOf, work, type Problem } from "./drills.ts";
import type { Availability, SourceStatus } from "./gate.ts";
import type { LessonProgress, ReviewEntry, Step, TopicState } from "./record.ts";
import type { Block, Lesson, Passage, PathEntry, Predict, ReviewItem, Source, Topic } from "./schemas.ts";
import type { TopicStage } from "./stage.ts";

/**
 * What the page receives. Right answers stay on the server until she has answered, so the
 * page cannot give them away and correctness is decided in one place.
 */
export type PredictView = Omit<Predict, "answer">;
/** An exercise item (L4) arrives with the problem its drill made; the answer stays here. */
export type ItemView = Omit<ReviewItem, "answer"> & { problem?: Problem };
export type PassageView = Omit<Passage, "relation">;
type DeskBlock = Extract<Block, { block: "ReadingDesk" }>;
export type DeskView = Omit<DeskBlock, "props"> & { props: Omit<DeskBlock["props"], "passages"> & { passages: PassageView[] } };
type SorterBlock = Extract<Block, { block: "Sorter" }>;
export type SorterView = Omit<SorterBlock, "props"> & {
  props: Omit<SorterBlock["props"], "items"> & { items: Omit<SorterBlock["props"]["items"][number], "answer">[] };
};
type WhatIfBlock = Extract<Block, { block: "WhatIf" }>;
export type WhatIfView = Omit<WhatIfBlock, "props"> & { props: Omit<WhatIfBlock["props"], "answer"> };
export type BlockView = Exclude<Block, DeskBlock | SorterBlock | WhatIfBlock> | DeskView | SorterView | WhatIfView;

/** A topic's path as the PathStrip shows it (S3, Story). */
export type PathView = { lessonId: string; title: string; type: Lesson["type"]; onPath: boolean; here: boolean; finished: boolean; written: boolean }[];

/** S9: two questions from the lesson before, with no answers until she answers. */
export type Warmup = { fromLesson: string; fromTitle: string; items: ItemView[]; sources: NumberedSource[] };

export type LessonView = Omit<Lesson, "predict" | "learn" | "explore" | "rebuild" | "quiz" | "review" | "borrowed" | "watch"> & {
  predict: PredictView[];
  learn: BlockView[];
  explore: BlockView[];
  rebuild: ItemView[];
  quiz: ItemView[];
  borrowed?: BlockView[];
  watch?: BlockView[];
  reviewCount: number;
};

/** The sources a lesson cites, numbered in the order the lesson lists them. */
export type NumberedSource = Source & { n: number; status: SourceStatus };

/** Right answers she has earned by answering. */
export type Revealed = {
  predict: Record<string, number>;
  items: Record<string, number | number[] | null>;
  relations: Record<string, string>;
  /** Sorter items and what-if blocks she has answered, by their work key. */
  picks: Record<string, number>;
  /** Warm-up items she has answered: the right answer and its reason. */
  warmups: Record<string, { answer: number | number[] | null; reason: import("./schemas.ts").ClaimOrRef[]; claims: import("./schemas.ts").Claim[] }>;
};

export type LessonPayload = {
  seq: number;
  today: string;
  topicTitle: string;
  lesson: LessonView;
  sources: NumberedSource[];
  progress: LessonProgress | null;
  revealed: Revealed;
  path: PathView;
  warmup?: Warmup;
  next?: import("./suggest.ts").Suggestion; // G6: one suggestion, once she has finished
};

export type LessonSummary = {
  topicId: string;
  lessonId: string;
  title: string;
  minutes: number;
  type: Lesson["type"];
  availability: Availability | { ok: false; reason: "not-written" };
  step: Step | null;
  finishedOn?: string;
  typeReason: string; // L2
  onPath: boolean;
  stage: PathEntry["stage"];
  verdict?: "worked" | "mixed" | "did-not-work"; // A8
};

export type HomePayload = {
  seq: number;
  today: string;
  notes: string[];
  topics: {
    id: string;
    title: string;
    summary: string;
    sourcesWaiting: number;
    stage: TopicStage;
    placement: TopicState["placement"];
    lessons: LessonSummary[];
  }[];
};

export type TopicPayload = {
  seq: number;
  topic: { id: string; title: string; summary: string; planRev: number; decisions: Topic["decisions"]; origin?: Topic["origin"] };
  stage: TopicStage;
  placement: TopicState["placement"];
  active: { id: string; title: string }[]; // the other active topics, for A6
  activeLimit: number;
  plan?: { accepted: boolean; on: string; planRev: number };
  requests: { on: string; kind: string; words: string; planRev?: number }[];
  path: LessonSummary[];
  sources: (Source & { status: SourceStatus; reason?: string; on?: string })[];
  suggestions?: import("./suggest.ts").Suggestion[]; // G6: up to three, once the topic is finished
};

/** The What next screen (G1 to G7): up to three suggestions, and her own list in full. */
export type SuggestionsPayload = {
  seq: number;
  today: string;
  suggestions: import("./suggest.ts").Suggestion[];
  own: { id: string; on: string; words: string; from: string; status: string }[];
  verdicts: { type: Lesson["type"]; verdict: string; title: string }[];
};

export type Unanswered = { topicId: string; topicTitle: string; lessonId: string; lessonTitle: string; question: string; on: string };

/** Strip every right answer a block holds, so the page cannot give it away. */
const stripDesk = (b: Block): BlockView => {
  if (b.block === "ReadingDesk") return { ...b, props: { ...b.props, passages: b.props.passages.map(({ relation: _r, ...p }) => p) } };
  if (b.block === "Sorter") return { ...b, props: { ...b.props, items: b.props.items.map(({ answer: _a, ...it }) => it) } };
  if (b.block === "WhatIf") {
    const { answer: _a, ...props } = b.props;
    return { ...b, props };
  }
  return b;
};

/** The work key under which a pick is saved, and the right answer when there is one. */
export function pickKeys(l: Lesson): Map<string, number | null> {
  const m = new Map<string, number | null>();
  for (const b of [...l.learn, ...l.explore, ...(l.borrowed ?? [])]) {
    if (b.block === "Sorter") for (const it of b.props.items) m.set(`sort-${it.id}`, it.answer);
    if (b.block === "WhatIf") m.set(`whatif-${b.id}`, b.props.answer);
    if (b.block === "Debate") m.set(`debate-${b.id}`, null); // S6: no answer is marked right
  }
  return m;
}

/**
 * Seeds for exercise items. In a lesson the problem stays put, so a reload shows the same one.
 * In review it changes after every answer, so each return asks fresh numbers of the same kind.
 */
export const lessonSeed = (lessonId: string, itemId: string) => `${lessonId}/${itemId}`;
export const warmupSeed = (lessonId: string, itemId: string) => `warm/${lessonId}/${itemId}`;
export const reviewSeed = (itemId: string, e: Pick<ReviewEntry, "createdOn" | "history">) => `review/${itemId}/${e.createdOn}/${e.history.length}`;

/** The right answer of an item: written in the lesson, or worked out by its drill from the seed. */
export function answerFor(it: ReviewItem, seed: string): number | number[] | null {
  return it.form === "exercise" && it.drill ? work(problemOf(it.drill, seed)).answer : it.answer;
}

/** An item as the page receives it: no answer, and the problem when it is an exercise. */
export function itemView(it: ReviewItem, seed: string): ItemView {
  const { answer: _a, ...rest } = it;
  return it.form === "exercise" && it.drill ? { ...rest, problem: problemOf(it.drill, seed) } : rest;
}

export function lessonView(l: Lesson): LessonView {
  const { predict, learn, explore, rebuild, quiz, review, borrowed, watch: _w, ...rest } = l;
  return {
    ...rest,
    predict: predict.map(({ answer: _a, ...p }) => p),
    learn: learn.map(stripDesk),
    explore: explore.map(stripDesk),
    rebuild: rebuild.map((it) => itemView(it, lessonSeed(l.id, it.id))),
    quiz: quiz.map((it) => itemView(it, lessonSeed(l.id, it.id))),
    ...(borrowed ? { borrowed: borrowed.map(stripDesk) } : {}),
    ...(l.watch ? { watch: l.watch } : {}),
    reviewCount: review.use.length + review.extra.length,
  };
}

/** The right answers for whatever she has already answered in this lesson. */
export function revealed(l: Lesson, p: LessonProgress | null): Revealed {
  const out: Revealed = { predict: {}, items: {}, relations: {}, picks: {}, warmups: {} };
  if (!p) return out;
  for (const [key, answer] of pickKeys(l)) if (answer !== null && key in p.work) out.picks[key] = answer;
  for (const pr of l.predict) if (pr.id in p.guesses && pr.answer !== undefined) out.predict[pr.id] = pr.answer;
  for (const it of [...l.rebuild, ...l.quiz]) if (it.id in p.answers) out.items[it.id] = answerFor(it, lessonSeed(l.id, it.id));
  for (const b of [...l.learn, ...l.explore])
    if (b.block === "ReadingDesk") for (const ps of b.props.passages) if (`rel-${ps.id}` in p.work) out.relations[ps.id] = ps.relation;
  return out;
}

/** One item in a review session, as the page receives it (no right answer until she answers). */
export type ReviewCard = {
  topicId: string;
  topicTitle: string;
  lessonId: string;
  lessonTitle: string;
  lessonType: Lesson["type"];
  item: ItemView;
  due: string;
  sources: NumberedSource[];
  /** Explain items (R6): the lesson's key points and her first explanation, shown after she writes. */
  keyPoints?: string[];
  firstExplanation?: string;
  claims: import("./schemas.ts").Claim[];
};

export type ReviewSessionPayload = { seq: number; today: string; cards: ReviewCard[]; moreWaiting: number; trying?: string };

export type ReviewAnswerPayload = {
  seq: number;
  result: "got" | "partly" | "missed";
  answer?: number | number[] | null;
  reason: import("./schemas.ts").ClaimOrRef[];
  claims: import("./schemas.ts").Claim[];
  nextDue: string;
  missStreak: number;
};

/** A claim and every claim it is based on, so the page can number a reasoning claim's sources. */
export function withAncestors(ids: string[], all: Map<string, import("./schemas.ts").Claim>): import("./schemas.ts").Claim[] {
  const out = new Map<string, import("./schemas.ts").Claim>();
  const visit = (id: string) => {
    const c = all.get(id);
    if (!c || out.has(id)) return;
    out.set(id, c);
    (c.basedOn ?? []).forEach(visit);
  };
  ids.forEach(visit);
  return [...out.values()];
}

/* ------------------------------------------------------------- library (docs/library.md) */

export type LibraryBook = import("./library.ts").BookMeta & { chapters: number; place?: import("./library.ts").Place; at?: string };
export type LibraryPayload = { seq: number; today: string; found: boolean; where: string; books: LibraryBook[] };
export type BookPayload = { seq: number; book: import("./library.ts").Book; place?: import("./library.ts").Place };
