/**
 * C6 (docs/content-folder.md): copy the repository's checked content into the live content folder in
 * iCloud Drive, so the Mac and the iPhone pick up a new book or lesson with no pull request and no
 * rebuild. Refuses to copy anything when the content check fails.
 *   npm run publish-content                     every topic
 *   npm run publish-content -- --topic outlive  one topic
 *   npm run publish-content -- --to <folder>    another topics folder (the tests use this)
 *   npm run publish-content -- --dry            say what would change, change nothing
 * Only content files (topic.json, ideas.json, lessons/*.json, notes/*.md) are written. A content
 * file the repository no longer has is removed from that topic's folder, and named.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { checkContent } from "../core/check.ts";
import { CONTENT_DIR, defaultLiveDir, loadContent, readContentFiles } from "../server/content.ts";

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const to = opt("--to") ?? defaultLiveDir();
const only = opt("--topic");
const dry = args.includes("--dry");

const { set, errors } = loadContent(CONTENT_DIR);
errors.push(...checkContent(set));
if (errors.length) {
  console.error(`Not copied: the content check failed (${errors.length}).`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}

const from = readContentFiles(CONTENT_DIR);
const there = existsSync(to) ? readContentFiles(to) : new Map<string, string>();
const topics = only ? [only] : [...new Set([...from.keys()].map((p) => p.split("/")[0]!))];
if (only && !from.has(`${only}/topic.json`)) {
  console.error(`No topic ${only} in ${CONTENT_DIR}.`);
  process.exit(1);
}

const wrote: string[] = [];
const removed: string[] = [];
for (const t of topics) {
  for (const [path, text] of from) {
    if (!path.startsWith(`${t}/`) || there.get(path) === text) continue;
    wrote.push(path);
    if (!dry) {
      mkdirSync(dirname(join(to, path)), { recursive: true });
      writeFileSync(join(to, path), text, "utf8");
    }
  }
  for (const path of there.keys()) {
    if (!path.startsWith(`${t}/`) || from.has(path)) continue;
    removed.push(path);
    if (!dry) rmSync(join(to, path));
  }
}

const verb = dry ? "Would copy" : "Copied";
console.log(`${verb} ${wrote.length} file(s) to ${to}${removed.length ? `; ${dry ? "would remove" : "removed"} ${removed.length}` : ""}.`);
for (const p of wrote) console.log(`  + ${p}`);
for (const p of removed) console.log(`  - ${p}`);
if (!wrote.length && !removed.length) console.log("  Nothing changed: the live folder already matches.");
