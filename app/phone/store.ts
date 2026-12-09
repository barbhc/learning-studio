import { systemTimeZone, today } from "../../core/dates.ts";
import { emptyRecord, LearnerRecord } from "../../core/record.ts";
import { ConflictError, MAX_RECORD_BYTES, parseRecordText, TooLargeError, type Store } from "../../server/store-shared.ts";

/**
 * Barb's record on the phone: the same plain JSON files as on the Mac (record.json,
 * record.prev.json, backups/record-YYYY-MM-DD.json), kept in the app's own Documents folder,
 * which the Files app shows as On My iPhone > Learning Studio.
 *
 * The routes in server/app.ts expect a store that answers at once, so the record lives in
 * memory and every change is written to the files straight after, in order. A write goes to a
 * temp file first, the old record becomes record.prev.json, and the temp file is renamed into
 * place, so a write that stops half way never leaves a half-written record.json.
 */

export const RECORD = "record.json";
export const TEMP = "record.json.tmp";
export const PREV = "record.prev.json";
export const BACKUPS = "backups";
export const BACKUPS_KEPT = 14;
const BACKUP_RE = /^record-\d{4}-\d{2}-\d{2}\.json$/;

/** The few file operations the store needs. app/phone/files.ts gives the phone's; tests use memory. */
export type Files = {
  /** The file's text, or null when it is not there. */
  read(path: string): Promise<string | null>;
  write(path: string, text: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  copy(from: string, to: string): Promise<void>;
  remove(path: string): Promise<void>;
  /** File names in a folder, or [] when the folder is not there. */
  list(dir: string): Promise<string[]>;
  mkdir(dir: string): Promise<void>;
  /** Where the files are, in words, for Settings. */
  where: string;
};

export type PhoneStore = Store & {
  /** Resolves when every change so far is on disk. Rejects with the last write's error. */
  flush(): Promise<void>;
};

export type PhoneStoreOptions = {
  now?: () => Date;
  timeZone?: string;
  /** Called when a write fails. The change stays in memory and the next write tries again. */
  onSaveError?: (e: Error) => void;
};

export async function openPhoneStore(files: Files, opts: PhoneStoreOptions = {}): Promise<PhoneStore> {
  const now = opts.now ?? (() => new Date());
  await files.mkdir(BACKUPS);
  const loaded = await load(files, opts.timeZone, now);
  let record = loaded.record;
  let onDisk = loaded.from !== "new";

  const todayOf = (r: LearnerRecord) => today(now(), r.settings.timeZone, r.lastDay);

  // Writes run one after another. While one runs, only the newest waiting text is kept.
  let running: Promise<void> | null = null;
  let waiting: { text: string; backupDay: string | null } | null = null;
  let lastError: Error | null = null;

  const pump = (): Promise<void> => {
    if (running) return running;
    running = (async () => {
      while (waiting) {
        const job = waiting;
        waiting = null;
        try {
          if (job.backupDay && onDisk) await backup(files, job.backupDay);
          await writeAtomically(files, job.text);
          onDisk = true;
          lastError = null;
        } catch (e) {
          lastError = e as Error;
          opts.onSaveError?.(lastError);
          if (!waiting) waiting = job; // keep it for the next try
          break;
        }
      }
      running = null;
    })();
    return running;
  };

  const store: PhoneStore = {
    dir: files.where,
    loadedFrom: loaded.from,
    read: () => structuredClone(record),
    today: () => todayOf(record),
    update(fn, expectedSeq) {
      if (expectedSeq !== undefined && expectedSeq !== record.seq) throw new ConflictError(expectedSeq, record.seq);
      const next = structuredClone(record);
      const day = todayOf(next);
      fn(next, day);
      const backupDay = record.lastBackup !== day ? day : null;
      if (backupDay) next.lastBackup = day;
      next.seq = record.seq + 1;
      if (day > next.lastDay) next.lastDay = day;
      const valid = LearnerRecord.parse(next); // never save a record that would not load
      const text = JSON.stringify(valid, null, 2) + "\n";
      if (new TextEncoder().encode(text).length > MAX_RECORD_BYTES) throw new TooLargeError("the record would be over 20 MB; not saved");
      record = valid;
      waiting = { text, backupDay: backupDay ?? waiting?.backupDay ?? null };
      void pump();
      return structuredClone(record);
    },
    async flush() {
      while (running || waiting) {
        await pump();
        if (lastError) throw lastError;
      }
    },
  };
  return store;
}

async function writeAtomically(files: Files, text: string) {
  await files.write(TEMP, text);
  if ((await files.read(RECORD)) !== null) await files.rename(RECORD, PREV);
  await files.rename(TEMP, RECORD);
}

/** The first write of a day copies the record as it stood into backups/, and keeps 14. */
async function backup(files: Files, day: string) {
  if ((await files.read(RECORD)) === null) return;
  await files.copy(RECORD, `${BACKUPS}/record-${day}.json`);
  const all = (await files.list(BACKUPS)).filter((f) => BACKUP_RE.test(f)).sort();
  for (const old of all.slice(0, Math.max(0, all.length - BACKUPS_KEPT))) await files.remove(`${BACKUPS}/${old}`);
}

/** Load in the Mac's order: record.json, a complete newer temp file, record.prev.json, the newest backup. */
export async function load(files: Files, timeZone: string | undefined, now: () => Date): Promise<{ record: LearnerRecord; from: Store["loadedFrom"] }> {
  const ts = now().toISOString().replace(/[:.]/g, "-");
  const notes: string[] = [];
  const parse = async (f: string) => {
    const text = await files.read(f);
    return text === null ? null : parseRecordText(text);
  };
  const setAside = (f: string) => files.rename(f, `${f}.corrupt-${ts}`);

  const main = await parse(RECORD);
  const temp = await parse(TEMP);
  if (main?.ok) {
    if (temp?.ok && temp.record.seq > main.record.seq) {
      await files.rename(RECORD, PREV);
      await files.rename(TEMP, RECORD);
      return { record: temp.record, from: "temp" };
    }
    if (temp) await files.remove(TEMP);
    return { record: main.record, from: "record" };
  }
  if (main && !main.ok) {
    await setAside(RECORD);
    notes.push("Your record file could not be read, so it was set aside and kept.");
  }
  if (temp?.ok) {
    await files.rename(TEMP, RECORD);
    return { record: withNotes(temp.record, notes), from: "temp" };
  }
  if (temp && !temp.ok) await setAside(TEMP);

  const prev = await parse(PREV);
  if (prev?.ok) {
    await files.copy(PREV, RECORD);
    if (main) notes.push("Restored from the copy saved just before your last change.");
    return { record: withNotes(prev.record, notes), from: "prev" };
  }
  if (prev && !prev.ok) await setAside(PREV);

  for (const b of (await files.list(BACKUPS)).filter((f) => BACKUP_RE.test(f)).sort().reverse()) {
    const r = await parse(`${BACKUPS}/${b}`);
    if (r?.ok) {
      await files.copy(`${BACKUPS}/${b}`, RECORD);
      notes.push(`Restored from the daily backup of ${b.slice(7, 17)}. Anything done after that is missing.`);
      return { record: withNotes(r.record, notes), from: "backup" };
    }
  }

  const tz = timeZone ?? systemTimeZone();
  return { record: withNotes(emptyRecord(today(now(), tz), tz), notes), from: "new" };
}

function withNotes(r: LearnerRecord, notes: string[]): LearnerRecord {
  return notes.length ? { ...r, notes: [...(r.notes ?? []), ...notes] } : r;
}

/** An in-memory Files, for tests and for trying the phone build in a browser. */
export function memoryFiles(start: Record<string, string> = {}): Files & { all: Map<string, string>; failNext?: string } {
  const all = new Map(Object.entries(start));
  const m: Files & { all: Map<string, string>; failNext?: string } = {
    all,
    where: "memory (nothing is saved when the page closes)",
    read: async (p) => all.get(p) ?? null,
    async write(p, t) {
      if (m.failNext === "write") {
        m.failNext = undefined;
        throw new Error("disk full");
      }
      all.set(p, t);
    },
    async rename(a, b) {
      const t = all.get(a);
      if (t === undefined) throw new Error(`no file ${a}`);
      all.set(b, t);
      all.delete(a);
    },
    async copy(a, b) {
      const t = all.get(a);
      if (t === undefined) throw new Error(`no file ${a}`);
      all.set(b, t);
    },
    remove: async (p) => void all.delete(p),
    list: async (d) => [...all.keys()].filter((k) => k.startsWith(`${d}/`)).map((k) => k.slice(d.length + 1)).filter((k) => !k.includes("/")),
    mkdir: async () => {},
  };
  return m;
}
