/**
 * Mahjong tiles (Chinese style), as codes the drills and the tray share. A code is 0 to 33:
 * 0-8 circles 1-9, 9-17 bamboo 1-9, 18-26 characters 1-9, 27-30 the winds East, South, West,
 * North, 31-33 the red, green and white dragons. These are labels for pictures only: what a
 * lesson says about any tile is a claim in the lesson, cited to its source.
 */

export const TILE_COUNT = 34;
export const GROUPS = ["Circles", "Bamboo", "Characters", "Wind", "Dragon"] as const;
export const WINDS = ["East", "South", "West", "North"] as const;
export const DRAGONS = ["Red", "Green", "White"] as const;

export const isTile = (t: number) => Number.isInteger(t) && t >= 0 && t < TILE_COUNT;
/** 0 circles, 1 bamboo, 2 characters, 3 wind, 4 dragon. */
export const groupOf = (t: number) => (t < 9 ? 0 : t < 18 ? 1 : t < 27 ? 2 : t < 31 ? 3 : 4);
export const isHonor = (t: number) => t >= 27;
/** The number on a suit tile, 1 to 9. */
export const rankOf = (t: number) => (t % 9) + 1;

/** "7 of bamboo", "East wind", "White dragon". */
export function tileName(t: number): string {
  const g = groupOf(t);
  if (g < 3) return `${rankOf(t)} of ${GROUPS[g]!.toLowerCase()}`;
  if (g === 3) return `${WINDS[t - 27]} wind`;
  return `${DRAGONS[t - 31]} dragon`;
}

/* -------------------------------------------------------- reading a hand */

export type Group = { kind: "pung" | "run"; tiles: number[] };
/** One way to read a 14-tile hand: four groups and a pair. */
export type Reading = { pair: number; groups: Group[] };

/** A run is three tiles in a row of one suit; winds and dragons never make a run. */
export const canStartRun = (t: number) => t < 27 && rankOf(t) <= 7;

/** Every way to read the tiles as groups of three and one pair. Empty when the hand does not win. */
export function readings(tiles: number[]): Reading[] {
  if (tiles.length % 3 !== 2) return [];
  const count = Array<number>(TILE_COUNT).fill(0);
  for (const t of tiles) count[t]!++;
  const out: Reading[] = [];
  const groupsOf = (from: number, acc: Group[]): Group[][] => {
    let t = from;
    while (t < TILE_COUNT && count[t] === 0) t++;
    if (t === TILE_COUNT) return [acc];
    const found: Group[][] = [];
    if (count[t]! >= 3) {
      count[t]! -= 3;
      found.push(...groupsOf(t, [...acc, { kind: "pung", tiles: [t, t, t] }]));
      count[t]! += 3;
    }
    if (canStartRun(t) && count[t + 1]! > 0 && count[t + 2]! > 0) {
      count[t]!--, count[t + 1]!--, count[t + 2]!--;
      found.push(...groupsOf(t, [...acc, { kind: "run", tiles: [t, t + 1, t + 2] }]));
      count[t]!++, count[t + 1]!++, count[t + 2]!++;
    }
    return found;
  };
  for (let p = 0; p < TILE_COUNT; p++) {
    if (count[p]! < 2) continue;
    count[p]! -= 2;
    for (const groups of groupsOf(0, [])) out.push({ pair: p, groups });
    count[p]! += 2;
  }
  return out;
}

/** "pung of 3 of circles", "run of 1, 2, 3 of bamboo". */
export function groupName(g: Group): string {
  if (g.kind === "pung") return `pung of ${tileName(g.tiles[0]!)}`;
  const suit = GROUPS[groupOf(g.tiles[0]!)]!.toLowerCase();
  return `run of ${g.tiles.map(rankOf).join(", ")} of ${suit}`;
}

/** A reading in words: "pung of East wind, run of 1, 2, 3 of bamboo, ... and a pair of 9 of circles". */
export function readingName(r: Reading): string {
  return `${r.groups.map(groupName).join(", ")}, and a pair of ${tileName(r.pair)}`;
}
