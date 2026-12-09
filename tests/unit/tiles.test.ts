import { describe, expect, it } from "vitest";
import { checkContent, type TopicContent } from "../../core/check.ts";
import { DRILLS, problemOf, work } from "../../core/drills.ts";
import type { ReviewItem } from "../../core/schemas.ts";
import { groupOf, isHonor, readings, tileName } from "../../core/tiles.ts";
import { answerFor, itemView } from "../../core/view.ts";
import { allContent } from "./helpers.ts";

/** The Mahjong drills, named, since Mental Math and the other math topics add drills of their own. */
const TILE_DRILLS = [
  "tile-group", "tile-name", "tile-lookalike", "tile-find", "hand-honors", "hand-odd-suit", "set-kind", "hand-win", "hand-pair",
  "claim-take", "claim-who", "kong-ok", "wall-left", "hand-size", "seat-wind", "wind-value", "next-banker", "set-points",
  "double-up", "score-hand", "name-hand", "wait-pick", "wait-count", "loner", "safer-discard", "faan-count", "faan-min",
];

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
    for (const name of TILE_DRILLS) expect(DRILLS[name], name).toBeDefined();
    for (const name of TILE_DRILLS)
      for (let i = 0; i < 300; i++) {
        const p = problemOf(name, `seed-${i}`);
        expect(problemOf(name, `seed-${i}`)).toEqual(p);
        const w = work(p);
        expect(work(p)).toEqual(w);
        for (const t of w.tiles ?? []) expect(t >= 0 && t < 34).toBe(true);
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
          case "hand-win":
            expect(w.tiles).toHaveLength(14);
            expect(w.answer).toBe(readings(w.tiles!).length ? 0 : 1);
            break;
          case "hand-pair": {
            const rs = readings(w.tiles!);
            expect(rs.length).toBeGreaterThan(0);
            expect(new Set(rs.map((x) => x.pair))).toEqual(new Set([rs[0]!.pair]));
            expect(step.options![w.answer]).toBe(tileName(rs[0]!.pair));
            break;
          }
          case "set-kind": {
            const ts = w.tiles!;
            const same = ts.every((t) => t === ts[0]);
            const run = ts.length === 3 && ts[0]! < 27 && groupOf(ts[0]!) === groupOf(ts[2]!) && ts[1] === ts[0]! + 1 && ts[2] === ts[0]! + 2;
            const kind = same ? { 2: 3, 3: 0, 4: 1 }[ts.length] : run ? 2 : 4;
            expect(w.answer).toBe(kind);
            break;
          }
          case "hand-odd-suit": {
            const lone = w.tiles![w.answer]!;
            expect(groupOf(lone)).toBeLessThan(3);
            expect(w.tiles!.filter((t) => groupOf(t) === groupOf(lone))).toHaveLength(1);
            break;
          }
        }
      }
  });

  it("L4 a hand reads as four groups and a pair only when it really does", () => {
    // Wong's example: pung of 3 circles, run 1-2-3 characters, run 3-4-5 bamboo, pung of North, pair of 2 circles
    const wong = [2, 2, 2, 18, 19, 20, 11, 12, 13, 30, 30, 30, 1, 1];
    expect(readings(wong)).toHaveLength(1);
    expect(readings(wong)[0]!.pair).toBe(1);
    expect(readings([27, 28, 29, 2, 2, 2, 18, 19, 20, 11, 12, 13, 1, 1])).toEqual([]); // no runs of winds
    expect(readings([7, 8, 9, 2, 2, 2, 18, 19, 20, 11, 12, 13, 1, 1])).toEqual([]); // 8, 9 of circles and 1 of bamboo is no run
    expect(readings([0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4]).length).toBeGreaterThan(1); // read as pungs or as runs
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

  it("L4 a tile tray can anchor a Skill lesson, and may show a tile more than once, as a hand does", () => {
    const good = mentalMath();
    const l = good[0]!.lessons.find((x) => x.id === "add-left-to-right")!;
    const say = l.learn.find((b) => b.block === "WorkedExample")!;
    if (say.block !== "WorkedExample") throw new Error("no worked example");
    l.learn.unshift({ id: "tray", block: "TileTray", props: { rows: [{ name: "Pung", tiles: [2, 2, 2], claim: { ...say.props.say, id: "tray-c" } }] } });
    l.anchor = "tray";
    expect(checkContent(good)).toEqual([]);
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
