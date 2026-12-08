import { describe, expect, it } from "vitest";
import { checkContent, chapterOf, type TopicContent } from "../../core/check.ts";
import { parseNotes } from "../../core/notes.ts";
import { Lesson, Topic, type Claim } from "../../core/schemas.ts";
import { lessonView } from "../../core/view.ts";

/**
 * A small made-up Book topic: a book, her highlights export and one dated paper. It tests the
 * chapter shape's rules without depending on any real book's notes.
 */
const BOOK_NOTES = `# Example Book
## Chapter 1, p. 3
The author says sleep matters for memory. Most adults need seven hours.
## Chapter 2, p. 20
A spoiler from chapter two: naps replace sleep.
## Introduction
The author sets out the plan of the book.
`;
const HL_NOTES = `# Highlights
## Chapter 1, loc. 101
Sleep is the cheapest drug there is.
## note loc. 101
Ask my doctor about this.
`;
const PAPER_NOTES = `# A sleep study
## abstract
Adults who slept under six hours recalled fewer words.
`;

const src = (id: string, kind: string, extra: Record<string, unknown> = {}) => ({
  id,
  publisher: "Example",
  title: id,
  url: `https://example.org/${id}`,
  kind,
  usedFor: "testing",
  retrievedOn: "2026-12-06",
  readInFull: true,
  notesFile: `notes/${id}.md`,
  notesHash: "abcdef12",
  ...extra,
});

const text = (id: string, src: string, at: string, words = "A statement."): Claim => ({ id, kind: "text", text: words, cite: [{ src, at }] });
const context = (id: string, src: string, at: string, words = "A statement."): Claim => ({ id, kind: "context", text: words, cite: [{ src, at }] });

function fixture(): TopicContent {
  const topic = Topic.parse({
    schemaVersion: 1,
    id: "example-book",
    title: "Example Book",
    summary: "A book read chapter by chapter.",
    planRev: 1,
    decisions: [],
    sources: [src("book", "primary", { published: "2023" }), src("hl", "highlights"), src("paper", "scholar", { published: "2024" })],
    path: [{ lessonId: "ch1", title: "Chapter 1", minutes: 20, type: "chapter", typeReason: "One chapter of the book.", onPath: true, stage: "ready" }],
    book: { source: "book", author: "A. Author", published: "2023", keepCurrent: true },
  });
  const item = (id: string) => ({
    id,
    form: "choice",
    prompt: "Why does the author put sleep first?",
    options: ["It is cheap", "It is rare"],
    answer: 0,
    reason: [{ see: "s1" }],
    spot: { block: "map", item: "m1" },
  });
  const lesson = Lesson.parse({
    schemaVersion: 1,
    id: "ch1",
    topicId: "example-book",
    rev: 1,
    type: "chapter",
    title: "Chapter 1",
    summary: "Follow the chapter's argument and check it.",
    minutes: 20,
    goals: ["Say why the author starts with sleep."],
    sources: ["book", "hl", "paper"],
    chapter: { n: 1, title: "Sleep first" },
    primer: {
      id: "primer",
      block: "Primer",
      props: { watchFor: [{ name: "The seven hours", claim: text("w1", "book", "Chapter 1, p. 3") }], terms: [], carry: "Does the evidence carry the claim?" },
    },
    predict: [{ id: "p1", prompt: "How much sleep do most adults need?", options: ["Five hours", "Seven hours"], answer: 1, reveal: [text("pr1", "book", "Chapter 1, p. 3")] }],
    learn: [
      { id: "intro", block: "Claims", props: { claims: [text("c1", "book", "Introduction")] } },
      {
        id: "map",
        block: "ArgumentMap",
        props: {
          thesis: text("t1", "book", "Chapter 1, p. 3"),
          steps: [
            { id: "m1", name: "Sleep and memory", claims: [text("s1", "book", "Chapter 1, p. 3")] },
            { id: "m2", name: "How much", claims: [text("s2", "book", "Chapter 1, p. 3")] },
          ],
        },
      },
    ],
    explore: [
      { id: "hl-block", block: "Highlights", props: { items: [{ id: "h1", quote: { text: "Sleep is the cheapest drug there is.", src: "hl", at: "Chapter 1, loc. 101" }, beside: "m1", note: { text: "Ask my doctor about this.", src: "hl", at: "note loc. 101" } }] } },
      {
        id: "fc",
        block: "FactCheck",
        props: {
          rows: [
            { id: "f1", claim: text("fb1", "book", "Chapter 1, p. 3"), verdict: "holds-up", now: [context("fn1", "paper", "abstract")], checkedOn: "2026-12-06" },
            { id: "f2", claim: text("fb2", "book", "Chapter 1, p. 3"), verdict: "interpretation", now: [{ id: "fn2", kind: "reasoning", text: "So it is a judgement.", cite: [], basedOn: ["fb2"] }], checkedOn: "2026-12-06" },
          ],
        },
      },
    ],
    anchor: "map",
    rebuild: [{ ...item("r1"), form: "order", prompt: "Put the moves in order.", options: ["Sleep and memory", "How much"], answer: [0, 1] }],
    quiz: [item("q1")],
    explain: { prompt: "Explain the chapter's argument.", checklist: ["Sleep and memory"], keyPoints: ["t1"] },
    review: { use: ["r1", "q1"], extra: [] },
  });
  const notes = new Map(
    [
      ["book", BOOK_NOTES],
      ["hl", HL_NOTES],
      ["paper", PAPER_NOTES],
    ].map(([k, md]) => [k!, { hash: "abcdef12", passages: parseNotes(md!) }]),
  );
  return { topic, lessons: [lesson], notes };
}

