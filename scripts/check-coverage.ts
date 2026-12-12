/**
 * Requirement coverage (spec: "Checks"). Every requirement a finished phase claims has at least one
 * test whose name starts with its id, such as it("S8 a crash at ... ").
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Requirements by the phase that delivers them. A phase is added here when it is built. */
export const PHASES: Record<number, string[]> = {
  1: ["L1", "S1", "S2", "S3", "S4", "S5", "S6", "S8", "S11", "T10", "A1"],
  2: ["R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8", "R11", "T1", "T2", "T3", "T6", "T7", "T8", "T9", "S7"],
  3: ["L3", "L5", "S9", "T4", "T5"],
  4: ["L2", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "S10"],
  5: ["G1", "G2", "G3", "G4", "G5", "G6", "G7", "R9", "R10"],
  6: ["L4"], // Skill lessons, with mental math as the first Skill prototype (Barb, 3 December)
  7: ["A10", "A11"], // approvals in one place (Barb, 4 December)
  8: ["B1", "B2", "B3", "B4", "B5", "B6"], // Book topics, piloted on Outlive (Barb, 6 December)
  9: ["P1", "P2", "P3", "P4", "P5"], // the iPhone app, laid out for her Duo (Barb, 6 December; docs/phone-app.md)
  10: ["V1", "V2", "V3", "V4", "V5", "V6", "V7"], // the Library: her book summaries from the vault, read only (Barb, 10 December; docs/library.md)
  11: ["C1", "C3", "C4", "C5", "C6"], // new books and lessons with no pull request (Barb, 12 December; docs/content-folder.md)
  12: ["K1", "K2", "K3", "K4", "K5", "K6", "K7", "K8"], // Add a book: one Start for a summary, course or fiction guide (Barb, 12 December; docs/add-a-book.md)
};

const files = ["tests/unit", "tests/e2e"].flatMap((d) => {
  try {
    return readdirSync(d).filter((f) => /\.(test|spec)\.ts$/.test(f)).map((f) => join(d, f));
  } catch {
    return [];
  }
});
const names = files.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/\b(?:it|test)\(\s*[`"']([A-Z]\d+)\s/g)].map((m) => m[1]!));
const covered = new Map<string, number>();
for (const n of names) covered.set(n, (covered.get(n) ?? 0) + 1);

const missing = Object.values(PHASES).flat().filter((id) => !covered.has(id));
for (const [phase, ids] of Object.entries(PHASES)) console.log(`Phase ${phase}: ${ids.map((id) => `${id} (${covered.get(id) ?? 0})`).join(", ")}`);
if (missing.length) {
  console.error(`No test names these requirements: ${missing.join(", ")}`);
  process.exit(1);
}
console.log("Requirement coverage passed.");
