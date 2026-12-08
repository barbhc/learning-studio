import { migrate } from "../core/migrations/index.ts";
import { LearnerRecord } from "../core/record.ts";

/**
 * What the routes in app.ts need from a record store. The Mac's store (store.ts, one file on disk)
 * and the phone's store (app/phone/store.ts, files in the app's Documents folder) both provide it.
 * This file has no Node imports, so the phone can bundle app.ts.
 */
export type Store = {
  dir: string;
  read(): LearnerRecord;
  /** Apply fn to a copy of the record and save it in one write. expectedSeq guards against a stale page. */
  update(fn: (r: LearnerRecord, today: string) => void, expectedSeq?: number): LearnerRecord;
  today(): string;
  /** What load had to do, for the home page note and for tests. */
  loadedFrom: "record" | "temp" | "prev" | "backup" | "new";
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

export type Parsed = { ok: true; record: LearnerRecord } | { ok: false; why: string };

/** Read a record file's text: JSON, then any migrations, then the schema. Shared by the Mac and the phone. */
export function parseRecordText(text: string): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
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
