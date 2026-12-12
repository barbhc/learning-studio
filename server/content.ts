import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import type { TopicContent } from "../core/check.ts";
import { isContentPath, loadContentFiles, servedContent, type ContentFiles, type Loaded } from "../core/content-files.ts";

/** The content folder in the repository: the history copy, and what the tests read. The app only reads it. */
export const CONTENT_DIR = resolve(import.meta.dirname, "..", "content", "topics");

/** The hash a source's notesHash must match: sha256 of the notes file, first 16 hex digits. */
export function notesHash(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

export type { Loaded } from "../core/content-files.ts";

/**
 * C2 (docs/content-folder.md): the live content folder in iCloud Drive. New books and lessons are
 * copied here, with no pull request and no rebuild; the Mac and the iPhone read it.
 */
export function defaultLiveDir(): string {
  return join(homedir(), "Library/Mobile Documents/com~apple~CloudDocs/Learning Studio/content/topics");
}

/** Where the Mac reads content from: LEARNING_STUDIO_CONTENT, else the iCloud folder once it exists, else the repository. */
export function contentDir(): { dir: string; live: boolean } {
  if (process.env.LEARNING_STUDIO_CONTENT) return { dir: process.env.LEARNING_STUDIO_CONTENT, live: false };
  const live = defaultLiveDir();
  return existsSync(live) ? { dir: live, live: true } : { dir: CONTENT_DIR, live: false };
}

/** Every content file under a topics folder, keyed by its path inside it. */
export function readContentFiles(dir: string): ContentFiles {
  const files: ContentFiles = new Map();
  const walk = (rel: string) => {
    for (const name of readdirSync(join(dir, rel)).sort()) {
      if (name.startsWith(".")) continue;
      const path = rel ? `${rel}/${name}` : name;
      let st;
      try {
        st = statSync(join(dir, path));
      } catch {
        continue; // iCloud can list a file it has not brought down yet
      }
      if (st.isDirectory()) {
        if (path.split("/").length < 3) walk(path);
      } else if (isContentPath(path)) {
        try {
          files.set(path, readFileSync(join(dir, path), "utf8"));
        } catch {
          // not downloaded yet; it shows up on a later read
        }
      }
    }
  };
  walk("");
  return files;
}

/** Load and schema-check every topic, lesson and notes file. A file that fails is left out and reported. */
export function loadContent(dir = CONTENT_DIR): Loaded {
  if (!existsSync(dir)) return { set: [], errors: [`no content folder at ${dir}`] };
  return loadContentFiles(readContentFiles(dir), notesHash);
}

/** A cheap stamp of the folder: every content file's path, size and change time. */
export function folderStamp(dir: string): string {
  if (!existsSync(dir)) return "";
  const parts: string[] = [];
  const walk = (rel: string) => {
    for (const name of readdirSync(join(dir, rel)).sort()) {
      if (name.startsWith(".")) continue;
      const path = rel ? `${rel}/${name}` : name;
      try {
        const st = statSync(join(dir, path));
        if (st.isDirectory()) {
          if (path.split("/").length < 3) walk(path);
        } else if (isContentPath(path)) parts.push(`${path}:${st.size}:${st.mtimeMs}`);
      } catch {
        // gone between listing and stat
      }
    }
  };
  walk("");
  return parts.join("|");
}

/**
 * C3: the content the Mac serves, read again when the folder changes, so a lesson copied in
 * shows up on the next page with no restart. The folder is looked at no more than every few seconds.
 */
export function liveContent(dir: string, opts: { every?: number; now?: () => number; log?: (msg: string) => void } = {}) {
  const every = opts.every ?? 3000;
  const now = opts.now ?? Date.now;
  const log = opts.log ?? ((m: string) => console.log(m));
  let stamp = "";
  let looked = -Infinity;
  let served: { content: TopicContent[]; problems: string[] } = { content: [], problems: [] };
  const load = () => {
    served = servedContent(loadContent(dir));
    if (served.problems.length) {
      log(`The content check found ${served.problems.length} problem(s); the lessons involved are held back:`);
      for (const p of served.problems) log(`  ${p}`);
    }
  };
  const get = (): TopicContent[] => {
    if (now() - looked >= every) {
      looked = now();
      const s = folderStamp(dir);
      if (s !== stamp) {
        const first = stamp === "";
        stamp = s;
        load();
        if (!first) log(`Content changed in ${dir}; read it again.`);
      }
    }
    return served.content;
  };
  return { get, problems: () => served.problems };
}

export { servedContent } from "../core/content-files.ts";

/** TopicContent holds Maps, which JSON cannot carry. These two turn it into plain JSON and back. */
export type PackedTopic = Omit<TopicContent, "notes"> & { notes: [string, { hash: string; passages: [string, string][] }][] };

export function packContent(set: TopicContent[]): PackedTopic[] {
  return set.map((t) => ({ ...t, notes: [...t.notes].map(([id, n]) => [id, { hash: n.hash, passages: [...n.passages] }]) }));
}
