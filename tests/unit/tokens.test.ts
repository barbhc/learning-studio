import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Reads tokens.css: each colour token as its light and dark value. */
function tokens(): Record<string, { light: string; dark: string }> {
  const css = readFileSync("app/styles/tokens.css", "utf8");
  const out: Record<string, { light: string; dark: string }> = {};
  for (const m of css.matchAll(/--([a-z-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi)) out[m[1]!] = { light: m[2]!, dark: m[3]! };
  for (const m of css.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/gi)) out[m[1]!] = { light: m[2]!, dark: m[2]! };
  return out;
}

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

// Every text colour on every surface it is drawn on.
const PAIRS: [string, string[]][] = [
  ["ink", ["surface", "panel", "tint"]],
  ["muted", ["surface", "panel", "tint"]],
  ["accent", ["surface", "panel", "tint"]],
  ["gold", ["surface", "panel"]],
  ["water", ["surface", "panel"]], // the Updated label of a fact check (B4)
  ["good", ["surface", "panel"]],
  ["bad", ["surface", "panel"]],
  ["on-fill", ["accent-fill"]],
  // the marks and numbers drawn on a mahjong tile
  ["tile-blue", ["tile-face"]],
  ["tile-green", ["tile-face"]],
  ["tile-red", ["tile-face"]],
  ["tile-index", ["tile-face"]],
];

describe("design tokens", () => {
  const t = tokens();
  for (const [fg, bgs] of PAIRS)
    for (const bg of bgs)
      for (const mode of ["light", "dark"] as const)
        it(`S11 ${fg} on ${bg} has at least 4.5:1 contrast in ${mode}`, () => {
          expect(t[fg], fg).toBeDefined();
          expect(t[bg], bg).toBeDefined();
          expect(ratio(t[fg]![mode], t[bg]![mode])).toBeGreaterThanOrEqual(4.5);
        });

  it("S11 the type scale has six steps and nothing under 12px", () => {
    const css = readFileSync("app/styles/tokens.css", "utf8");
    const sizes = [...css.matchAll(/--t-[a-z0-9]+:\s*([\d.]+)rem/g)].map((m) => Number(m[1]) * 16);
    expect(sizes).toHaveLength(6);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
  });
});
