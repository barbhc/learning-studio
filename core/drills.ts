import { fnv1a } from "./fingerprint.ts";

/**
 * The registry of drills (Skill lessons, L4). A drill makes arithmetic problems of one kind and
 * works each one through in the steps a lesson teaches. It holds no facts about the method: every
 * sentence a lesson shows about it is a claim in the lesson. The numbers come from a seed, so the
 * server can make the same problem the page shows and grade the answer itself.
 */

export type Problem = { drill: string; a: number; b: number };
export type TapeRow = { line: string; note?: string; held?: number; final?: boolean };
/** A problem worked through: what is asked, the steps she types, and the model tape. */
export type Worked = { head: string; steps: { q: string; ans: number }[]; tape: TapeRow[]; answer: number };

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
