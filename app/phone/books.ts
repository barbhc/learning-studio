import type { Shelf, ShelfFile } from "../../core/library.ts";

/**
 * V7: the iPhone reads her vault's Books folder through a small native plugin
 * (ios/App/App/BooksFolderPlugin.swift). She picks the folder once in the Files picker; the phone
 * remembers it and reads it fresh each time the Library opens. Read only: the plugin has no write
 * call, like server/library.ts on the Mac (V2).
 */
export type BooksFolderPlugin = {
  pick(): Promise<{ picked: boolean; name?: string }>;
  read(): Promise<{ found: boolean; name?: string; files: ShelfFile[]; waiting?: number; listed?: number; skipped?: string[] }>;
};

const MAX_FILE = 2_000_000;
const WHERE = "the Books folder you chose on this phone";

export function phoneShelf(plugin: BooksFolderPlugin) {
  let shelf: Shelf = { found: false, where: "", files: [] };
  const refresh = async () => {
    try {
      const r = await plugin.read();
      if (!r.found) {
        shelf = { found: false, where: "", files: [] };
        return;
      }
      const files = (r.files ?? [])
        .filter((f) => /\.md$/i.test(f.name) && !f.name.startsWith(".") && typeof f.text === "string" && f.text.length <= MAX_FILE)
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      const base = r.name ? `${r.name}, ${WHERE}` : WHERE;
      const waiting = r.waiting ?? 0;
      const note = waiting ? ` (${waiting} ${waiting === 1 ? "summary is" : "summaries are"} still downloading from iCloud; they show up next time you open the Library)` : "";
      const skipped = r.skipped ?? [];
      const why = skipped.length ? ` (${skipped.length} could not be read: ${skipped.slice(0, 3).join("; ")})` : "";
      shelf = { found: true, where: base + note + why, files };
    } catch (e) {
      // Keep what was read last time; the folder may be offline in iCloud for a moment.
      console.error("Reading the Books folder failed:", e);
    }
  };
  return {
    get: (): Shelf => shelf,
    refresh,
    async pick(): Promise<boolean> {
      const r = await plugin.pick();
      if (r.picked) await refresh();
      return r.picked;
    },
  };
}
