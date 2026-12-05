import { describe, expect, it } from "vitest";
import { checkContent, type TopicContent } from "../../core/check.ts";
import { DRILLS, problemOf, work } from "../../core/drills.ts";
import type { ReviewItem } from "../../core/schemas.ts";
import { groupOf, isHonor, tileName } from "../../core/tiles.ts";
import { answerFor, itemView } from "../../core/view.ts";
import { allContent } from "./helpers.ts";

const TILE_DRILLS = Object.keys(DRILLS).filter((n) => /^(tile|hand)-/.test(n));

/** Mental math with its sources read, so a lesson in it can be changed and checked. */
function mentalMath(): TopicContent[] {
  const t = allContent().find((x) => x.topic.id === "mental-math")!;
  t.topic.sources = t.topic.sources.map((s) => ({ ...s, readInFull: true }));
  t.topic.path = t.topic.path.map((p) => (t.lessons.some((l) => l.id === p.lessonId) ? { ...p, stage: "ready" as const } : p));
  return [t];
}

describe("Tile drills (L4, Mahjong)", () => {
  it("L4 every tile has one name and one of five groups", () => {
    const names = Array.from({ length: 34 }, (_, t) => tileName(t));
    expect(new Set(names).size).toBe(34);
    expect([0, 9, 18, 27, 31].map(groupOf)).toEqual([0, 1, 2, 3, 4]);
    expect(tileName(9)).toBe("1 of bamboo");
    expect(tileName(28)).toBe("South wind");
    expect(tileName(33)).toBe("White dragon");
  });

  it("L4 each tile drill makes the same tiles from the same seed, and its answer points at the right one", () => {
    expect(TILE_DRILLS.sort()).toEqual(["hand-honors", "hand-odd-suit", "tile-find", "tile-group", "tile-lookalike", "tile-name"]);
    for (const name of TILE_DRILLS)
      for (let i = 0; i < 300; i++) {
        const p = problemOf(name, `seed-${i}`);
        expect(problemOf(name, `seed-${i}`)).toEqual(p);
        const w = work(p);
        expect(work(p)).toEqual(w);
        expect(w.tiles!.length).toBeGreaterThan(0);
        for (const t of w.tiles!) expect(t >= 0 && t < 34).toBe(true);
        expect(w.steps).toHaveLength(1);
        const step = w.steps[0]!;
        expect(step.ans).toBe(w.answer);
        expect(w.answerText).toBeTruthy();
        if (step.options) {
          expect(new Set(step.options).size).toBe(step.options.length); // no option twice
          expect(w.answer).toBeLessThan(step.options.length);
        }
        switch (name) {
          case "tile-group":
            expect(step.options![w.answer]).toBe(["Circles", "Bamboo", "Characters", "Wind", "Dragon"][groupOf(p.a)]);
            break;
          case "tile-name":
          case "tile-lookalike":
            expect(step.options).toHaveLength(4);
            expect(step.options![w.answer]).toBe(tileName(p.a));
            break;
          case "tile-find":
            expect(w.tiles).toHaveLength(5);
            expect(w.tiles![w.answer]).toBe(p.a);
            expect(w.tiles!.filter((t) => t === p.a)).toHaveLength(1);
            break;
          case "hand-honors":
            expect(step.options).toBeUndefined(); // she types the count
            expect(w.answer).toBe(w.tiles!.filter(isHonor).length);
            break;
          case "hand-odd-suit": {
            const lone = w.tiles![w.answer]!;
            expect(groupOf(lone)).toBeLessThan(3);
            expect(w.tiles!.filter((t) => groupOf(t) === groupOf(lone))).toHaveLength(1);
            break;
          }
        }
      }
  });

  it("L4 a tile exercise reaches the page as tiles with no answer, and the server works out the answer", () => {
    const item: ReviewItem = {
      id: "find-bird",
      form: "exercise",
      prompt: "Find the tile.",
      answer: null,
      drill: "tile-find",
      reason: [{ see: "x" }],
      spot: { block: "tray" },
    };
    const view = itemView(item, "seed-1");
    expect(view).not.toHaveProperty("answer");
    expect(view.problem).toEqual(problemOf("tile-find", "seed-1"));
    expect(answerFor(item, "seed-1")).toBe(work(view.problem!).answer);
  });

  it("L4 a tile tray can anchor a Skill lesson, and the check catches a tile shown twice", () => {
    const good = mentalMath();
    const l = good[0]!.lessons.find((x) => x.id === "add-left-to-right")!;
    const say = l.learn.find((b) => b.block === "WorkedExample")!;
    if (say.block !== "WorkedExample") throw new Error("no worked example");
    l.learn.unshift({ id: "tray", block: "TileTray", props: { rows: [{ name: "Circles", tiles: [0, 1, 2], claim: { ...say.props.say, id: "tray-c" } }] } });
    l.anchor = "tray";
    expect(checkContent(good)).toEqual([]);

    const tray = l.learn[0]!;
    if (tray.block === "TileTray") tray.props.rows.push({ name: "Again", tiles: [2], claim: { ...say.props.say, id: "tray-d" } });
    expect(checkContent(good).join("\n")).toContain("block tray shows a tile in more than one place");
  });

  it("L4 a tile worked example must name its answer in the words she is told", () => {
    const set = mentalMath();
    const l = set[0]!.lessons.find((x) => x.id === "add-left-to-right")!;
    const b = l.learn.find((x) => x.block === "WorkedExample")!;
    if (b.block !== "WorkedExample") throw new Error("no worked example");
    b.props.drill = "tile-group";
    b.props.a = 31; // a dragon; the claim says nothing about dragons
    b.props.b = 0;
    expect(checkContent(set).join("\n")).toContain("the answer Dragon is not in the words of claim");
  });
});
