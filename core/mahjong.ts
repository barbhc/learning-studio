import { groupOf, isHonor, rankOf, readings, TILE_COUNT, type Group } from "./tiles.ts";

/**
 * Mahjong rules the drills work out, as written in the lesson claims: Old Style Chinese scoring
 * (Wong's family rules), the claim order for a discard, seat winds, and waiting hands. The tests
 * check these against the worked examples in the notes. What a lesson tells her about any rule is
 * a cited claim; this file only does the arithmetic.
 */

export const isTerminal = (t: number) => t < 27 && (rankOf(t) === 1 || rankOf(t) === 9);
/** Terminals and honors: their sets score double the points of a set of 2 to 8. */
export const isHeavy = (t: number) => isTerminal(t) || isHonor(t);
export const isDragon = (t: number) => t >= 31;
/** The seat or round wind as a tile code: 0 East to 3 North gives 27 to 30. */
export const windTile = (w: number) => 27 + w;

export type Meld = { kind: "pung" | "kong" | "run"; tile: number; concealed: boolean };

/** Old Style base points for one set: pung 2, kong 8; double if concealed; double again for 1s, 9s, winds or dragons. Runs score 0. */
export function setPoints(m: Meld): number {
  if (m.kind === "run") return 0;
  return (m.kind === "pung" ? 2 : 8) * (m.concealed ? 2 : 1) * (isHeavy(m.tile) ? 2 : 1);
}

/** Round a score up to the next multiple of 10. */
export const roundUp = (n: number) => Math.ceil(n / 10) * 10;

/** How many doubles a set of a wind earns: one if it is the round wind, one if it is the seat wind. */
export const windDoubles = (wind: number, round: number, seat: number) => (wind === round ? 1 : 0) + (wind === seat ? 1 : 0);

/**
 * A winner's Old Style score for a hand won on a discard, with no round or seat winds in it:
 * 30 for winning, plus each set's points, then one double per dragon set, one for all runs, one
 * for all sets, then round up.
 */
export function oldStyleWinner(melds: Meld[], pairTile: number): { base: number; doubles: number; score: number } {
  const base = 30 + melds.reduce((n, m) => n + setPoints(m), 0) + (isDragon(pairTile) ? 2 : 0);
  let doubles = melds.filter((m) => m.kind !== "run" && isDragon(m.tile)).length;
  if (melds.every((m) => m.kind === "run")) doubles++;
  if (melds.every((m) => m.kind !== "run")) doubles++;
  return { base, doubles, score: roundUp(base * 2 ** doubles) };
}

/* ------------------------------------------------------------ the table */

export const SEATS = ["East", "South", "West", "North"] as const;
/** The seat whose turn comes next: play goes to the right, East, South, West, North. */
export const nextSeat = (s: number) => (s + 1) % 4;

export type Need = "win" | "pung" | "chow";
/**
 * Who takes a discard two players want: a win beats a pung or kong, which beats a chow. Two wins:
 * the one whose turn comes first after the discarder.
 */
export function claimWinner(discarder: number, a: { seat: number; need: Need }, b: { seat: number; need: Need }): number {
  const rank: Record<Need, number> = { win: 2, pung: 1, chow: 0 };
  if (rank[a.need] !== rank[b.need]) return rank[a.need] > rank[b.need] ? a.seat : b.seat;
  const dist = (s: number) => (s - discarder + 4) % 4;
  return dist(a.seat) < dist(b.seat) ? a.seat : b.seat;
}

/* ------------------------------------------------------- waiting hands */

/** Every tile that would complete a 13-tile hand into four groups and a pair. */
export function winningTiles(hand: number[]): number[] {
  const out: number[] = [];
  for (let t = 0; t < TILE_COUNT; t++) {
    if (hand.filter((x) => x === t).length >= 4) continue; // all four are already in the hand
    if (readings([...hand, t]).length) out.push(t);
  }
  return out;
}

/* ------------------------------------------------------- naming hands */

export const HAND_NAMES = ["Chicken hand", "Peaceful hand", "All sets", "Mixed one-suit", "Purity hand"] as const;
/**
 * The name of a winning hand (Old Style, Wong's chapter of common hands): one suit and no honors is
 * a purity hand; one suit and honors is mixed one-suit; then all sets, all runs, or else a chicken hand.
 */
export function handName(groups: Group[], pair: number): number {
  const tiles = [...groups.flatMap((g) => g.tiles), pair];
  const suits = new Set(tiles.filter((t) => !isHonor(t)).map(groupOf));
  const honors = tiles.some(isHonor);
  if (suits.size === 1 && !honors) return 4;
  if (suits.size === 1 && honors) return 3;
  if (groups.every((g) => g.kind === "pung")) return 2;
  if (groups.every((g) => g.kind === "run")) return 1;
  return 0;
}

/* --------------------------------------------------------- Hong Kong */

/** One-faan items from Wong's Hong Kong guide, and the whole-hand ones this lesson drills. */
export const FAAN: Record<string, number> = {
  "a pung of dragons": 1,
  "a pung of your seat wind": 1,
  "a pung of the round wind": 1,
  "a self-picked winning tile": 1,
  "winning on a single call": 1,
  "no flower tiles": 1,
  "a fully concealed hand": 1,
  "all chows (a peaceful hand)": 1,
  "all pungs": 3,
  "mixed one-suit": 3,
  "a purity hand": 6,
};
