import type { TopicContent } from "../../core/check.ts";
import { isContentPath, loadContentFiles, servedContent, type ContentFiles } from "../../core/content-files.ts";
import type { ContentWhere } from "../../server/app.ts";

/**
 * C5 (docs/content-folder.md): the iPhone reads the live content folder in iCloud Drive through a
 * small native plugin (ios/App/App/ContentFolderPlugin.swift), so a new book or lesson shows up
 * with no rebuild. She picks the folder once; until then, and whenever the folder can't be read,
 * the copy built into the app is used. Read only: the plugin has no write call.
 */
export type ContentFolderPlugin = {
  pick(): Promise<{ picked: boolean; name?: string }>;
  read(): Promise<{ found: boolean; name?: string; files: { path: string; text: string }[]; waiting?: number; skipped?: string[] }>;
};

/** sha256, first 16 hex digits, as server/content.ts notesHash. */
export async function notesHashAsync(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

/** Load and check the folder's files exactly as the Mac does. */
export async function contentFromFiles(list: { path: string; text: string }[]): Promise<{ content: TopicContent[]; problems: string[] }> {
  const files: ContentFiles = new Map(list.filter((f) => isContentPath(f.path) && typeof f.text === "string").map((f) => [f.path, f.text]));
  const hashes = new Map<string, string>();
  for (const [path, text] of files) if (path.endsWith(".md") && !hashes.has(text)) hashes.set(text, await notesHashAsync(text));
  return servedContent(loadContentFiles(files, (t) => hashes.get(t) ?? ""));
}

export function phoneContent(plugin: ContentFolderPlugin, bundled: TopicContent[]) {
  let content = bundled;
  let where: ContentWhere = { where: "the copy built into this app", live: false, held: 0, canPick: true };
  const refresh = async () => {
    try {
      const r = await plugin.read();
      if (!r.found) return;
      const served = await contentFromFiles(r.files ?? []);
      if (served.content.length === 0) {
        where = { where: `the copy built into this app (${r.name ?? "the folder you chose"} has no topics in it yet)`, live: false, held: 0, canPick: true };
        content = bundled;
        return;
      }
      content = served.content;
      const waiting = r.waiting ? ` (${r.waiting} file${r.waiting === 1 ? " is" : "s are"} still downloading from iCloud)` : "";
      where = { where: `${r.name ?? "the content folder"} in iCloud Drive${waiting}`, live: true, held: served.problems.length, canPick: true };
      for (const p of served.problems) console.warn(`content check: ${p}`);
    } catch (e) {
      // Keep what was read last time; the folder may be offline for a moment.
      console.error("Reading the content folder failed:", e);
    }
  };
  return {
    get: (): TopicContent[] => content,
    where: (): ContentWhere => where,
    refresh,
    async pick(): Promise<boolean> {
      const r = await plugin.pick();
      if (r.picked) await refresh();
      return r.picked;
    },
  };
}
