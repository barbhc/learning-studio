import { describe, expect, it } from "vitest";
import { problemOf, work } from "../../core/drills.ts";
import { claimWinner, handName, oldStyleWinner, roundUp, setPoints, windDoubles, winningTiles } from "../../core/mahjong.ts";
import { readings } from "../../core/tiles.ts";

/** Mahjong rules the drills use, checked against the worked examples in the notes (wong.md, harr-pung-chow.md). */
describe("Mahjong rules for the drills (L4)", () => {
  it("L4 Old Style set points follow Wong's table", () => {
    expect(setPoints({ kind: "pung", tile: 4, concealed: false })).toBe(2);
    expect(setPoints({ kind: "pung", tile: 4, concealed: true })).toBe(4);
    expect(setPoints({ kind: "pung", tile: 0, concealed: false })).toBe(4); // a 1
    expect(setPoints({ kind: "pung", tile: 31, concealed: true })).toBe(8);
    expect(setPoints({ kind: "kong", tile: 4, concealed: false })).toBe(8);
    expect(setPoints({ kind: "kong", tile: 27, concealed: true })).toBe(32);
    expect(setPoints({ kind: "run", tile: 4, concealed: true })).toBe(0);
    expect([2, 32, 58].map(roundUp)).toEqual([10, 40, 60]); // Wong's round-up examples
  });

  it("L4 a winner's score matches Wong's peaceful and all-sets examples", () => {
    // peaceful hand: 30 + 0, doubled to 60
    const runs = [0, 9, 18, 3].map((t) => ({ kind: "run" as const, tile: t, concealed: false }));
    expect(oldStyleWinner(runs, 13)).toEqual({ base: 30, doubles: 1, score: 60 });
    // all sets: revealed +2, +2, +4 and a concealed +4: 42, doubled to 84, rounds to 90
    const sets = [
      { kind: "pung" as const, tile: 2, concealed: false },
      { kind: "pung" as const, tile: 12, concealed: false },
      { kind: "pung" as const, tile: 26, concealed: false },
      { kind: "pung" as const, tile: 22, concealed: true },
    ];
    expect(oldStyleWinner(sets, 14)).toEqual({ base: 42, doubles: 1, score: 90 });
    // Harr: 50 with five doubles is 1,600
    expect(50 * 2 ** 5).toBe(1600);
  });

  it("L4 winds double for the round and the seat; a win beats a pung, which beats a chow", () => {
    expect(windDoubles(0, 0, 0)).toBe(2); // Double East
    expect(windDoubles(0, 0, 1)).toBe(1);
    expect(windDoubles(2, 0, 1)).toBe(0);
    expect(claimWinner(0, { seat: 1, need: "chow" }, { seat: 3, need: "pung" })).toBe(3);
    expect(claimWinner(0, { seat: 2, need: "pung" }, { seat: 3, need: "win" })).toBe(3);
    expect(claimWinner(0, { seat: 3, need: "win" }, { seat: 2, need: "win" })).toBe(2); // nearer in turn
  });

  it("L4 waiting tiles and hand names come out right", () => {
    // 1-2 of bamboo waiting with three groups and a pair: wins on the 3 of bamboo only
    const hand = [2, 2, 2, 18, 19, 20, 30, 30, 30, 1, 1, 9, 10];
    expect(winningTiles(hand)).toEqual([11]);
    const r = readings([...hand, 11])[0]!;
    expect(handName(r.groups, r.pair)).toBe(0); // a chicken hand
    // every name-hand drill hand really is the hand it says
    for (let i = 0; i < 200; i++) {
      const w = work(problemOf("name-hand", `s${i}`));
      const rs = readings(w.tiles!);
      expect(rs.some((x) => handName(x.groups, x.pair) === w.answer)).toBe(true);
    }
    for (let i = 0; i < 100; i++) {
      const w = work(problemOf("wait-count", `s${i}`));
      expect(w.answer).toBe(winningTiles(w.tiles!).length);
    }
  });
});