const errorsOf = (t: TopicContent) => checkContent([t]);
const block = <T,>(t: TopicContent, id: string) => [...t.lessons[0]!.learn, ...t.lessons[0]!.explore].find((b) => b.id === id) as T;

describe("Book topics", () => {
  it("B1 a sound chapter lesson passes the content check", () => {
    expect(errorsOf(fixture())).toEqual([]);
  });

  it("B1 a Book topic names its book among its sources, and the book must be read in full", () => {
    const t = fixture();
    t.topic.sources[0]!.readInFull = false;
    expect(errorsOf(t).join("\n")).toMatch(/must be read in full before any chapter is written/);
    const u = fixture();
    u.topic.book!.source = "missing";
    expect(errorsOf(u).join("\n")).toMatch(/not one of the topic's sources/);
  });

  it("B1 a chapter lesson sits only in a Book topic, names its chapter, and anchors on the argument map", () => {
    const t = fixture();
    delete t.topic.book;
    expect(errorsOf(t).join("\n")).toMatch(/not a Book topic/);
    const u = fixture();
    delete u.lessons[0]!.chapter;
    expect(errorsOf(u).join("\n")).toMatch(/must name its chapter/);
    const v = fixture();
    v.lessons[0]!.anchor = "intro";
    expect(errorsOf(v).join("\n")).toMatch(/cannot be the anchor of a chapter lesson/);
  });

  it("B2 a chapter lesson has a primer, read before the chapter, and the page receives it", () => {
    const t = fixture();
    delete t.lessons[0]!.primer;
    expect(errorsOf(t).join("\n")).toMatch(/needs a primer/);
    const view = lessonView(fixture().lessons[0]!);
    expect(view.primer?.props.carry).toBe("Does the evidence carry the claim?");
    expect(view.predict[0]).not.toHaveProperty("answer");
  });

  it("B3 a highlight is found word for word in her export and placed beside a move of the argument", () => {
    const t = fixture();
    const hl = block<{ props: { items: { quote: { text: string }; beside: string }[] } }>(t, "hl-block");
    hl.props.items[0]!.quote.text = "Sleep is a free drug.";
    expect(errorsOf(t).join("\n")).toMatch(/is not found in hl/);
    const u = fixture();
    block<{ props: { items: { beside: string }[] } }>(u, "hl-block").props.items[0]!.beside = "m9";
    expect(errorsOf(u).join("\n")).toMatch(/not a move of the argument/);
    const v = fixture();
    block<{ props: { items: { quote: { src: string; at: string; text: string } }[] } }>(v, "hl-block").props.items[0]!.quote = { src: "book", at: "Chapter 1, p. 3", text: "sleep matters for memory" };
    expect(errorsOf(v).join("\n")).toMatch(/must come from her highlights/);
  });

  it("B4 every fact check row checks the book's own words and, unless it is interpretation, cites dated evidence from elsewhere", () => {
    type FC = { props: { rows: { verdict: string; now: Claim[]; claim: Claim }[] } };
    const t = fixture();
    block<FC>(t, "fc").props.rows[0]!.now = [context("fn1", "book", "Chapter 1, p. 3")];
    expect(errorsOf(t).join("\n")).toMatch(/needs evidence from a source other than the book/);
    const u = fixture();
    delete (u.topic.sources[2] as { published?: string }).published;
    expect(errorsOf(u).join("\n")).toMatch(/needs a publication date/);
    const v = fixture();
    block<FC>(v, "fc").props.rows[0]!.claim = context("fb1", "paper", "abstract");
    expect(errorsOf(v).join("\n")).toMatch(/must be the book's own/);
  });

  it("B4 a fact check row placed in the Notes sits beside a move of the argument", () => {
    type FC = { props: { rows: { beside?: string }[] } };
    const t = fixture();
    block<FC>(t, "fc").props.rows[0]!.beside = "m9";
    expect(errorsOf(t).join("\n")).toMatch(/row .* is placed beside m9, which is not a move of the argument/);
  });

  it("B4 S6 a disputed claim shows at least two named views", () => {
    type FC = { props: { rows: { verdict: string; now: Claim[] }[] } };
    const t = fixture();
    const row = block<FC>(t, "fc").props.rows[0]!;
    row.verdict = "disputed";
    expect(errorsOf(t).join("\n")).toMatch(/at least two named views/);
    row.now = [
      { id: "d1", kind: "debated", side: "The study", text: "Short sleep hurts recall.", cite: [{ src: "paper", at: "abstract" }] },
      { id: "d2", kind: "debated", side: "The author", text: "Seven hours is enough.", cite: [{ src: "book", at: "Chapter 1, p. 3" }] },
    ];
    expect(errorsOf(t)).toEqual([]);
  });

  it("B5 no spoilers: nothing in a chapter lesson cites the book past that chapter", () => {
    expect(chapterOf("Chapter 12, p. 200")).toBe(12);
    expect(chapterOf("Introduction")).toBeNull();
    const t = fixture();
    t.lessons[0]!.primer!.props.watchFor[0]!.claim.cite = [{ src: "book", at: "Chapter 2, p. 20" }];
    expect(errorsOf(t).join("\n")).toMatch(/cites chapter 2 of the book, past chapter 1/);
  });

  it("B6 a Book topic says whether to keep its fact check current, and each row says when it was checked", () => {
    const t = fixture();
    expect(t.topic.book!.keepCurrent).toBe(true);
    const bad = structuredClone(t.lessons[0]!) as unknown as { explore: { props: { rows?: { checkedOn: string }[] } }[] };
    bad.explore[1]!.props.rows![0]!.checkedOn = "last spring";
    expect(Lesson.safeParse(bad).success).toBe(false);
  });

  it("B1 a redrawn book figure plots every point on its own axes, and its claims are checked like the rest", () => {
    const curves = (points: number[][]) => ({
      kind: "curves",
      title: "Function with age",
      x: { label: "Age", min: 0, max: 100, ticks: [0, 50, 100] },
      y: { label: "Function", min: 0, max: 100 },
      series: [{ label: "Typical", line: "dashed", points }],
      notice: "A schematic, not data.",
      claims: [text("fg1", "book", "Chapter 1, p. 3")],
    });
    const t = fixture();
    const map = block<{ props: { steps: { figure?: unknown }[] } }>(t, "map");
    map.props.steps[0]!.figure = curves([[0, 100], [80, 40], [100, 0]]);
    expect(errorsOf(t)).toEqual([]);
    map.props.steps[0]!.figure = curves([[0, 100], [120, 40]]);
    expect(errorsOf(t).join("\n")).toMatch(/off the chart|outside|not on/);
    const spoiler = curves([[0, 100], [100, 0]]);
    spoiler.claims = [text("fg1", "book", "Chapter 2, p. 20")];
    map.props.steps[0]!.figure = spoiler;
    expect(errorsOf(t).join("\n")).toMatch(/Chapter 2|past|spoil/i);
  });

  it("B1 the chapter blocks belong to chapter lessons only", () => {
    const t = fixture();
    t.lessons[0]!.type = "mechanism";
    t.topic.path[0]!.type = "mechanism";
    expect(errorsOf(t).join("\n")).toMatch(/belongs in a chapter lesson/);
  });
});

describe("B3 where a move's points are", () => {
  it("B3 names parts, or numbered protocols, once each, splitting multi-place citations", async () => {
    const { partsOf } = await import("../../app/components/BookBlocks.tsx");
    const t = (at: string): Claim => ({ id: at, kind: "text", text: "x", cite: [{ src: "b", at }] });
    expect(partsOf([t("Chapter 1, part 2"), t("Chapter 1, part 3; Chapter 1, part 2")], "b")).toBe("Parts 2 and 3");
    expect(partsOf([t("Chapter 1, Sleep Protocol 3; Chapter 1, Sleep Protocol 1"), t("Chapter 1, Sleep Protocol 3")], "b")).toBe("Protocols 1 and 3");
    expect(partsOf([t("Chapter 1, Sleep Protocol 4")], "b")).toBe("Protocol 4");
    expect(partsOf([t("Chapter 1, opening"), t("Chapter 1, Sleep Protocol 2")], "b")).toBe("Opening; Protocol 2");
  });
});
