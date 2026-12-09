import { fnv1a } from "./fingerprint.ts";
import { canStartRun, GROUPS, groupOf, isHonor, rankOf, readingName, readings, TILE_COUNT, tileName } from "./tiles.ts";

/**
 * The registry of drills (Skill lessons, L4). A drill makes arithmetic problems of one kind and
 * works each one through in the steps a lesson teaches. It holds no facts about the method: every
 * sentence a lesson shows about it is a claim in the lesson. The numbers come from a seed, so the
 * server can make the same problem the page shows and grade the answer itself.
 *
 * Tile drills (Mahjong) work the same way: a and b are a tile code and a seed, so the server can
 * remake the tiles the page shows. Their steps are picks: she chooses one of the step's options
 * and the answer is the option's place in the list.
 */

export type Problem = { drill: string; a: number; b: number };
export type TapeRow = { line: string; note?: string; held?: number; final?: boolean };
/** One step: she types a number, or, when the step has options, picks one (ans is its place). */
export type Step = { q: string; ans: number; options?: string[] };
/**
 * A problem worked through: what is asked, the steps she types, and the model tape. A tile drill
 * also carries the tiles to show, and the answer in words.
 */
export type Worked = { head: string; steps: Step[]; tape: TapeRow[]; answer: number; tiles?: number[]; answerText?: string };

type Rng = () => number;
type Drill = { make: (r: Rng) => [number, number]; work: (a: number, b: number) => Worked };

