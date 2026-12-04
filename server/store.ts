import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { systemTimeZone, today } from "../core/dates.ts";
import { migrate } from "../core/migrations/index.ts";
import { emptyRecord, LearnerRecord } from "../core/record.ts";

/**
 * Barb's record, kept in one JSON file on her Mac (spec: "Saving her record").
 *
 * A write never leaves the file half-written: the new record goes to a temp file, is flushed
 * to disk, the old record becomes record.prev.json, and the temp file is renamed into place.
 * Loading tries, in order: record.json, a complete temp file, record.prev.json, the newest
 * daily backup. A file that cannot be read is kept with a .corrupt suffix, never deleted.
 */

export const RECORD = "record.json";
export const TEMP = "record.json.tmp";
export const PREV = "record.prev.json";
export const BACKUPS = "backups";
export const BACKUPS_KEPT = 14;

export function defaultDataDir(): string {
  return process.env.LEARNING_STUDIO_DATA ?? join(homedir(), "Library", "Application Support", "Learning Studio");
}

/** The iCloud Drive folder the daily backups are copied to, one way, when iCloud Drive is there. */
export function defaultMirrorDir(): string | undefined {
  if (process.env.LEARNING_STUDIO_MIRROR !== undefined) return process.env.LEARNING_STUDIO_MIRROR || undefined;
  const icloud = join(homedir(), "Library", "Mobile Documents", "com~apple~CloudDocs");
  return existsSync(icloud) ? join(icloud, "Learning Studio", "backups") : undefined;
}

/** Points in a write where a test can make the process "crash". */
export type WriteStep = "temp-written" | "prev-moved" | "record-moved";

export type StoreOptions = {
  dir?: string;
  mirrorDir?: string;
  now?: () => Date;
  timeZone?: string;
  crashAt?: WriteStep; // tests only: throw at this step, as a power cut would stop the write
};

export class ConflictError extends Error {
  constructor(
    readonly expected: number,
    readonly actual: number,
  ) {
    super(`the record has moved on (expected seq ${expected}, found ${actual}); reload and try again`);
  }
}

export class TooLargeError extends Error {}

/** A record over this size is refused: something has gone wrong if hers ever gets near it. */
export const MAX_RECORD_BYTES = 20 * 1024 * 1024;

export type Store = {
  dir: string;
  read(): LearnerRecord;
  /** Apply fn to a copy of the record and save it in one write. expectedSeq guards against a stale page. */
  update(fn: (r: LearnerRecord, today: string) => void, expectedSeq?: number): LearnerRecord;
  today(): string;
  /** What load had to do, for the home page note and for tests. */
  loadedFrom: "record" | "temp" | "prev" | "backup" | "new";
};

type Stamp = { size: number; mtimeMs: number } | null;

