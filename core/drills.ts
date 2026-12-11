import { MAHJONG_DRILLS } from "./mahjong-drills.ts";
import { ri, rngOf, shuffled, type Rng } from "./rng.ts";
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
 * also carries the tiles to show, and the answer in words. ask labels the answer box when the
 * question is asked in words (for example "Number of xs:").
 */
export type Worked = { head: string; steps: Step[]; tape: TapeRow[]; answer: number; tiles?: number[]; answerText?: string; ask?: string };

export type Drill = { make: (r: Rng) => [number, number]; work: (a: number, b: number) => Worked };

/** A question asked in a sentence ("What is 3x + 5 when x = 4?"), not a sum to finish ("47 + 38"). */
export const inWords = (head: string) => /[?.]$/.test(head.trim());

/**
 * What the answer box is labelled with when the question is asked in words. The box takes the
 * final answer, never the first step, so a step ("3 + 6 =") is used only when it is the only one.
 */
export function answerLabel(worked: Worked): string {
  if (worked.ask) return worked.ask;
  if (worked.steps.length === 1) return worked.steps[0]!.q;
  return "Answer:";
}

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


/* --------------------------------------------------- multiplying and dividing */

/** Multiply by one digit from the left: each place of a times b, then add as you go. */
function mulPlaces(a: number, b: number): Worked {
  const ps = placesOf(a);
  const steps: Worked["steps"] = [];
  const tape: TapeRow[] = [{ line: `${a} × ${b}` }];
  let run = 0;
  ps.forEach((p, i) => {
    const part = p * b;
    if (i === 0) steps.push({ q: `${p} × ${b} =`, ans: part });
    else {
      steps.push({ q: `${p} × ${b} =`, ans: part });
      steps.push({ q: `${run} + ${part} =`, ans: run + part });
    }
    run += part;
    tape.push(i === ps.length - 1 ? { line: `${run}`, note: `+ ${p} × ${b}`, final: true } : { line: `${run} + …`, note: i === 0 ? `${p} × ${b}` : `+ ${p} × ${b}` });
  });
  return { head: `${a} × ${b}`, steps, tape, answer: a * b };
}

/** A two-digit number times 11: put the sum of its digits between them, carrying if it is 10 or more. */
function timesEleven(a: number, _b: number): Worked {
  const t = Math.floor(a / 10);
  const u = a % 10;
  const s = t + u;
  return {
    head: `${a} × 11`,
    steps: [{ q: `${t} + ${u} =`, ans: s }, { q: `${a} × 11 =`, ans: a * 11 }],
    tape: [
      { line: `${a} × 11` },
      { line: `${t} _ ${u}`, note: `${t} + ${u} = ${s}` },
      { line: `${a * 11}`, note: s >= 10 ? `put ${s % 10} in the middle, carry 1` : `put ${s} in the middle`, final: true },
    ],
    answer: a * 11,
  };
}

/** Same first digit, last digits adding to 10 (a number ending in 5 squared is one case). */
function sameFirst(a: number, b: number): Worked {
  const d = Math.floor(a / 10);
  const front = d * (d + 1);
  const back = (a % 10) * (b % 10);
  const head = a === b ? `${a}²` : `${a} × ${b}`;
  return {
    head,
    steps: [{ q: `${d} × ${d + 1} =`, ans: front }, { q: `${a % 10} × ${b % 10} =`, ans: back }, { q: `${head} =`, ans: a * b }],
    tape: [
      { line: head },
      { line: `${front} | …`, note: `${d} × ${d + 1}` },
      { line: `${a * b}`, note: `then ${String(back).padStart(2, "0")}`, final: true },
    ],
    answer: a * b,
  };
}

/** Square a two-digit number: go up and down to the nearest ten, multiply, add the distance squared. */
function squareTwo(a: number, _b: number): Worked {
  const near = Math.round(a / 10) * 10;
  const d = Math.abs(a - near);
  const other = a + (a - near);
  const lo = Math.min(near, other);
  const hi = Math.max(near, other);
  return {
    head: `${a}²`,
    steps: [{ q: `${hi} × ${lo} =`, ans: hi * lo }, { q: `${d}² =`, ans: d * d }, { q: `${hi * lo} + ${d * d} =`, ans: a * a }],
    tape: [
      { line: `${a}²`, note: `${near > a ? "up" : "down"} ${d} to ${near}, ${near > a ? "down" : "up"} ${d} to ${other}` },
      { line: `${hi} × ${lo} + ${d}²` },
      { line: `${hi * lo} + ${d * d}` },
      { line: `${a * a}`, final: true },
    ],
    answer: a * a,
  };
}

/** Two-digit times two-digit by addition: break up b into tens and ones. */
function mulAdd(a: number, b: number): Worked {
  const t = b - (b % 10);
  const u = b % 10;
  return {
    head: `${a} × ${b}`,
    steps: [{ q: `${t} × ${a} =`, ans: t * a }, { q: `${u} × ${a} =`, ans: u * a }, { q: `${t * a} + ${u * a} =`, ans: a * b }],
    tape: [
      { line: `${a} × ${b}`, note: `(${t} + ${u})` },
      { line: `${t * a} + ${u * a}` },
      { line: `${a * b}`, final: true },
    ],
    answer: a * b,
  };
}

/** Two-digit times two-digit by subtraction: b ends in 8 or 9, so round it up and take back the extra. */
function mulSub(a: number, b: number): Worked {
  const up = Math.ceil(b / 10) * 10;
  const back = up - b;
  return {
    head: `${a} × ${b}`,
    steps: [{ q: `${up} × ${a} =`, ans: up * a }, { q: `${back} × ${a} =`, ans: back * a }, { q: `${up * a} − ${back * a} =`, ans: a * b }],
    tape: [
      { line: `${a} × ${b}`, note: `(${up} − ${back})` },
      { line: `${up * a} − ${back * a}` },
      { line: `${a * b}`, final: true },
    ],
    answer: a * b,
  };
}

/** Pairs of one-digit factors for the factoring method, larger first. */
const FACTORS: Record<number, [number, number]> = {
  12: [6, 2], 14: [7, 2], 15: [5, 3], 16: [8, 2], 18: [9, 2], 21: [7, 3], 24: [8, 3], 27: [9, 3], 28: [7, 4], 32: [8, 4],
  35: [7, 5], 36: [9, 4], 42: [7, 6], 45: [9, 5], 48: [8, 6], 54: [9, 6], 56: [8, 7], 63: [9, 7], 64: [8, 8], 72: [9, 8], 81: [9, 9],
};
const FACTORABLE = Object.keys(FACTORS).map(Number);

/** Two-digit times two-digit by factoring b into two one-digit numbers. */
function mulFactor(a: number, b: number): Worked {
  const [f, g] = FACTORS[b]!;
  return {
    head: `${a} × ${b}`,
    steps: [{ q: `${a} × ${f} =`, ans: a * f }, { q: `${a * f} × ${g} =`, ans: a * b }],
    tape: [
      { line: `${a} × ${b}`, note: `(${f} × ${g})` },
      { line: `${a * f} × ${g}`, note: `${a} × ${f}` },
      { line: `${a * b}`, final: true },
    ],
    answer: a * b,
  };
}

/** Divide by one digit, left to right: how many hundreds, tens and ones of b fit. a divides exactly. */
function divOne(a: number, b: number): Worked {
  const q = a / b;
  const steps: Worked["steps"] = [];
  const tape: TapeRow[] = [{ line: `${a} ÷ ${b}` }];
  let left = a;
  let got = 0;
  for (const p of placesOf(q)) {
    steps.push({ q: `${b} × ${p} =`, ans: b * p });
    left -= b * p;
    got += p;
    tape.push(left ? { line: `${got} and ${left} ÷ ${b} left`, note: `${b} × ${p} = ${b * p}` } : { line: `${q}`, note: `${b} × ${p} = ${b * p}`, final: true });
    if (left) steps.push({ q: `${left + b * p} − ${b * p} =`, ans: left });
  }
  steps.push({ q: `${a} ÷ ${b} =`, ans: q });
  if (!tape.at(-1)!.final) tape.push({ line: `${q}`, final: true });
  return { head: `${a} ÷ ${b}`, steps, tape, answer: q };
}