/** mulberry32, seeded from the FNV-1a hash of a string. The same on the server and in the browser. */
export function rngOf(seed: string): Rng {
  let s = parseInt(fnv1a(seed), 16) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ri = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
/** Keep drawing until the test passes. Every drill's test passes often, so this ends quickly. */
function until(r: Rng, draw: (r: Rng) => [number, number], ok: (a: number, b: number) => boolean): [number, number] {
  for (;;) {
    const [a, b] = draw(r);
    if (ok(a, b)) return [a, b];
  }
}

const digits = (...ns: number[]) => ns.reduce((n, x) => n + String(x).length, 0);
/** 327 -> [300, 20, 7]: a number as its places, biggest first, zeros left out. */
export function placesOf(n: number): number[] {
  const s = String(n);
  return [...s].map((d, i) => +d * 10 ** (s.length - 1 - i)).filter((x) => x);
}

/** Add left to right: one place of b at a time, biggest first. */
function addPlaces(a: number, b: number): Worked {
  const ps = placesOf(b);
  const steps: Worked["steps"] = [];
  const tape: TapeRow[] = [{ line: `${a} + ${b}`, held: digits(a, b) }];
  let run = a;
  ps.forEach((p, i) => {
    steps.push({ q: `${run} + ${p} =`, ans: run + p });
    run += p;
    const rest = ps.slice(i + 1).reduce((x, y) => x + y, 0);
    tape.push(rest ? { line: `${run} + ${rest}`, note: `+ ${p}`, held: digits(run, rest) } : { line: `${run}`, note: `+ ${p}`, final: true });
  });
  return { head: `${a} + ${b}`, steps, tape, answer: a + b };
}

/** Add a number just under a hundred: add the round hundred, then take away the difference. */
function addRound(a: number, b: number): Worked {
  const up = Math.ceil(b / 100) * 100;
  const back = up - b;
  return {
    head: `${a} + ${b}`,
    steps: [
      { q: `${a} + ${up} =`, ans: a + up },
      { q: `${a + up} − ${back} =`, ans: a + b },
    ],
    tape: [
      { line: `${a} + ${b}`, note: `(${up} − ${back})`, held: digits(a, b) },
      { line: `${a + up} − ${back}`, note: `first add ${up}`, held: digits(a + up, back) },
      { line: `${a + b}`, note: `then take away ${back}`, final: true },
    ],
    answer: a + b,
  };
}

/** Subtract left to right, one place at a time, when no place needs borrowing. */
function subPlaces(a: number, b: number): Worked {
  const ps = placesOf(b);
  const steps: Worked["steps"] = [];
  const tape: TapeRow[] = [{ line: `${a} − ${b}` }];
  let run = a;
  ps.forEach((p, i) => {
    steps.push({ q: `${run} − ${p} =`, ans: run - p });
    run -= p;
    const rest = ps.slice(i + 1).reduce((x, y) => x + y, 0);
    tape.push(rest ? { line: `${run} − ${rest}`, note: `− ${p}` } : { line: `${run}`, note: `− ${p}`, final: true });
  });
  return { head: `${a} − ${b}`, steps, tape, answer: a - b };
}

/** Overshoot to a round ten or hundred, then add back what was taken away too many. */
function subOvershoot(unit: 10 | 100) {
  return (a: number, b: number): Worked => {
    const up = Math.ceil(b / unit) * unit;
    const back = up - b;
    const steps: Worked["steps"] = [{ q: `${a} − ${up} =`, ans: a - up }];
    if (unit === 100) steps.push({ q: `How far is ${b} from ${up}?`, ans: back });
    steps.push({ q: `${a - up} + ${back} =`, ans: a - b });
    return {
      head: `${a} − ${b}`,
      steps,
      tape: [
        { line: `${a} − ${b}`, note: `(${up} − ${back})` },
        { line: `${a - up} + ${back}`, note: `first take away ${up}` },
        { line: `${a - b}`, note: `then add back ${back}`, final: true },
      ],
      answer: a - b,
    };
  };
}

/** How far a two-digit number is from 100. `a` is unused and always 100. */
function complement(_a: number, b: number): Worked {
  const c = 100 - b;
  return {
    head: `How far is ${b} from 100?`,
    steps: [{ q: `100 − ${b} =`, ans: c }],
    tape: [
      { line: `${b} + ?`, note: "to make 100" },
      { line: `${b} + ${c}`, note: `${Math.floor(b / 10)} + ${Math.floor(c / 10)} = 9, ${b % 10} + ${c % 10} = 10` },
      { line: `${c}`, final: true },
    ],
    answer: c,
  };
}

const noBorrow = (a: number, b: number) => {
  const sa = String(a);
  const sb = String(b).padStart(sa.length, "0");
  return [...sb].every((d, i) => +d <= +sa[i]!);
};

/* ------------------------------------------------------------- tile drills */

function shuffled<T>(r: Rng, xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const SEED_MAX = 999_999;
/** The tiles learners mix up: the 1 of bamboo, the 1 of circles, and the three dragons. */
const LOOK_ALIKES = [9, 0, 31, 32, 33];
const tileNo = (i: number) => `Tile ${i + 1}`;

/** One tile: which of the five groups is it in? b is unused. */
function tileGroup(t: number): Worked {
  const g = groupOf(t);
  return { head: "Which group is this tile in?", tiles: [t], steps: [{ q: "Group", options: [...GROUPS], ans: g }], tape: [], answer: g, answerText: GROUPS[g] };
}

/** One tile: pick its exact name from four. The others are near misses from the same family. */
function tileNameOf(t: number, seed: number): Worked {
  const r = rngOf(`tile-name/${t}/${seed}`);
  const g = groupOf(t);
  const near =
    g < 3
      ? [g * 9 + ((t % 9) + 1 + ri(r, 0, 6)) % 9, ((g + 1) % 3) * 9 + (t % 9), ((g + 2) % 3) * 9 + (t % 9)]
      : shuffled(r, [27, 28, 29, 30, 31, 32, 33].filter((x) => x !== t)).slice(0, 3);
  const pool = [...new Set([t, ...near])];
  while (pool.length < 4) {
    const x = ri(r, 0, TILE_COUNT - 1);
    if (!pool.includes(x)) pool.push(x);
  }
  const opts = shuffled(r, pool);
  const ans = opts.indexOf(t);
  return { head: "What is this tile?", tiles: [t], steps: [{ q: "Name", options: opts.map(tileName), ans }], tape: [], answer: ans, answerText: tileName(t) };
}

/** A row of five tiles, the asked-for one among its look-alikes: which is it? */
function tileFind(t: number, seed: number): Worked {
  const r = rngOf(`tile-find/${t}/${seed}`);
  const others = shuffled(r, LOOK_ALIKES.filter((x) => x !== t)).slice(0, 3);
  let extra = ri(r, 0, TILE_COUNT - 1);
  while (extra === t || others.includes(extra)) extra = (extra + 1) % TILE_COUNT;
  const row = shuffled(r, [t, ...others, extra]);
  const ans = row.indexOf(t);
  return { head: `Which tile is the ${tileName(t)}?`, tiles: row, steps: [{ q: "Tile", options: row.map((_, i) => tileNo(i)), ans }], tape: [], answer: ans, answerText: tileName(t) };
}

/** Five tiles from a seed: how many are honor tiles? She types the number. b is unused. */
function handHonors(seed: number): Worked {
  const r = rngOf(`hand-honors/${seed}`);
  const row = Array.from({ length: 5 }, () => ri(r, 0, TILE_COUNT - 1));
  const n = row.filter(isHonor).length;
  return { head: "How many of these are honor tiles?", tiles: row, steps: [{ q: "Honor tiles", ans: n }], tape: [], answer: n, answerText: String(n) };
}

/** Five tiles: two from one suit, two honors, one from another suit. Which is alone in its suit? */
function handOddSuit(seed: number): Worked {
  const r = rngOf(`hand-odd-suit/${seed}`);
  const s = ri(r, 0, 2);
  const lone = ((s + 1) % 3) * 9 + ri(r, 0, 8);
  const row = shuffled(r, [s * 9 + ri(r, 0, 8), s * 9 + ri(r, 0, 8), ri(r, 27, 30), ri(r, 31, 33), lone]);
  const ans = row.indexOf(lone);
  return {
    head: "Which tile is the only one from its suit? Honor tiles have no suit.",
    tiles: row,
    steps: [{ q: "Tile", options: row.map((_, i) => tileNo(i)), ans }],
    tape: [],
    answer: ans,
    answerText: `Tile ${ans + 1}, the ${tileName(lone)}`,
  };
}

/* ------------------------------------------------- winning-hand drills */

const SET_KINDS = ["Pung", "Kong", "Run", "Pair", "Not a set"];
const sortTiles = (ts: number[]) => [...ts].sort((x, y) => x - y);
const suitTile = (r: Rng) => ri(r, 0, 26);

/** A few tiles: are they a pung, a kong, a run, a pair, or none of these? */
function setKind(seed: number): Worked {
  const r = rngOf(`set-kind/${seed}`);
  const kind = ri(r, 0, 6); // the "not a set" kinds get three draws between them, so they come up as often as the others
  let tiles: number[];
  let ans: number;
  let why: string;
  if (kind <= 3) {
    ans = kind;
    if (kind === 2) {
      let t = suitTile(r);
      while (!canStartRun(t)) t = suitTile(r);
      tiles = [t, t + 1, t + 2];
      why = `a run: ${tiles.map(rankOf).join(", ")} of ${GROUPS[groupOf(t)]!.toLowerCase()}, in a row in one suit`;
    } else {
      const t = ri(r, 0, TILE_COUNT - 1);
      tiles = Array(kind === 0 ? 3 : kind === 1 ? 4 : 2).fill(t);
      why = `a ${SET_KINDS[kind]!.toLowerCase()}: ${tiles.length} of the ${tileName(t)}`;
    }
  } else {
    ans = 4;
    if (kind === 4) {
      // in a row, but across two suits
      let t = suitTile(r);
      while (!canStartRun(t)) t = suitTile(r);
      const other = (groupOf(t) + ri(r, 1, 2)) % 3;
      tiles = [t, t + 1, other * 9 + rankOf(t + 2) - 1];
      why = "not a set: the numbers run in a row, but a run must be all one suit";
    } else if (kind === 5) {
      const winds = ri(r, 0, 1);
      tiles = winds ? [27, 28, 29].map((x) => x + ri(r, 0, 1)) : [31, 32, 33];
      tiles = [...new Set(tiles)].length === 3 ? tiles : [27, 28, 29];
      why = `not a set: winds and dragons never make a run`;
    } else {
      // a gap: 1, 2, 4 of one suit
      let t = suitTile(r);
      while (rankOf(t) > 6) t = suitTile(r);
      tiles = [t, t + 1, t + 3];
      why = "not a set: a run needs three numbers in a row, with no gap";
    }
  }
  return { head: "What do these tiles make?", tiles, steps: [{ q: "They make", options: [...SET_KINDS], ans }], tape: [], answer: ans, answerText: why };
}

/** Four random groups and a pair, never more than four of any tile. */
function winningHand(r: Rng): number[] {
  for (;;) {
    const hand: number[] = [];
    for (let g = 0; g < 4; g++) {
      if (r() < 0.5) {
        let t = suitTile(r);
        while (!canStartRun(t)) t = suitTile(r);
        hand.push(t, t + 1, t + 2);
      } else {
        const t = ri(r, 0, TILE_COUNT - 1);
        hand.push(t, t, t);
      }
    }
    const p = ri(r, 0, TILE_COUNT - 1);
    hand.push(p, p);
    const counts = new Map<number, number>();
    for (const t of hand) counts.set(t, (counts.get(t) ?? 0) + 1);
    if ([...counts.values()].every((n) => n <= 4)) return sortTiles(hand);
  }
}

/** Fourteen sorted tiles: do they make four groups and a pair? Half of them do. */
function handWins(seed: number): Worked {
  const r = rngOf(`hand-win/${seed}`);
  let hand = winningHand(r);
  if (r() < 0.5) {
    // swap one tile for another until the hand no longer reads as four groups and a pair
    for (;;) {
      const i = ri(r, 0, hand.length - 1);
      const t = ri(r, 0, TILE_COUNT - 1);
      const next = sortTiles(Object.assign([...hand], { [i]: t }));
      if (next.filter((x) => x === t).length <= 4 && readings(next).length === 0) {
        hand = next;
        break;
      }
    }
  }
  const read = readings(hand);
  const ans = read.length ? 0 : 1;
  return {
    head: "Do these 14 tiles make four groups and a pair?",
    tiles: hand,
    steps: [{ q: "A winning hand?", options: ["Yes, it wins", "No"], ans }],
    tape: [],
    answer: ans,
    answerText: read.length ? `it wins as a ${readingName(read[0]!)}` : "it does not win; there is no way to make four groups and a pair from these tiles",
  };
}

/** A winning hand: which tile is its pair? Only hands with one possible pair are asked. */
function handPair(seed: number): Worked {
  const r = rngOf(`hand-pair/${seed}`);
  let hand = winningHand(r);
  let read = readings(hand);
  while (new Set(read.map((x) => x.pair)).size !== 1) {
    hand = winningHand(r);
    read = readings(hand);
  }
  const pair = read[0]!.pair;
  const others = shuffled(r, [...new Set(hand)].filter((t) => t !== pair)).slice(0, 3);
  const opts = shuffled(r, [pair, ...others]);
  const ans = opts.indexOf(pair);
  return {
    head: "This hand wins. Which tile is its pair?",
    tiles: hand,
    steps: [{ q: "The pair", options: opts.map(tileName), ans }],
    tape: [],
    answer: ans,
    answerText: `the ${tileName(pair)}: ${readingName(read[0]!)}`,
  };
}

export const DRILLS: Record<string, Drill> = {
  // lesson 1, adding left to right
  "add-two": { make: (r) => [ri(r, 21, 89), ri(r, 12, 89)], work: addPlaces },
  "add-three": { make: (r) => [ri(r, 201, 899), ri(r, 111, 899)], work: addPlaces },
  "add-round": { make: (r) => [ri(r, 201, 899), ri(r, 2, 8) * 100 - ri(r, 1, 4)], work: addRound },
  "add-zeros": { make: (r) => [ri(r, 12, 89) * 100 + ri(r, 1, 9) * 10, ri(r, 111, 899)], work: addPlaces },
  // lesson 2, subtracting with complements
  "comp-100": { make: (r) => until(r, (r) => [100, ri(r, 11, 89)], (_a, b) => b % 10 !== 0), work: complement },
  "sub-two": { make: (r) => until(r, (r) => { const a = ri(r, 41, 98); return [a, ri(r, 12, a - 10)]; }, (a, b) => b % 10 > a % 10), work: subOvershoot(10) },
  "sub-places": { make: (r) => until(r, (r) => { const a = ri(r, 300, 999); return [a, ri(r, 101, a - 100)]; }, noBorrow), work: subPlaces },
  "sub-three": {
    make: (r) => until(r, (r) => { const a = ri(r, 400, 999); return [a, ri(r, 111, a - 50)]; }, (a, b) => b % 10 !== 0 && b % 100 > a % 100 && Math.ceil(b / 100) * 100 <= a),
    work: subOvershoot(100),
  },
  "sub-four": {
    make: (r) => until(r, (r) => [ri(r, 1100, 2999), ri(r, 211, 989)], (a, b) => b % 10 !== 0 && b % 100 > a % 100 && Math.ceil(b / 100) * 100 <= a),
    work: subOvershoot(100),
  },
  // Mahjong lesson 1, know the tiles
  "tile-group": { make: (r) => [ri(r, 0, TILE_COUNT - 1), 0], work: tileGroup },
  "tile-name": { make: (r) => [ri(r, 0, TILE_COUNT - 1), ri(r, 0, SEED_MAX)], work: tileNameOf },
  "tile-lookalike": { make: (r) => [LOOK_ALIKES[ri(r, 0, LOOK_ALIKES.length - 1)]!, ri(r, 0, SEED_MAX)], work: tileNameOf },
  "tile-find": { make: (r) => [LOOK_ALIKES[ri(r, 0, LOOK_ALIKES.length - 1)]!, ri(r, 0, SEED_MAX)], work: tileFind },
  "hand-honors": { make: (r) => [ri(r, 0, SEED_MAX), 0], work: (a) => handHonors(a) },
  "hand-odd-suit": { make: (r) => [ri(r, 0, SEED_MAX), 0], work: (a) => handOddSuit(a) },
  // Mahjong lesson 2, four groups and a pair
  "set-kind": { make: (r) => [ri(r, 0, SEED_MAX), 0], work: (a) => setKind(a) },
  "hand-win": { make: (r) => [ri(r, 0, SEED_MAX), 0], work: (a) => handWins(a) },
  "hand-pair": { make: (r) => [ri(r, 0, SEED_MAX), 0], work: (a) => handPair(a) },
};

export const isDrill = (name: string) => Object.hasOwn(DRILLS, name);

/** The problem a drill makes from a seed. */
export function problemOf(drill: string, seed: string): Problem {
  const d = DRILLS[drill];
  if (!d) throw new Error(`no drill ${drill}`);
  const [a, b] = d.make(rngOf(`${drill}/${seed}`));
  return { drill, a, b };
}

/** A problem worked through, step by step. */
export function work(p: Problem): Worked {
  const d = DRILLS[p.drill];
  if (!d) throw new Error(`no drill ${p.drill}`);
  return d.work(p.a, p.b);
}

/** Read what she typed as a whole number; anything else is not an answer. */
export function readNumber(s: string): number | null {
  const t = s.replace(/[\s,]/g, "");
  return /^-?\d{1,7}$/.test(t) ? Number(t) : null;
}
