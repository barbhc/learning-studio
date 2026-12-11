import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Shelf, ShelfFile } from "../core/library.ts";

/**
 * V2: the Library reads Barb's Obsidian vault's Books folder and never writes to it
 * (Barb, 10 December 2026). This file only lists and reads; there is no write call here.
 *   LEARNING_STUDIO_BOOKS  another Books folder (the tests point it at a fixture)
 */
export function defaultBooksDir(): string {
  return join(homedir(), "Library/Mobile Documents/iCloud~md~obsidian/Documents/Obsidian Vault/Books");
}

const MAX_FILE = 2_000_000; // a summary is a few hundred KB at most; anything bigger is not one

/** The folder's markdown files, read fresh each call so a new summary shows without a restart. */
export function readShelf(dir = process.env.LEARNING_STUDIO_BOOKS ?? defaultBooksDir()): Shelf {
  if (!existsSync(dir)) return { found: false, where: dir, files: [] };
  const files: ShelfFile[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (!/\.md$/i.test(name) || name.startsWith(".")) continue;
    const path = join(dir, name);
    try {
      const st = statSync(path);
      if (!st.isFile() || st.size > MAX_FILE) continue;
      files.push({ name, text: readFileSync(path, "utf8"), modified: st.mtime.toISOString().slice(0, 10) });
    } catch {
      // iCloud can list a file it has not downloaded yet; it shows up on a later visit.
    }
  }
  return { found: true, where: dir, files };
}