/** Divide by a two-digit number: find the tens of the answer, take them away, then the ones. a divides exactly. */
function divTwo(a: number, b: number): Worked {
  const q = a / b;
  const t = q - (q % 10);
  const rest = a - b * t;
  return {
    head: `${a} ÷ ${b}`,
    steps: [{ q: `${b} × ${t} =`, ans: b * t }, { q: `${a} − ${b * t} =`, ans: rest }, { q: `${rest} ÷ ${b} =`, ans: q - t }, { q: `${a} ÷ ${b} =`, ans: q }],
    tape: [
      { line: `${a} ÷ ${b}` },
      { line: `${t} and ${rest} ÷ ${b} left`, note: `${b} × ${t} = ${b * t}` },
      { line: `${q}`, note: `${b} × ${q - t} = ${rest}`, final: true },
    ],
    answer: q,
  };
}

/** Divide by halving both numbers until the divisor is one digit. a divides exactly. */
function divHalve(a: number, b: number): Worked {
  const steps: Worked["steps"] = [];
  const tape: TapeRow[] = [{ line: `${a} ÷ ${b}` }];
  let x = a;
  let y = b;
  while (y >= 10 && y % 2 === 0 && x % 2 === 0) {
    steps.push({ q: `half of ${x} =`, ans: x / 2 });
    x /= 2;
    y /= 2;
    tape.push({ line: `${x} ÷ ${y}`, note: "halve both" });
  }
  steps.push({ q: `${x} ÷ ${y} =`, ans: a / b });
  tape.push({ line: `${a / b}`, final: true });
  return { head: `${a} ÷ ${b}`, steps, tape, answer: a / b };
}

/* ----------------------------------------------------------- estimating */

/** A tip in whole dollars: 10% by moving the point, then half of it for 15%, or double it for 20%. */
function tip(pct: 15 | 20) {
  return (a: number, _b: number): Worked => {
    const ten = a / 10;
    const add = pct === 15 ? ten / 2 : ten;
    return {
      head: `A ${pct}% tip on $${a}`,
      steps: [{ q: `10% of $${a} =`, ans: ten }, { q: pct === 15 ? `half of $${ten} =` : `double $${ten} =`, ans: pct === 15 ? add : ten * 2 }, ...(pct === 15 ? [{ q: `$${ten} + $${add} =`, ans: ten + add }] : [])],
      tape: [
        { line: `${pct}% of $${a}` },
        { line: pct === 15 ? `$${ten} + $${add}` : `2 × $${ten}`, note: pct === 15 ? "10% and half of it" : "double the 10%" },
        { line: `${(a * pct) / 100}`, final: true },
      ],
      answer: (a * pct) / 100,
    };
  };
}

/** 25%: halve twice. */
function quarter(a: number, _b: number): Worked {
  return {
    head: `25% of $${a}`,
    steps: [{ q: `half of $${a} =`, ans: a / 2 }, { q: `half of $${a / 2} =`, ans: a / 4 }],
    tape: [{ line: `25% of $${a}` }, { line: `half of $${a / 2}`, note: "halve once" }, { line: `${a / 4}`, note: "halve again", final: true }],
    answer: a / 4,
  };
}

/** Guesstimate a product: move a and b the same amount in opposite directions so one is a multiple of ten. */
function estProduct(a: number, b: number): Worked {
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  const r = Math.round(big / 10) * 10;
  const d = r - big;
  const other = small - d;
  return {
    head: `About how much is ${a} × ${b}?`,
    steps: [{ q: `${big} ${d >= 0 ? "up" : "down"} to ${r}, so ${small} ${d >= 0 ? "down" : "up"} to`, ans: other }, { q: `${r} × ${other} =`, ans: r * other }],
    tape: [
      { line: `${a} × ${b}` },
      { line: `≈ ${r} × ${other}`, note: `move both by ${Math.abs(d)}` },
      { line: `${r * other}`, final: true },
    ],
    answer: r * other,
  };
}

/* ------------------------------------------------------------- checking */

const modSum = (n: number): number => (n === 0 ? 0 : 1 + ((n - 1) % 9));
/** Add a number's digits, and again, until one digit is left. a is the number; b is unused. */
function modSumOf(a: number, _b: number): Worked {
  const steps: Worked["steps"] = [];
  const tape: TapeRow[] = [{ line: `${a}` }];
  let x = a;
  while (x >= 10) {
    const s = [...String(x)].reduce((n, d) => n + +d, 0);
    steps.push({ q: `${[...String(x)].join(" + ")} =`, ans: s });
    tape.push({ line: `${s}`, note: "add the digits", final: s < 10 });
    x = s;
  }
  return { head: `The mod sum of ${a}`, steps, tape, answer: x };
}

/** The mod sum check for a product: multiply the mod sums, reduce, and that is what the answer must reduce to. */
function checkProduct(a: number, b: number): Worked {
  const ma = modSum(a);
  const mb = modSum(b);
  const m = modSum(ma * mb);
  return {
    head: `${a} × ${b} = ${a * b}: what must the answer's mod sum be?`,
    steps: [{ q: `mod sum of ${a} =`, ans: ma }, { q: `mod sum of ${b} =`, ans: mb }, { q: `mod sum of ${ma} × ${mb} =`, ans: m }],
    tape: [
      { line: `${a} × ${b}`, note: `mod sums ${ma} and ${mb}` },
      { line: `${ma} × ${mb} = ${ma * mb}` },
      { line: `${m}`, note: `${a * b} reduces to ${modSum(a * b)} too`, final: true },
    ],
    answer: m,
  };
}

/* ------------------------------------------------------------- deep dives */

/** Three-digit square: round to the nearest hundred both ways, multiply, add the distance squared. */
function squareThree(a: number, _b: number): Worked {
  const near = Math.round(a / 100) * 100;
  const d = Math.abs(a - near);
  const other = a + (a - near);
  return {
    head: `${a}²`,
    steps: [{ q: `${near} × ${other} =`, ans: near * other }, { q: `${d}² =`, ans: d * d }, { q: `${near * other} + ${d * d} =`, ans: a * a }],
    tape: [
      { line: `${a}²`, note: `${near > a ? "up" : "down"} ${d} to ${near}, ${near > a ? "down" : "up"} ${d} to ${other}` },
      { line: `${near * other} + ${d * d}` },
      { line: `${a * a}`, final: true },
    ],
    answer: a * a,
  };
}

const CUBE_LAST = [0, 1, 8, 7, 4, 5, 6, 3, 2, 9]; // the digit whose cube ends in i
/** The cube root of a perfect cube of a two-digit number. a is the cube. */
function cubeRoot(a: number, _b: number): Worked {
  const k = Math.floor(a / 1000);
  let t = 1;
  while ((t + 1) ** 3 <= k) t++;
  const u = CUBE_LAST[a % 10]!;
  return {
    head: `The cube root of ${a.toLocaleString("en-US")}`,
    steps: [{ q: `Tens digit (${k} lies between ${t}³ and ${t + 1}³)`, ans: t }, { q: `Last digit (the cube ends in ${a % 10})`, ans: u }, { q: "Cube root =", ans: t * 10 + u }],
    tape: [
      { line: `${k} | ${String(a % 1000).padStart(3, "0")}`, note: `${t}³ = ${t ** 3}, ${t + 1}³ = ${(t + 1) ** 3}` },
      { line: `${t}_`, note: `ends in ${a % 10}, so ${u}` },
      { line: `${t * 10 + u}`, final: true },
    ],
    answer: t * 10 + u,
  };
}

