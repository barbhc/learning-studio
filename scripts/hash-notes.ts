/**
 * Writes each source's notesHash from its notes file. Run it only after checking the notes
 * against the source: the hash records that the notes were checked, it does not check them.
 *   npm run hash-notes
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CONTENT_DIR, notesHash } from "../server/content.ts";

let changed = 0;
for (const name of readdirSync(CONTENT_DIR)) {
  const file = join(CONTENT_DIR, name, "topic.json");
  if (!existsSync(file)) continue;
  const topic = JSON.parse(readFileSync(file, "utf8")) as { sources: { id: string; notesFile: string; notesHash: string }[] };
  for (const s of topic.sources) {
    const f = join(CONTENT_DIR, name, s.notesFile);
    if (!existsSync(f)) {
      console.log(`${name}/${s.id}: no notes file at ${s.notesFile}`);
      continue;
    }
    const h = notesHash(readFileSync(f, "utf8"));
    if (h !== s.notesHash) {
      console.log(`${name}/${s.id}: ${s.notesHash} -> ${h}`);
      s.notesHash = h;
      changed++;
    }
  }
  writeFileSync(file, JSON.stringify(topic, null, 2) + "\n");
}
console.log(changed ? `${changed} hash(es) updated.` : "All hashes already match.");
