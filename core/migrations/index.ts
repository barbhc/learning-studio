import { RECORD_VERSION } from "../record.ts";

/**
 * Record migrations: pure functions, one per version step, run on load after a backup.
 * migrations[n] turns a version-n record into a version-(n+1) record.
 * There are none yet: version 1 is the first.
 */
export const migrations: Record<number, (r: Record<string, unknown>) => Record<string, unknown>> = {};

export function migrate(raw: Record<string, unknown>): { record: Record<string, unknown>; migrated: boolean } {
  let r = raw;
  let v = typeof r.schemaVersion === "number" ? r.schemaVersion : 0;
  if (v > RECORD_VERSION) throw new Error(`record version ${v} is newer than this app (${RECORD_VERSION})`);
  const start = v;
  while (v < RECORD_VERSION) {
    const step = migrations[v];
    if (!step) throw new Error(`no migration from record version ${v}`);
    r = step(r);
    v += 1;
  }
  return { record: r, migrated: v !== start };
}