/** Year code for a year 2000 + x: x plus x ÷ 4 (dropping the remainder), less multiples of 7. */
function yearCode(a: number, _b: number): Worked {
  const x = a - 2000;
  const q = Math.floor(x / 4);
  const c = (x + q) % 7;
  return {
    head: `The year code for ${a}`,
    steps: [{ q: `${x} ÷ 4, dropping the remainder =`, ans: q }, { q: `${x} + ${q} =`, ans: x + q }, { q: `${x + q} less multiples of 7 =`, ans: c }],
    tape: [{ line: `${x} + ${q}`, note: "add a 25% tip, no change" }, { line: `${x + q}` }, { line: `${c}`, note: "take off sevens", final: true }],
    answer: c,
  };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_CODE = [6, 2, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** The day of the week, 0 Sunday to 6 Saturday, for a date in 2001 to 2099. a = year, b = month × 100 + day. */
function dayOfWeek(a: number, b: number): Worked {
  const m = Math.floor(b / 100) - 1;
  const d = b % 100;
  const leap = a % 4 === 0;
  const mc = leap && m < 2 ? MONTH_CODE[m]! - 1 : MONTH_CODE[m]!;
  const x = a - 2000;
  const yc = (x + Math.floor(x / 4)) % 7;
  const day = (mc + d + yc) % 7;
  return {
    head: `${MONTHS[m]} ${d}, ${a}: type the day's number (Sunday 0, Monday 1 … Saturday 6)`,
    steps: [{ q: `Month code for ${MONTHS[m]}${leap && m < 2 ? " (leap year)" : ""}`, ans: mc }, { q: `Year code for ${a}`, ans: yc }, { q: `${mc} + ${d} + ${yc}, less multiples of 7 =`, ans: day }],
    tape: [{ line: `${mc} + ${d} + ${yc}`, note: "month + date + year" }, { line: `${mc + d + yc}` }, { line: `${day}`, note: DAYS[day], final: true }],
    answer: day,
    answerText: `${day}, ${DAYS[day]}`,
    ask: "Day's number:",
  };
}


/**
 * Words from Secrets of Mental Math, Chapter 7, with the consonant sounds the phonetic code reads in
 * them (silent letters drop out: chalk is ch-k). a is the word's place in this list.
 */
const PHONETIC_WORDS: [string, string[], number][] = [
  ["tie", ["t"], 1], ["knee", ["n"], 2], ["dice", ["d", "s"], 10], ["moon", ["m", "n"], 32], ["rain", ["r", "n"], 42],
  ["car", ["k", "r"], 74], ["fish", ["f", "sh"], 86], ["chalk", ["ch", "k"], 67], ["bomb", ["b", "m"], 93], ["lily", ["l", "l"], 55],
  ["finish", ["f", "n", "sh"], 826], ["pilot", ["p", "l", "t"], 951], ["magic", ["m", "j", "k"], 367], ["dog", ["d", "g"], 17],
  ["oven", ["v", "n"], 82], ["cart", ["k", "r", "t"], 741], ["fossil", ["f", "s", "l"], 805], ["banana", ["b", "n", "n"], 922],
  ["garage", ["g", "r", "j"], 746], ["pencil", ["p", "n", "s", "l"], 9205], ["machine", ["m", "sh", "n"], 362],
  ["kaboom", ["k", "b", "m"], 793], ["tiny", ["t", "n"], 12], ["book", ["b", "k"], 97], ["finished", ["f", "n", "sh", "d"], 8261],
];
/** A word back into its number, one consonant sound at a time. b is unused. */
function wordToNumber(a: number, _b: number): Worked {
  const [word, sounds, n] = PHONETIC_WORDS[a]!;
  const digits = String(n);
  return {
    head: `What number is "${word}"?`,
    steps: [{ q: `"${word}" as a number =`, ans: n }],
    tape: [{ line: word }, { line: sounds.join(" · "), note: sounds.map((x, i) => `${x} is ${digits[i]}`).join(", ") }, { line: digits, final: true }],
    answer: n,
  };
}


/* ------------------------------------------------------------- geometry */

/** An angle on a straight line: the other angle makes 180° with it. a is the angle; b unused. */
function angleStraight(a: number, _b: number): Worked {
  return {
    head: `One angle on a straight line is ${a}°. What is the other?`,
    steps: [{ q: `180 − ${a} =`, ans: 180 - a }],
    tape: [{ line: `${a}° + ? = 180°`, note: "a straight line" }, { line: `${180 - a}`, final: true }],
    answer: 180 - a,
  };
}

/** A triangle with two angles known: the third makes 180° with them. */
function angleTriangle(a: number, b: number): Worked {
  return {
    head: `A triangle has angles of ${a}° and ${b}°. What is the third?`,
    steps: [{ q: `${a} + ${b} =`, ans: a + b }, { q: `180 − ${a + b} =`, ans: 180 - a - b }],
    tape: [{ line: `${a}° + ${b}° + ? = 180°` }, { line: `180 − ${a + b}`, note: "the two you know" }, { line: `${180 - a - b}`, final: true }],
    answer: 180 - a - b,
  };
}

/** A line crossing parallels: the inside angle on the same side makes 180° with the one given. */
function angleCoInterior(a: number, _b: number): Worked {
  return {
    head: `A line crosses two parallel lines. One inside angle is ${a}°. What is the inside angle on the same side at the other line?`,
    steps: [{ q: `180 − ${a} =`, ans: 180 - a }],
    tape: [{ line: `${a}° + ? = 180°`, note: "same-side inside angles" }, { line: `${180 - a}`, final: true }],
    answer: 180 - a,
  };
}

/** The angles of an n-sided polygon add to (n − 2) × 180°. a is n. */
function polygonSum(a: number, _b: number): Worked {
  return {
    head: `What do the angles of a ${a}-sided polygon add to, in degrees?`,
    steps: [{ q: `${a} − 2 =`, ans: a - 2 }, { q: `${a - 2} × 180 =`, ans: (a - 2) * 180 }],
    tape: [{ line: `(${a} − 2) × 180°` }, { line: `${a - 2} × 180°`, note: `${a - 2} triangles` }, { line: `${(a - 2) * 180}`, final: true }],
    answer: (a - 2) * 180,
  };
}

/** Each angle of a regular n-sided polygon: the sum, shared equally. a is n. */
function regularAngle(a: number, _b: number): Worked {
  const sum = (a - 2) * 180;
  return {
    head: `Each angle of a regular ${a}-sided polygon, in degrees?`,
    steps: [{ q: `(${a} − 2) × 180 =`, ans: sum }, { q: `${sum} ÷ ${a} =`, ans: sum / a }],
    tape: [{ line: `(${a} − 2) × 180° ÷ ${a}` }, { line: `${sum}° ÷ ${a}`, note: "all angles equal" }, { line: `${sum / a}`, final: true }],
    answer: sum / a,
  };
}

/** Right triangles with whole-number sides: 3-4-5, 5-12-13, 8-15-17, 7-24-25, scaled. */
const TRIPLES: [number, number, number][] = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29]];
const tripleOf = (a: number): [number, number, number] => {
  const [x, y, z] = TRIPLES[a % TRIPLES.length]!;
  const k = Math.floor(a / TRIPLES.length) + 1;
  return [x * k, y * k, z * k];
};
const isqrt = (n: number) => Math.round(Math.sqrt(n));

/** The hypotenuse from the two legs. a picks the triangle. */
function hypotenuse(a: number, _b: number): Worked {
  const [x, y, z] = tripleOf(a);
  return {
    head: `A right triangle has legs ${x} and ${y}. How long is the hypotenuse?`,
    steps: [{ q: `${x}² =`, ans: x * x }, { q: `${y}² =`, ans: y * y }, { q: `${x * x} + ${y * y} =`, ans: z * z }, { q: `√${z * z} =`, ans: z }],
    tape: [{ line: `${x}² + ${y}² = c²` }, { line: `${x * x} + ${y * y} = ${z * z}` }, { line: `c = √${z * z}` }, { line: `${z}`, final: true }],
    answer: z,
  };
}

/** A leg from the hypotenuse and the other leg. a picks the triangle. */
function missingLeg(a: number, _b: number): Worked {
  const [x, y, z] = tripleOf(a);
  return {
    head: `A right triangle has hypotenuse ${z} and one leg ${y}. How long is the other leg?`,
    steps: [{ q: `${z}² =`, ans: z * z }, { q: `${y}² =`, ans: y * y }, { q: `${z * z} − ${y * y} =`, ans: x * x }, { q: `√${x * x} =`, ans: x }],
    tape: [{ line: `a² = ${z}² − ${y}²` }, { line: `${z * z} − ${y * y} = ${x * x}` }, { line: `a = √${x * x}` }, { line: `${x}`, final: true }],
    answer: x,
  };
}

