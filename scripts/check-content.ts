/**
 * The content check (spec: "Checks"). Fails on any lesson statement that does not trace to a
 * source passage, any quote not found in the notes, and any broken reference.
 *   npm run check:content                  the content alone
 *   npm run check:content -- --record      also her record's approvals (on her Mac)
 *   npm run check:content -- --branch main only content/ may differ from main (authoring branches)
 */
import { execFileSync } from "node:child_process";
import { checkContent } from "../core/check.ts";
import { loadContent } from "../server/content.ts";

const args = process.argv.slice(2);
const { set, errors } = loadContent();
const opts: Parameters<typeof checkContent>[1] = {};

if (args.includes("--record")) {
  const { openStore } = await import("../server/store.ts");
  opts.record = openStore().read();
}
const bi = args.indexOf("--branch");
if (bi >= 0) {
  const base = args[bi + 1] ?? "main";
  opts.changedFiles = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" }).split("\n").filter(Boolean);
}

errors.push(...checkContent(set, opts));
const lessons = set.reduce((n, t) => n + t.lessons.length, 0);
if (errors.length) {
  console.error(`Content check failed (${errors.length}):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`Content check passed: ${set.length} topic(s), ${lessons} lesson(s).`);
