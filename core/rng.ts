import { fnv1a } from "./fingerprint.ts";

export type Rng = () => number;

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
/** A whole number from lo to hi, both included. */
export const ri = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

/** A shuffled copy. */
export function shuffled<T>(r: Rng, xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