/** Distance between two grid points whose gaps make a whole-number right triangle. a is a seed. */
function gridDistance(a: number, _b: number): Worked {
  const r = rngOf(`grid-distance/${a}`);
  const [x, y, z] = tripleOf(ri(r, 0, 9));
  const [dx, dy] = r() < 0.5 ? [x, y] : [y, x];
  const x1 = ri(r, -9, 9);
  const y1 = ri(r, -9, 9);
  const x2 = x1 + dx;
  const y2 = y1 + dy;
  return {
    head: `How far is it from (${x1}, ${y1}) to (${x2}, ${y2})?`,
    steps: [{ q: `Across: ${x2} − ${x1 < 0 ? `(${x1})` : x1} =`, ans: dx }, { q: `Up: ${y2} − ${y1 < 0 ? `(${y1})` : y1} =`, ans: dy }, { q: `${dx}² + ${dy}² =`, ans: z * z }, { q: `√${z * z} =`, ans: z }],
    tape: [{ line: `across ${dx}, up ${dy}` }, { line: `${dx * dx} + ${dy * dy} = ${z * z}` }, { line: `${z}`, final: true }],
    answer: z,
  };
}

/** Exact multiples for division drills: draw the answer, multiply up. */
const exact = (r: Rng, qlo: number, qhi: number, blo: number, bhi: number): [number, number] => {
  const b = ri(r, blo, bhi);
  return [b * ri(r, qlo, qhi), b];
};
const notRound = (n: number) => n % 10 !== 0;

/* ---------------------------------------------------- percent, ratio and growth */

const dec2 = (n: number) => `0.${String(n).padStart(2, "0")}`;

