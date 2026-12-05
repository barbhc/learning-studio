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
