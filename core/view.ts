import type { Availability, SourceStatus } from "./gate.ts";
import type { LessonProgress, Step } from "./record.ts";
import type { Block, Lesson, Passage, Predict, ReviewItem, Source } from "./schemas.ts";

/**
 * What the page receives. Right answers stay on the server until she has answered, so the
 * page cannot give them away and correctness is decided in one place.
 */
export type PredictView = Omit<Predict, "answer">;
export type ItemView = Omit<ReviewItem, "answer">;
export type PassageView = Omit<Passage, "relation">;
type DeskBlock = Extract<Block, { block: "ReadingDesk" }>;
export type DeskView = Omit<DeskBlock, "props"> & { props: Omit<DeskBlock["props"], "passages"> & { passages: PassageView[] } };
export type BlockView = Exclude<Block, DeskBlock> | DeskView;

export type LessonView = Omit<Lesson, "predict" | "learn" | "explore" | "rebuild" | "quiz" | "review" | "borrowed"> & {
  predict: PredictView[];
  learn: BlockView[];
  explore: BlockView[];
  rebuild: ItemView[];
  quiz: ItemView[];
  borrowed?: BlockView[];
  reviewCount: number;
};

/** The sources a lesson cites, numbered in the order the lesson lists them. */
export type NumberedSource = Source & { n: number; status: SourceStatus };

/** Right answers she has earned by answering. */
export type Revealed = {
  predict: Record<string, number>;
  items: Record<string, number | number[] | null>;
  relations: Record<string, string>;
};

export type LessonPayload = {
  seq: number;
  today: string;
  topicTitle: string;
  lesson: LessonView;
  sources: NumberedSource[];
  progress: LessonProgress | null;
  revealed: Revealed;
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
    lessons: LessonSummary[];
  }[];
};

export type TopicPayload = {
  seq: number;
  topic: { id: string; title: string; summary: string };
  sources: (Source & { status: SourceStatus; reason?: string; on?: string })[];
};

const stripDesk = (b: Block): BlockView => {
  if (b.block !== "ReadingDesk") return b;
  return { ...b, props: { ...b.props, passages: b.props.passages.map(({ relation: _r, ...p }) => p) } };
};
const stripItem = ({ answer: _a, ...it }: ReviewItem): ItemView => it;

export function lessonView(l: Lesson): LessonView {
  const { predict, learn, explore, rebuild, quiz, review, borrowed, ...rest } = l;
  return {
    ...rest,
    predict: predict.map(({ answer: _a, ...p }) => p),
    learn: learn.map(stripDesk),
    explore: explore.map(stripDesk),
    rebuild: rebuild.map(stripItem),
    quiz: quiz.map(stripItem),
    ...(borrowed ? { borrowed: borrowed.map(stripDesk) } : {}),
    reviewCount: review.use.length + review.extra.length,
  };
}

/** The right answers for whatever she has already answered in this lesson. */
export function revealed(l: Lesson, p: LessonProgress | null): Revealed {
  const out: Revealed = { predict: {}, items: {}, relations: {} };
  if (!p) return out;
  for (const pr of l.predict) if (pr.id in p.guesses && pr.answer !== undefined) out.predict[pr.id] = pr.answer;
  for (const it of [...l.rebuild, ...l.quiz]) if (it.id in p.answers) out.items[it.id] = it.answer;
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