/** a% of b: multiply, then divide by 100. */
function pctOf(a: number, b: number): Worked {
  const ans = (a * b) / 100;
  return {
    head: `What is ${a}% of ${b}?`,
    steps: [{ q: `${a} × ${b} =`, ans: a * b }, { q: `${a * b} ÷ 100 =`, ans }],
    tape: [{ line: `${dec2(a)} × ${b}`, note: "% to decimal" }, { line: `${a * b} ÷ 100` }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/** a is what percent of b: the part over the total, times 100. */
function pctWhat(a: number, b: number): Worked {
  const ans = (a * 100) / b;
  return {
    head: `${a} is what percent of ${b}?`,
    steps: [{ q: `${a} × 100 =`, ans: a * 100 }, { q: `${a * 100} ÷ ${b} =`, ans }],
    tape: [{ line: `${a} ÷ ${b} × 100`, note: "part ÷ total" }, { line: `${a * 100} ÷ ${b}` }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/** Percent change from a to b, measured against the old number a. */
function pctChange(a: number, b: number): Worked {
  const d = Math.abs(b - a);
  const ans = (d * 100) / a;
  const way = b > a ? "increase" : "decrease";
  return {
    head: `From ${a} to ${b}: what is the percent ${way}?`,
    steps: [{ q: b > a ? `${b} − ${a} =` : `${a} − ${b} =`, ans: d }, { q: `${d} × 100 =`, ans: d * 100 }, { q: `${d * 100} ÷ ${a} =`, ans }],
    tape: [{ line: `change ${d}`, note: "new against old" }, { line: `${d} ÷ ${a} × 100`, note: "over the old number" }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/** Split a total a in the ratio p:q, with b = p × 100 + q. The answer is the first share. */
function ratioSplit(a: number, b: number): Worked {
  const p = Math.floor(b / 100);
  const q = b % 100;
  const n = p + q;
  const one = a / n;
  return {
    head: `Split ${a} in the ratio ${p}:${q}. How big is the first share?`,
    steps: [{ q: `${p} + ${q} =`, ans: n }, { q: `${a} ÷ ${n} =`, ans: one }, { q: `${one} × ${p} =`, ans: one * p }],
    tape: [{ line: `${n} parts`, note: "add the ratio" }, { line: `one part is ${one}` }, { line: `${one * p}`, final: true }],
    answer: one * p,
  };
}

/** Scale a recipe: a = cups × 100 + cookies per cup. How many cookies from b cups? */
function scaleRecipe(a: number, b: number): Worked {
  const cups = Math.floor(a / 100);
  const per = a % 100;
  const made = cups * per;
  return {
    head: `${cups} cups of flour make ${made} cookies. How many cookies from ${b} cups?`,
    steps: [{ q: `${made} ÷ ${cups} =`, ans: per }, { q: `${per} × ${b} =`, ans: per * b }],
    tape: [{ line: `${per} a cup`, note: "unit rate" }, { line: `${per} × ${b}` }, { line: `${per * b}`, final: true }],
    answer: per * b,
  };
}

/** Sale price: price a less b% of it. */
function salePrice(a: number, b: number): Worked {
  const off = (a * b) / 100;
  return {
    head: `A $${a} item is ${b}% off. What is the sale price, in dollars?`,
    steps: [{ q: `${b}% of ${a} =`, ans: off }, { q: `${a} − ${off} =`, ans: a - off }],
    tape: [{ line: `${a} × (1 − ${dec2(b)})` }, { line: `${a} − ${off}`, note: "the discount" }, { line: `${a - off}`, final: true }],
    answer: a - off,
  };
}

/** The original price a, worked back from the sale price after b% off. */
function originalPrice(a: number, b: number): Worked {
  const keep = 100 - b;
  const sale = (a * keep) / 100;
  return {
    head: `After ${b}% off, an item costs $${sale}. What was the original price, in dollars?`,
    steps: [{ q: `100 − ${b} =`, ans: keep }, { q: `${sale} × 100 =`, ans: sale * 100 }, { q: `${sale * 100} ÷ ${keep} =`, ans: a }],
    tape: [{ line: `${sale} is ${keep}% of the price`, note: "what is left" }, { line: `${sale} ÷ ${dec2(keep)}` }, { line: `${a}`, final: true }],
    answer: a,
  };
}

/** Simple interest on a dollars for t years at r%, with b = r × 100 + t. */
function simpleInterest(a: number, b: number): Worked {
  const r = Math.floor(b / 100);
  const t = b % 100;
  const year = (a * r) / 100;
  return {
    head: `Simple interest on $${a} at ${r}% a year for ${t} years, in dollars?`,
    steps: [{ q: `${r}% of ${a} =`, ans: year }, { q: `${year} × ${t} =`, ans: year * t }],
    tape: [{ line: `I = P × r × t` }, { line: `${year} a year × ${t}` }, { line: `${year * t}`, final: true }],
    answer: year * t,
  };
}

/** Compound growth year by year: a dollars at r% for y years, with b = r × 10 + y. */
function compoundYears(a: number, b: number): Worked {
  const r = Math.floor(b / 10);
  const y = b % 10;
  const steps: Worked["steps"] = [];
  let v = a;
  for (let i = 1; i <= y; i++) {
    const next = v + (v * r) / 100;
    steps.push({ q: `Year ${i}: ${v} + ${r}% =`, ans: next });
    v = next;
  }
  return {
    head: `$${a} grows at ${r}% a year, compounded yearly. What is it after ${y} years, in dollars?`,
    steps,
    tape: [{ line: `${a} × ${1 + r / 100} each year` }, ...steps.slice(0, -1).map((st) => ({ line: `${st.ans}` })), { line: `${v}`, final: true }],
    answer: v,
  };
}

/** The rule of 70: money doubles in about 70 ÷ a years at a% a year. */
function ruleOf70(a: number, _b: number): Worked {
  return {
    head: `About how many years does money take to double at ${a}% a year?`,
    steps: [{ q: `70 ÷ ${a} =`, ans: 70 / a }],
    tape: [{ line: `70 ÷ ${a}`, note: "the rule of 70" }, { line: `${70 / a}`, final: true }],
    answer: 70 / a,
  };
}

// ---- algebra ----
const signed = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);

/** Evaluate mx + c at x = a, with b = m × 100 + c. */
function evalLinear(a: number, b: number): Worked {
  const m = Math.floor(b / 100), c = b % 100, mx = m * a;
  return {
    head: `What is ${m}x + ${c} when x = ${a}?`,
    steps: [{ q: `${m} × ${a} =`, ans: mx }, { q: `${mx} + ${c} =`, ans: mx + c }],
    tape: [
      { line: `${m}x + ${c}`, note: `x is ${a}` },
      { line: `${m} × ${a} + ${c}`, note: "put the number in for x" },
      { line: `${mx} + ${c}`, note: "multiply first" },
      { line: `${mx + c}`, note: "then add", final: true },
    ],
    answer: mx + c,
  };
}

/** Collect like terms: px + qx + rx, with a = p × 100 + q and b = r. */
function collectTerms(a: number, b: number): Worked {
  const p = Math.floor(a / 100), q = a % 100, r = b;
  return {
    head: `Simplify ${p}x + ${q}x + ${r}x. How many xs is that?`,
    steps: [{ q: `${p} + ${q} =`, ans: p + q }, { q: `${p + q} + ${r} =`, ans: p + q + r }],
    tape: [
      { line: `${p}x + ${q}x + ${r}x`, note: "all xs, so add the numbers in front" },
      { line: `${p + q}x + ${r}x`, note: `${p} + ${q} = ${p + q}` },
      { line: `${p + q + r}x`, note: `${p + q} + ${r} = ${p + q + r}` },
      { line: `${p + q + r}`, note: "the number of xs", final: true },
    ],
    answer: p + q + r,
    answerText: `${p + q + r}x`,
    ask: "Number of xs:",
  };
}

/** Expand a(x + b): the number term is a × b. */
function expandBracket(a: number, b: number): Worked {
  return {
    head: `Expand ${a}(x + ${b}). It is ${a}x + what?`,
    steps: [{ q: `${a} × ${b} =`, ans: a * b }],
    tape: [
      { line: `${a}(x + ${b})`, note: `${a} times everything in the bracket` },
      { line: `${a} × x + ${a} × ${b}`, note: "multiply each term inside" },
      { line: `${a}x + ${a * b}` },
      { line: `${a * b}`, note: `the number after ${a}x`, final: true },
    ],
    answer: a * b,
    answerText: `${a}x + ${a * b}`,
    ask: `${a}x +`,
  };
}

/** Solve mx + c = r, with a = m × 100 + c and b = r. */
function solveTwoStep(a: number, b: number): Worked {
  const m = Math.floor(a / 100), c = a % 100, x = (b - c) / m;
  return {
    head: `Solve ${m}x + ${c} = ${b}.`,
    steps: [{ q: `Take ${c} from both sides: ${b} − ${c} =`, ans: b - c }, { q: `Divide both sides by ${m}: ${b - c} ÷ ${m} =`, ans: x }],
    tape: [{ line: `${m}x = ${b - c}`, note: "undo the + first" }, { line: `check: ${m} × ${x} + ${c} = ${b}`, note: "then undo the ×, and check" }, { line: `${x}`, final: true }],
    answer: x,
    answerText: `x = ${x}`,
    ask: "x =",
  };
}

/** Solve px − q = sx + t (p > s), with a = p × 100 + q and b = s × 100 + t. */
function solveBothSides(a: number, b: number): Worked {
  const p = Math.floor(a / 100), q = a % 100, s = Math.floor(b / 100), t = b % 100;
  const k = p - s, x = (t + q) / k;
  return {
    head: `Solve ${p}x − ${q} = ${s}x + ${t}.`,
    steps: [
      { q: `Take ${s}x from both sides: ${p} − ${s} =`, ans: k },
      { q: `Add ${q} to both sides: ${t} + ${q} =`, ans: t + q },
      { q: `Divide both sides by ${k}: ${t + q} ÷ ${k} =`, ans: x },
    ],
    tape: [{ line: `${k === 1 ? "" : k}x − ${q} = ${t}`, note: "xs on the left" }, { line: `${k === 1 ? "" : k}x = ${t + q}`, note: "numbers on the right" }, { line: `${x}`, final: true }],
    answer: x,
    answerText: `x = ${x}`,
    ask: "x =",
  };
}

/** d = r × t solved for t: with a = d and b = r, t = d ÷ r. */
function solveForT(a: number, b: number): Worked {
  return {
    head: `Distance = rate × time. You drive ${a} miles at ${b} miles an hour. How many hours?`,
    steps: [{ q: `t = d ÷ r = ${a} ÷ ${b} =`, ans: a / b }],
    tape: [{ line: "d = r × t", note: "divide both sides by r" }, { line: `t = ${a} ÷ ${b}` }, { line: `${a / b}`, final: true }],
    answer: a / b,
  };
}

/** F = 9/5 C + 32 turned around: C = (F − 32) × 5 ÷ 9. a is the Fahrenheit temperature. */
function fToC(a: number, _b: number): Worked {
  const d = a - 32, n = d / 9;
  return {
    head: `It is ${a}°F. What is that in °C? (F = 9/5 × C + 32)`,
    steps: [{ q: `Take 32 from both sides: ${a} − 32 =`, ans: d }, { q: `Divide by 9: ${d} ÷ 9 =`, ans: n }, { q: `Multiply by 5: ${n} × 5 =`, ans: n * 5 }],
    tape: [{ line: "C = (F − 32) × 5 ÷ 9", note: "undo + 32, then × 9/5" }, { line: `(${a} − 32) × 5 ÷ 9` }, { line: `${n * 5}`, final: true }],
    answer: n * 5,
  };
}

/** P = 2L + 2W solved for L: with a = P and b = W, L = (P − 2W) ÷ 2. */
function perimeterLength(a: number, b: number): Worked {
  const d = a - 2 * b;
  return {
    head: `A rectangle has perimeter ${a} and width ${b}. How long is it? (P = 2L + 2W)`,
    steps: [{ q: `Take 2W from both sides: ${a} − ${2 * b} =`, ans: d }, { q: `Divide by 2: ${d} ÷ 2 =`, ans: d / 2 }],
    tape: [{ line: "L = (P − 2W) ÷ 2", note: "solve for L first" }, { line: `(${a} − ${2 * b}) ÷ 2` }, { line: `${d / 2}`, final: true }],
    answer: d / 2,
  };
}

/** Solve px − q < sx + t (p > s): the answer is x < k. a = p × 100 + q, b = s × 100 + t. */
function solveInequality(a: number, b: number): Worked {
  const p = Math.floor(a / 100), q = a % 100, s = Math.floor(b / 100), t = b % 100;
  const k = p - s, x = (t + q) / k;
  return {
    head: `Solve ${p}x − ${q} < ${s}x + ${t}.`,
    steps: [
      { q: `Take ${s}x from both sides: ${p} − ${s} =`, ans: k },
      { q: `Add ${q} to both sides: ${t} + ${q} =`, ans: t + q },
      { q: `Divide by ${k} (positive, so < stays): x < ?`, ans: x },
    ],
    tape: [{ line: `${k === 1 ? "" : k}x − ${q} < ${t}` }, { line: `${k === 1 ? "" : k}x < ${t + q}` }, { line: `x < ${x}`, note: "so x is less than" }, { line: `${x}`, final: true }],
    answer: x,
    answerText: `x < ${x}`,
    ask: "x <",
  };
}

/** Solve −mx < −r: dividing by −m reverses the sign, so x > r ÷ m. a = m, b = r. */
function flipInequality(a: number, b: number): Worked {
  return {
    head: `Solve −${a}x < −${b}.`,
    steps: [{ q: `Divide both sides by −${a} and reverse the sign: x > ?`, ans: b / a }],
    tape: [{ line: `−${a}x < −${b}`, note: "dividing by a negative" }, { line: `x > ${b} ÷ ${a}`, note: "the sign turns round" }, { line: `x > ${b / a}`, note: "so x is more than" }, { line: `${b / a}`, final: true }],
    answer: b / a,
    answerText: `x > ${b / a}`,
    ask: "x >",
  };
}

/** A fee plus a rate per item within a budget: the most whole items. a = budget, b = fee × 100 + rate. */
function budgetCount(a: number, b: number): Worked {
  const fee = Math.floor(b / 100), rate = b % 100, left = a - fee, n = Math.floor(left / rate);
  return {
    head: `A gym costs $${fee} a month plus $${rate} a class. Your budget is $${a}. At most how many classes?`,
    steps: [{ q: `${fee} + ${rate}n ≤ ${a}, so ${rate}n ≤ ${a} − ${fee} =`, ans: left }, { q: `Whole classes in ${left} ÷ ${rate}:`, ans: n }],
    tape: [{ line: `${fee} + ${rate}n ≤ ${a}` }, { line: `n ≤ ${left} ÷ ${rate}`, note: "round down: whole classes" }, { line: `${n}`, final: true }],
    answer: n,
  };
}

/** Slope between (x1, y1) and (x2, y2), each packed as x × 10 + y. */
function slopeTwoPoints(a: number, b: number): Worked {
  const x1 = Math.floor(a / 10), y1 = a % 10, x2 = Math.floor(b / 10), y2 = b % 10;
  const rise = y2 - y1, run = x2 - x1;
  return {
    head: `What is the slope of the line through (${x1}, ${y1}) and (${x2}, ${y2})?`,
    steps: [{ q: `Rise: ${y2} − ${y1} =`, ans: rise }, { q: `Run: ${x2} − ${x1} =`, ans: run }, { q: `Slope: ${rise} ÷ ${run} =`, ans: rise / run }],
    tape: [{ line: "slope = rise ÷ run" }, { line: `(${y2} − ${y1}) ÷ (${x2} − ${x1})` }, { line: `${rise / run}`, final: true }],
    answer: rise / run,
  };
}

/** Where two pay offers meet: base A + rate A × n = base B + rate B × n. a = baseA − baseB (in $), b = rateB × 100 + rateA. */
function twoOffers(a: number, b: number): Worked {
  const rb = Math.floor(b / 100), ra = b % 100, baseB = 10000, baseA = baseB + a, n = a / (rb - ra);
  return {
    head: `Job A pays $${baseA.toLocaleString("en-US")} plus $${ra} a sale; job B pays $${baseB.toLocaleString("en-US")} plus $${rb} a sale. At how many sales do they pay the same?`,
    steps: [
      { q: `Difference in base pay: ${baseA} − ${baseB} =`, ans: a },
      { q: `Difference per sale: ${rb} − ${ra} =`, ans: rb - ra },
      { q: `${a} ÷ ${rb - ra} =`, ans: n },
    ],
    tape: [{ line: `${baseA} + ${ra}n = ${baseB} + ${rb}n` }, { line: `${a} = ${rb - ra}n`, note: "collect like terms" }, { line: `${n}`, final: true }],
    answer: n,
  };
}

/** x + y = s and x − y = d: add to eliminate y. a = s, b = d. The answer is y. */
function systemAdd(a: number, b: number): Worked {
  const x = (a + b) / 2, y = a - x;
  return {
    head: `x + y = ${a} and x − y = ${b}. Find x, then y.`,
    steps: [{ q: `Add the equations, the ys cancel: 2x = ${a} + ${b} =`, ans: a + b }, { q: `x = ${a + b} ÷ 2 =`, ans: x }, { q: `y = ${a} − ${x} =`, ans: y }],
    tape: [{ line: `2x = ${a + b}`, note: "add: y − y is 0" }, { line: `x = ${x}`, note: "put x back in the first" }, { line: `${y}`, final: true }],
    answer: y,
    answerText: `x = ${x}, y = ${y}`,
    ask: "y =",
  };
}

/** x² − (m + n)x + mn = 0 by factoring, with a = m × 100 + n and m < n. The answer is the larger solution. */
function factorQuadratic(a: number, _b: number): Worked {
  const m = Math.floor(a / 100), n = a % 100;
  return {
    head: `Solve x² − ${m + n}x + ${m * n} = 0. Find two numbers that multiply to ${m * n} and add to ${m + n}.`,
    steps: [{ q: "The smaller number:", ans: m }, { q: "The larger number:", ans: n }],
    tape: [{ line: `(x − ${m})(x − ${n}) = 0`, note: "check: multiply back" }, { line: `x − ${m} = 0 or x − ${n} = 0`, note: "one factor must be 0" }, { line: `x = ${m} or x = ${n}`, note: "the larger:" }, { line: `${n}`, final: true }],
    answer: n,
    answerText: `x = ${m} or x = ${n}`,
    ask: "The larger x =",
  };
}

/** x² = k with k a perfect square: x = ±√k. a = k. */
function squareRootSolve(a: number, _b: number): Worked {
  const r = Math.round(Math.sqrt(a));
  return {
    head: `Solve x² = ${a}.`,
    steps: [{ q: `What number times itself is ${a}?`, ans: r }],
    tape: [{ line: `x² = ${a}` }, { line: `x = ${r} or x = −${r}`, note: "both square to " + a }, { line: `x = ±${r}` }, { line: `${r}`, final: true }],
    answer: r,
    answerText: `x = ±${r}`,
    ask: "x = ±",
  };
}

/* ---------------------------------------------------- statistics and risk */

/** A short list packed two digits a number, first number leftmost: [4, 5, 60] is 40560. */
export const listOf = (a: number, n: number): number[] => {
  const xs: number[] = [];
  for (let i = 0; i < n; i++) {
    xs.unshift(a % 100);
    a = Math.floor(a / 100);
  }
  return xs;
};
const packList = (xs: number[]) => xs.reduce((s, x) => s * 100 + x, 0);
const sumOf = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** The mean of b numbers packed in a: add them all, then share the total equally. */
function meanOf(a: number, b: number): Worked {
  const xs = listOf(a, b);
  const sum = sumOf(xs);
  const ans = sum / b;
  return {
    head: `What is the mean of ${xs.join(", ")}?`,
    steps: [{ q: `${xs.join(" + ")} =`, ans: sum }, { q: `${sum} ÷ ${b} =`, ans }],
    tape: [{ line: `total ${sum}`, note: "add them all" }, { line: `${sum} ÷ ${b}`, note: "share it equally" }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/** The median of b numbers packed in a: put them in order and take the middle one, or the middle two halved. */
function medianOf(a: number, b: number): Worked {
  const s = [...listOf(a, b)].sort((x, y) => x - y);
  if (b % 2 === 1) {
    const m = s[(b - 1) / 2]!;
    return {
      head: `What is the median of ${listOf(a, b).join(", ")}?`,
      steps: [{ q: `In order: ${s.join(", ")}. The middle number is`, ans: m }],
      tape: [{ line: s.join(", "), note: "put them in order" }, { line: `number ${(b + 1) / 2} of ${b}`, note: "the middle one" }, { line: `${m}`, final: true }],
      answer: m,
    };
  }
  const lo = s[b / 2 - 1]!, hi = s[b / 2]!;
  const m = (lo + hi) / 2;
  return {
    head: `What is the median of ${listOf(a, b).join(", ")}?`,
    steps: [{ q: `In order: ${s.join(", ")}. The two middle numbers add to`, ans: lo + hi }, { q: `${lo + hi} ÷ 2 =`, ans: m }],
    tape: [{ line: s.join(", "), note: "put them in order" }, { line: `(${lo} + ${hi}) ÷ 2`, note: "two middle numbers" }, { line: `${m}`, final: true }],
    answer: m,
  };
}

/** A 1 in a chance, among b people: how many would you expect? */
function oneInX(a: number, b: number): Worked {
  const ans = b / a;
  return {
    head: `A 1 in ${a} chance. Out of ${b.toLocaleString("en-US")} people, how many would you expect?`,
    steps: [{ q: `${b} ÷ ${a} =`, ans }],
    tape: [{ line: `${b} ÷ ${a}`, note: "people ÷ the X in 1 in X" }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/** An a% chance, among b people: how many would you expect? */
function expectedPct(a: number, b: number): Worked {
  const ans = (a * b) / 100;
  return {
    head: `A ${a}% chance. Out of ${b.toLocaleString("en-US")} people, how many would you expect?`,
    steps: [{ q: `${b} ÷ 100 =`, ans: b / 100 }, { q: `${b / 100} × ${a} =`, ans }],
    tape: [{ line: `${b / 100} in each 100`, note: "per 100 people" }, { line: `${b / 100} × ${a}` }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/**
 * 1,000 people tested, a of them ill; b = sensitivity × 100 + false-positive rate (both in %).
 * How many test positive in all? The tree: ill and caught, plus well but flagged.
 */
function testPositives(a: number, b: number): Worked {
  const sens = Math.floor(b / 100), fpr = b % 100;
  const tp = (a * sens) / 100, well = 1000 - a, fp = (well * fpr) / 100;
  const ans = tp + fp;
  return {
    head: `Of 1,000 people tested, ${a} have the disease. The test catches ${sens}% of them, and wrongly flags ${fpr}% of the people without it. How many test positive in all?`,
    steps: [{ q: `${sens}% of ${a} =`, ans: tp }, { q: `1,000 − ${a} =`, ans: well }, { q: `${fpr}% of ${well} =`, ans: fp }, { q: `${tp} + ${fp} =`, ans }],
    tape: [{ line: `ill ${a}: ${tp} positive`, note: "true positives" }, { line: `well ${well}: ${fp} positive`, note: "false alarms" }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/** A risk of a in 1,000 goes up by b% (relative). What is the new risk, in 1,000? */
function riskNew(a: number, b: number): Worked {
  const extra = (a * b) / 100;
  const ans = a + extra;
  return {
    head: `A risk of ${a} in 1,000 goes up by ${b}%. What is the new risk, out of 1,000?`,
    steps: [{ q: `${b}% of ${a} =`, ans: extra }, { q: `${a} + ${extra} =`, ans }],
    tape: [{ line: `${extra} extra in 1,000`, note: "the absolute increase" }, { line: `${a} + ${extra}` }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/** A risk goes from a to b in 1,000. What is the relative change, in %? */
function riskRelative(a: number, b: number): Worked {
  const d = Math.abs(b - a);
  const ans = (d * 100) / a;
  return {
    head: `A risk goes from ${a} to ${b} in 1,000. What is the relative ${b > a ? "increase" : "reduction"}, in %?`,
    steps: [{ q: b > a ? `${b} − ${a} =` : `${a} − ${b} =`, ans: d }, { q: `${d} × 100 =`, ans: d * 100 }, { q: `${d * 100} ÷ ${a} =`, ans }],
    tape: [{ line: `${d} in 1,000`, note: "the absolute change" }, { line: `${d} ÷ ${a} × 100`, note: "over the old risk" }, { line: `${ans}`, final: true }],
    answer: ans,
  };
}

/** Risk a in 1,000 without the treatment, b in 1,000 with it: how many people must take it for one to benefit? */
function numberNeeded(a: number, b: number): Worked {
  const d = a - b;
  const ans = 1000 / d;
  return {
    head: `Without the treatment ${a} in 1,000 have the event; with it, ${b} in 1,000. How many people need treating for one to avoid it?`,
    steps: [{ q: `${a} − ${b} =`, ans: d }, { q: `1,000 ÷ ${d} =`, ans }],
    tape: [{ line: `${d} fewer in 1,000`, note: "the absolute reduction" }, { line: `1,000 ÷ ${d}` }, { line: `${ans}`, final: true }],
    answer: ans,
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
  // lesson 3, multiplying by one digit
  "mul-2x1": { make: (r) => until(r, (r) => [ri(r, 12, 98), ri(r, 3, 9)], (a) => notRound(a)), work: mulPlaces },
  "mul-3x1": { make: (r) => until(r, (r) => [ri(r, 112, 988), ri(r, 3, 9)], (a) => notRound(a) && a % 100 >= 10), work: mulPlaces },
  "times-11": { make: (r) => until(r, (r) => [ri(r, 12, 98), 11], (a) => notRound(a)), work: timesEleven },
  "square-five": { make: (r) => { const a = ri(r, 1, 9) * 10 + 5; return [a, a]; }, work: sameFirst },
  "same-first": { make: (r) => { const d = ri(r, 1, 9); const u = ri(r, 1, 9); return [d * 10 + u, d * 10 + 10 - u]; }, work: sameFirst },
  // lesson 4, dividing
  "div-one": { make: (r) => until(r, (r) => exact(r, 12, 299, 3, 9), (a) => a >= 100), work: divOne },
  "div-two": { make: (r) => until(r, (r) => exact(r, 12, 89, 12, 39), (a, b) => notRound(b) && (a / b) % 10 !== 0), work: divTwo },
  "div-halve": { make: (r) => until(r, (r) => exact(r, 12, 99, 12, 36), (a, b) => b % 4 === 0 && a % 4 === 0), work: divHalve },
  // lesson 5, estimating
  "tip-15": { make: (r) => [ri(r, 2, 19) * 20, 0], work: tip(15) },
  "tip-20": { make: (r) => [ri(r, 2, 19) * 10, 0], work: tip(20) },
  "tip-25": { make: (r) => [ri(r, 3, 49) * 4, 0], work: quarter },
  "est-product": { make: (r) => until(r, (r) => [ri(r, 41, 98), ri(r, 41, 98)], (a, b) => { const big = Math.max(a, b); const d = Math.round(big / 10) * 10 - big; return a !== b && notRound(big) && Math.abs(d) <= 3; }), work: estProduct },
  // lesson 6, two-digit products
  "square-two": { make: (r) => until(r, (r) => { const a = ri(r, 11, 99); return [a, a]; }, (a) => notRound(a)), work: squareTwo },
  "mul-2x2-add": { make: (r) => until(r, (r) => [ri(r, 21, 98), ri(r, 21, 98)], (a, b) => notRound(a) && notRound(b) && b % 10 <= 3), work: mulAdd },
  "mul-2x2-sub": { make: (r) => until(r, (r) => [ri(r, 12, 98), ri(r, 18, 99)], (a, b) => notRound(a) && b % 10 >= 8), work: mulSub },
  "mul-factor": { make: (r) => until(r, (r) => [ri(r, 12, 98), FACTORABLE[ri(r, 0, FACTORABLE.length - 1)]!], (a) => notRound(a)), work: mulFactor },
  // lesson 7, checking an answer
  "mod-sum": { make: (r) => [ri(r, 1000, 99999), 0], work: modSumOf },
  "check-product": { make: (r) => [ri(r, 12, 98), ri(r, 12, 98)], work: checkProduct },
  // deep dives
  "square-three": { make: (r) => until(r, (r) => { const a = ri(r, 101, 999); return [a, a]; }, (a) => Math.abs(a - Math.round(a / 100) * 100) <= 30 && notRound(a)), work: squareThree },
  "cube-root": { make: (r) => { const n = ri(r, 11, 99); return [n ** 3, 0]; }, work: cubeRoot },
  "year-code": { make: (r) => [ri(r, 2001, 2099), 0], work: yearCode },
  "word-number": { make: (r) => [ri(r, 0, PHONETIC_WORDS.length - 1), 0], work: wordToNumber },
  "day-of-week": { make: (r) => { const m = ri(r, 1, 12); const y = ri(r, 2001, 2099); return [y, m * 100 + ri(r, 1, MONTH_DAYS[m - 1]!)]; }, work: dayOfWeek },
  // geometry: missing angles
  "angle-straight": { make: (r) => [ri(r, 3, 33) * 5, 0], work: angleStraight },
  "angle-triangle": { make: (r) => until(r, (r) => [ri(r, 4, 30) * 5, ri(r, 4, 30) * 5], (a, b) => a + b <= 170), work: angleTriangle },
  "angle-co-interior": { make: (r) => [ri(r, 7, 29) * 5, 0], work: angleCoInterior },
  "polygon-sum": { make: (r) => [ri(r, 4, 12), 0], work: polygonSum },
  "regular-angle": { make: (r) => [[3, 4, 5, 6, 8, 9, 10, 12][ri(r, 0, 7)]!, 0], work: regularAngle },
  // geometry: using Pythagoras
  "hypotenuse": { make: (r) => [ri(r, 0, 14), 0], work: hypotenuse },
  "missing-leg": { make: (r) => [ri(r, 0, 14), 0], work: missingLeg },
  "grid-distance": { make: (r) => [ri(r, 0, SEED_MAX), 0], work: gridDistance },
  // percent, ratio and growth
  "pct-of": { make: (r) => until(r, (r) => [ri(r, 1, 19) * 5, ri(r, 1, 20) * 20], (a, b) => (a * b) % 100 === 0), work: pctOf },
  "pct-what": { make: (r) => { const b = [20, 25, 40, 50, 80, 200, 250, 400, 500][ri(r, 0, 8)]!; return until(r, (r) => [(b * ri(r, 1, 19) * 5) / 100, b], (a) => Number.isInteger(a)); }, work: pctWhat },
  "pct-up": { make: (r) => { const a = [20, 40, 50, 80, 200, 400, 500][ri(r, 0, 6)]!; return until(r, (r) => [a, a + (a * ri(r, 1, 30) * 5) / 100], (_a, b) => Number.isInteger(b)); }, work: pctChange },
  "pct-down": { make: (r) => { const a = [20, 40, 50, 80, 200, 400, 500][ri(r, 0, 6)]!; return until(r, (r) => [a, a - (a * ri(r, 1, 18) * 5) / 100], (_a, b) => Number.isInteger(b)); }, work: pctChange },
  "ratio-split": { make: (r) => { const p = ri(r, 1, 7), q = ri(r, 1, 5); return [(p + q) * ri(r, 2, 25) * 10, p * 100 + q]; }, work: ratioSplit },
  "scale-recipe": { make: (r) => [ri(r, 2, 6) * 100 + ri(r, 2, 8) * 5, ri(r, 7, 30)], work: scaleRecipe },
  "sale-price": { make: (r) => until(r, (r) => [ri(r, 1, 25) * 20, ri(r, 1, 15) * 5], (a, b) => (a * b) % 100 === 0), work: salePrice },
  "original-price": { make: (r) => until(r, (r) => [ri(r, 1, 25) * 20, ri(r, 1, 15) * 5], (a, b) => (a * (100 - b)) % 100 === 0), work: originalPrice },
  "simple-interest": { make: (r) => [ri(r, 1, 50) * 100, ri(r, 1, 9) * 100 + ri(r, 1, 10)], work: simpleInterest },
  "compound-years": { make: (r) => [ri(r, 1, 5) * 1000, [10, 20][ri(r, 0, 1)]! * 10 + ri(r, 2, 3)], work: compoundYears },
  "rule-70": { make: (r) => [[1, 2, 5, 7, 10, 14, 35][ri(r, 0, 6)]!, 0], work: ruleOf70 },
  // algebra
  "eval-linear": { make: (r) => [ri(r, 2, 12), ri(r, 2, 9) * 100 + ri(r, 1, 20)], work: evalLinear },
  "collect-terms": { make: (r) => [ri(r, 2, 9) * 100 + ri(r, 2, 9), ri(r, 1, 9)], work: collectTerms },
  "expand-bracket": { make: (r) => [ri(r, 2, 9), ri(r, 2, 12)], work: expandBracket },
  "solve-two-step": { make: (r) => { const m = ri(r, 2, 9), c = ri(r, 1, 30), x = ri(r, 2, 15); return [m * 100 + c, m * x + c]; }, work: solveTwoStep },
  "solve-both-sides": { make: (r) => until(r, (r) => { const s = ri(r, 1, 6), k = ri(r, 1, 4), q = ri(r, 1, 20), x = ri(r, 2, 12); return [(s + k) * 100 + q, s * 100 + (k * x - q)]; }, (a, b) => { const q = a % 100, k = Math.floor(a / 100) - Math.floor(b / 100); return b % 100 >= 1 && (b % 100 + q) % k === 0 && Math.floor(b / 100) >= 1; }), work: solveBothSides },
  "solve-for-t": { make: (r) => { const rate = ri(r, 3, 14) * 5, t = ri(r, 2, 9); return [rate * t, rate]; }, work: solveForT },
  "f-to-c": { make: (r) => [32 + 9 * ri(r, 1, 20), 0], work: fToC },
  "perimeter-length": { make: (r) => { const w = ri(r, 2, 20), l = ri(r, w + 1, 40); return [2 * l + 2 * w, w]; }, work: perimeterLength },
  "solve-inequality": { make: (r) => until(r, (r) => { const s = ri(r, 1, 6), k = ri(r, 1, 4), q = ri(r, 1, 20), x = ri(r, 2, 12); return [(s + k) * 100 + q, s * 100 + (k * x - q)]; }, (a, b) => { const q = a % 100, k = Math.floor(a / 100) - Math.floor(b / 100); return b % 100 >= 1 && (b % 100 + q) % k === 0 && Math.floor(b / 100) >= 1; }), work: solveInequality },
  "flip-inequality": { make: (r) => { const m = ri(r, 2, 9); return [m, m * ri(r, 2, 12)]; }, work: flipInequality },
  "budget-count": { make: (r) => [ri(r, 6, 20) * 10 + ri(r, 0, 9), ri(r, 1, 5) * 1000 + ri(r, 3, 12)], work: budgetCount },
  "slope-points": { make: (r) => until(r, (r) => { const x1 = ri(r, 0, 4), y1 = ri(r, 0, 3), run = ri(r, 1, 3), m = ri(r, 1, 3); return [x1 * 10 + y1, (x1 + run) * 10 + y1 + m * run]; }, (a, b) => { const rise = (b % 10) - (a % 10), run = Math.floor(b / 10) - Math.floor(a / 10); return rise > 0 && run > 0 && rise % run === 0 && b < 100; }), work: slopeTwoPoints },
  "two-offers": { make: (r) => { const ra = ri(r, 1, 6) * 5, d = ri(r, 1, 6) * 5; return [d * ri(r, 4, 60) * 10, (ra + d) * 100 + ra]; }, work: twoOffers },
  "system-add": { make: (r) => { const x = ri(r, 4, 15), y = ri(r, 1, x - 1); return [x + y, x - y]; }, work: systemAdd },
  "factor-quadratic": { make: (r) => { const m = ri(r, 1, 8); return [m * 100 + ri(r, m + 1, 12), 0]; }, work: factorQuadratic },
  "square-root-solve": { make: (r) => { const k = ri(r, 2, 15); return [k * k, 0]; }, work: squareRootSolve },
  // statistics and risk
  "mean-of": { make: (r) => until(r, (r) => { const n = ri(r, 4, 5); return [packList(Array.from({ length: n }, () => ri(r, 1, 40))), n]; }, (a, b) => sumOf(listOf(a, b)) % b === 0), work: meanOf },
  "median-of": { make: (r) => until(r, (r) => { const n = ri(r, 5, 6); return [packList(Array.from({ length: n }, () => ri(r, 1, 60))), n]; }, (a, b) => { const s = [...listOf(a, b)].sort((x, y) => x - y); return b % 2 === 1 || (s[b / 2 - 1]! + s[b / 2]!) % 2 === 0; }), work: medianOf },
  "one-in-x": { make: (r) => { const x = [4, 5, 8, 10, 20, 25, 40, 50, 100, 200][ri(r, 0, 9)]!; return [x, x * ri(r, 1, 20) * [1, 5, 10][ri(r, 0, 2)]!]; }, work: oneInX },
  "expected-pct": { make: (r) => [ri(r, 1, 40), ri(r, 1, 20) * 100], work: expectedPct },
  "test-positives": { make: (r) => until(r, (r) => [ri(r, 1, 10) * 10, [80, 90, 95][ri(r, 0, 2)]! * 100 + [5, 10, 20][ri(r, 0, 2)]!], (a, b) => (a * Math.floor(b / 100)) % 100 === 0 && ((1000 - a) * (b % 100)) % 100 === 0), work: testPositives },
  "risk-new": { make: (r) => until(r, (r) => [ri(r, 1, 20) * 10, ri(r, 1, 20) * 5], (a, b) => (a * b) % 100 === 0), work: riskNew },
  "risk-relative": { make: (r) => until(r, (r) => { const a = ri(r, 1, 20) * 10; return [a, a + (r() < 0.5 ? -1 : 1) * ri(r, 1, 18) * 5 * a / 100]; }, (a, b) => Number.isInteger(b) && b > 0 && b !== a), work: riskRelative },
  "number-needed": { make: (r) => { const d = [5, 10, 20, 25, 40, 50, 100][ri(r, 0, 6)]!; const b = ri(r, 1, 30) * 5; return [b + d, b]; }, work: numberNeeded },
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
  // Mahjong lessons 4 to 11
  ...MAHJONG_DRILLS,
};

export { rngOf };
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
