import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import type { Files } from "./store.ts";

/**
 * The phone's record folder: the app's Documents folder. Info.plist turns on file sharing, so the
 * Files app shows it as On My iPhone > Learning Studio, and Barb can see or copy record.json.
 *
 * Moving the live record to iCloud Drive is the next step and waits on her answer: it needs an
 * iCloud container on her Apple developer team, and her Mac record has to move with it.
 */
const dir = Directory.Documents;

const missing = (e: unknown) => /not exist|no such file|does not exist|couldn.t be opened/i.test(String((e as Error)?.message ?? e));

async function exists(path: string): Promise<boolean> {
  try {
    await Filesystem.stat({ path, directory: dir });
    return true;
  } catch {
    return false;
  }
}

export const phoneFiles: Files = {
  where: "On My iPhone > Learning Studio (the Files app)",
  async read(path) {
    try {
      const r = await Filesystem.readFile({ path, directory: dir, encoding: Encoding.UTF8 });
      return typeof r.data === "string" ? r.data : await r.data.text();
    } catch (e) {
      if (missing(e) || !(await exists(path))) return null;
      throw e;
    }
  },
  async write(path, text) {
    await Filesystem.writeFile({ path, data: text, directory: dir, encoding: Encoding.UTF8, recursive: true });
  },
  async rename(from, to) {
    if (await exists(to)) await Filesystem.deleteFile({ path: to, directory: dir });
    await Filesystem.rename({ from, to, directory: dir, toDirectory: dir });
  },
  async copy(from, to) {
    if (await exists(to)) await Filesystem.deleteFile({ path: to, directory: dir });
    await Filesystem.copy({ from, to, directory: dir, toDirectory: dir });
  },
  async remove(path) {
    if (await exists(path)) await Filesystem.deleteFile({ path, directory: dir });
  },
  async list(path) {
    try {
      const r = await Filesystem.readdir({ path, directory: dir });
      return r.files.filter((f) => f.type === "file").map((f) => f.name);
    } catch {
      return [];
    }
  },
  async mkdir(path) {
    if (!(await exists(path))) await Filesystem.mkdir({ path, directory: dir, recursive: true });
  },
};