export function openStore(opts: StoreOptions = {}): Store {
  const dir = opts.dir ?? defaultDataDir();
  const mirrorDir = opts.mirrorDir ?? (opts.dir ? undefined : defaultMirrorDir());
  const now = opts.now ?? (() => new Date());
  mkdirSync(join(dir, BACKUPS), { recursive: true });

  const p = (f: string) => join(dir, f);
  const stamp = (): Stamp => {
    try {
      const s = statSync(p(RECORD));
      return { size: s.size, mtimeMs: s.mtimeMs };
    } catch {
      return null;
    }
  };

  let { record, from } = load(dir, opts.timeZone, now);
  let known: Stamp = stamp();

  const todayOf = (r: LearnerRecord) => today(now(), r.settings.timeZone, r.lastDay);

  const store: Store = {
    dir,
    loadedFrom: from,
    read() {
      refreshIfChanged();
      return structuredClone(record);
    },
    today: () => todayOf(record),
    update(fn, expectedSeq) {
      refreshIfChanged();
      if (expectedSeq !== undefined && expectedSeq !== record.seq) throw new ConflictError(expectedSeq, record.seq);
      const next = structuredClone(record);
      const day = todayOf(next);
      fn(next, day);
      if (record.lastBackup !== day && existsSync(p(RECORD))) {
        backup(day);
        next.lastBackup = day;
      }
      next.seq = record.seq + 1;
      if (day > next.lastDay) next.lastDay = day;
      const valid = LearnerRecord.parse(next); // never save a record that would not load
      const text = JSON.stringify(valid, null, 2) + "\n";
      if (Buffer.byteLength(text) > MAX_RECORD_BYTES) throw new TooLargeError("the record would be over 20 MB; not saved");
      writeAtomically(dir, text, opts.crashAt);
      record = valid;
      known = stamp();
      return structuredClone(record);
    },
  };

  /** Another process (or Barb restoring a backup by hand) changed the file: read it again. */
  function refreshIfChanged() {
    const s = stamp();
    if (s && known && s.size === known.size && s.mtimeMs === known.mtimeMs) return;
    if (!s && !known) return;
    const r = load(dir, opts.timeZone, now);
    record = r.record;
    known = stamp();
  }

  /** The first write of a day copies the record as it stood into backups/, and keeps 14. */
  function backup(day: string) {
    const name = `record-${day}.json`;
    copyFileSync(p(RECORD), join(dir, BACKUPS, name));
    const all = listBackups(dir);
    for (const old of all.slice(0, Math.max(0, all.length - BACKUPS_KEPT))) unlinkSync(join(dir, BACKUPS, old));
    if (mirrorDir) {
      try {
        mkdirSync(mirrorDir, { recursive: true });
        copyFileSync(join(dir, BACKUPS, name), join(mirrorDir, name));
        const mirrored = readdirSync(mirrorDir).filter((f) => /^record-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
        for (const old of mirrored.slice(0, Math.max(0, mirrored.length - BACKUPS_KEPT))) unlinkSync(join(mirrorDir, old));
      } catch {
        // iCloud Drive can be offline or full; the local backup is what counts.
      }
    }
  }

  return store;
}

function listBackups(dir: string): string[] {
  return readdirSync(join(dir, BACKUPS))
    .filter((f) => /^record-\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort();
}

function writeAtomically(dir: string, text: string, crashAt?: WriteStep) {
  const tmp = join(dir, TEMP);
  const fd = openSync(tmp, "w");
  try {
    writeSync(fd, text);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  if (crashAt === "temp-written") throw new Error("crash: temp-written");
  if (existsSync(join(dir, RECORD))) renameSync(join(dir, RECORD), join(dir, PREV));
  if (crashAt === "prev-moved") throw new Error("crash: prev-moved");
  renameSync(tmp, join(dir, RECORD));
  syncDir(dir);
  if (crashAt === "record-moved") throw new Error("crash: record-moved");
}

function syncDir(dir: string) {
  try {
    const fd = openSync(dir, "r");
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  } catch {
    // Some file systems do not allow syncing a folder; the renames are still in order.
  }
}

type Parsed = { ok: true; record: LearnerRecord } | { ok: false; why: string };

function parseFile(file: string): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    return { ok: false, why: `not readable JSON (${(e as Error).message})` };
  }
  if (!raw || typeof raw !== "object") return { ok: false, why: "not a record" };
  let migrated: Record<string, unknown>;
  try {
    migrated = migrate(raw as Record<string, unknown>).record;
  } catch (e) {
    return { ok: false, why: (e as Error).message };
  }
  const r = LearnerRecord.safeParse(migrated);
  return r.success ? { ok: true, record: r.data } : { ok: false, why: r.error.issues[0]?.message ?? "invalid" };
}

/** Keep a bad file for inspection, under a name that will not be loaded again. */
function setAside(file: string, stampText: string) {
  if (existsSync(file)) renameSync(file, `${file}.corrupt-${stampText}`);
}

export function load(
  dir: string,
  timeZone: string | undefined,
  now: () => Date,
): { record: LearnerRecord; from: Store["loadedFrom"] } {
  const p = (f: string) => join(dir, f);
  const ts = now().toISOString().replace(/[:.]/g, "-");
  const notes: string[] = [];

  const main = existsSync(p(RECORD)) ? parseFile(p(RECORD)) : null;
  const temp = existsSync(p(TEMP)) ? parseFile(p(TEMP)) : null;

  // A complete temp file newer than the record means a write stopped after the temp was flushed.
  if (main?.ok) {
    if (temp?.ok && temp.record.seq > main.record.seq) {
      renameSync(p(RECORD), p(PREV));
      renameSync(p(TEMP), p(RECORD));
      return { record: temp.record, from: "temp" };
    }
    if (temp) unlinkSync(p(TEMP)); // an older or partial temp file is a write that never happened
    return { record: main.record, from: "record" };
  }
  if (main && !main.ok) {
    setAside(p(RECORD), ts);
    console.error(`record.json could not be read (${main.why}); kept as record.json.corrupt-${ts}`);
    notes.push("Your record file could not be read, so it was set aside and kept.");
  }

  if (temp?.ok) {
    renameSync(p(TEMP), p(RECORD));
    return { record: withNotes(temp.record, notes), from: "temp" };
  }
  if (temp && !temp.ok) setAside(p(TEMP), ts);

  if (existsSync(p(PREV))) {
    const prev = parseFile(p(PREV));
    if (prev.ok) {
      copyFileSync(p(PREV), p(RECORD));
      if (main) notes.push("Restored from the copy saved just before your last change.");
      return { record: withNotes(prev.record, notes), from: "prev" };
    }
    setAside(p(PREV), ts);
  }

  for (const b of listBackups(dir).reverse()) {
    const r = parseFile(join(dir, BACKUPS, b));
    if (r.ok) {
      copyFileSync(join(dir, BACKUPS, b), p(RECORD));
      notes.push(`Restored from the daily backup of ${b.slice(7, 17)}. Anything done after that is missing.`);
      return { record: withNotes(r.record, notes), from: "backup" };
    }
  }

  const tz = timeZone ?? systemTimeZone();
  const fresh = withNotes(emptyRecord(today(now(), tz), tz), notes);
  return { record: fresh, from: "new" };
}

function withNotes(r: LearnerRecord, notes: string[]): LearnerRecord {
  return notes.length ? { ...r, notes: [...(r.notes ?? []), ...notes] } : r;
}
