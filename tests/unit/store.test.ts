import fc from "fast-check";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { markDay } from "../../core/record.ts";
import { BACKUPS, ConflictError, openStore, PREV, RECORD, TEMP, type WriteStep } from "../../server/store.ts";
import { tempDir } from "./helpers.ts";

const at = (iso: string) => () => new Date(iso);
const open = (dir: string, extra: Parameters<typeof openStore>[0] = {}) =>
  openStore({ dir, timeZone: "America/Los_Angeles", now: at("2026-12-03T18:00:00Z"), ...extra });
const bump = (n = 1) => (r: Parameters<Parameters<ReturnType<typeof openStore>["update"]>[0]>[0], day: string) => markDay(r, day, "reviewed", n);

describe("record store", () => {
  it("S8 a saved action survives closing and opening the app", () => {
    const dir = tempDir();
    const s = open(dir);
    expect(s.loadedFrom).toBe("new");
    s.update(bump(3));
    const again = open(dir);
    expect(again.loadedFrom).toBe("record");
    expect(again.read().days["2026-12-03"]?.reviewed).toBe(3);
    expect(again.read().seq).toBe(1);
  });

  for (const step of ["temp-written", "prev-moved", "record-moved"] as WriteStep[]) {
    it(`S8 a crash at ${step} leaves the record as it was or as it was meant to be`, () => {
      const dir = tempDir();
      open(dir).update(bump(1));
      expect(() => open(dir, { crashAt: step }).update(bump(1))).toThrow(/crash/);
      const r = open(dir).read();
      expect([1, 2]).toContain(r.days["2026-12-03"]?.reviewed);
      expect(r.seq).toBe(r.days["2026-12-03"]?.reviewed);
      expect(existsSync(join(dir, TEMP))).toBe(false);
    });
  }

  it("S8 a half-written temp file is ignored and removed", () => {
    const dir = tempDir();
    open(dir).update(bump(1));
    writeFileSync(join(dir, TEMP), '{"schemaVersion":1,"seq":');
    const s = open(dir);
    expect(s.loadedFrom).toBe("record");
    expect(s.read().seq).toBe(1);
  });

  it("S8 an unreadable record is set aside and the copy from before the last change is used", () => {
    const dir = tempDir();
    const s = open(dir);
    s.update(bump(1));
    s.update(bump(1));
    writeFileSync(join(dir, RECORD), "garbage");
    const again = open(dir);
    expect(again.loadedFrom).toBe("prev");
    expect(again.read().seq).toBe(1);
    expect(again.read().notes?.join(" ")).toMatch(/could not be read/);
    expect(readdirSync(dir).some((f) => f.startsWith("record.json.corrupt-"))).toBe(true);
  });

  it("S8 when the record and the previous copy are both bad, the newest daily backup is used", () => {
    const dir = tempDir();
    open(dir, { now: at("2026-12-01T18:00:00Z") }).update(bump(1));
    open(dir, { now: at("2026-12-02T18:00:00Z") }).update(bump(1)); // backs up the 1 Dec record
    open(dir, { now: at("2026-12-03T18:00:00Z") }).update(bump(1)); // backs up the 2 Dec record
    writeFileSync(join(dir, RECORD), "{}");
    writeFileSync(join(dir, PREV), "{}");
    const again = open(dir);
    expect(again.loadedFrom).toBe("backup");
    expect(again.read().seq).toBe(2);
    expect(again.read().notes?.join(" ")).toMatch(/daily backup of 2026-12-03/);
  });

  it("S8 the first write of each day keeps a backup, fourteen at most", () => {
    const dir = tempDir();
    const mirror = tempDir("ls-mirror-");
    for (let d = 1; d <= 20; d++) {
      const iso = `2026-11-${String(d).padStart(2, "0")}T18:00:00Z`;
      const s = open(dir, { now: at(iso), mirrorDir: mirror });
      s.update(bump(1));
      s.update(bump(1)); // a second write the same day makes no new backup
    }
    const kept = readdirSync(join(dir, BACKUPS));
    expect(kept).toHaveLength(14);
    expect(kept.at(-1)).toBe("record-2026-11-20.json");
    expect(readdirSync(mirror)).toEqual(kept);
  });

  it("S8 a write from a page that has fallen behind is refused", () => {
    const dir = tempDir();
    const s = open(dir);
    s.update(bump(1), 0);
    expect(() => s.update(bump(1), 0)).toThrow(ConflictError);
    expect(s.read().seq).toBe(1);
  });

  it("S8 a change to the file from outside is noticed before the next write", () => {
    const dir = tempDir();
    const a = open(dir);
    a.update(bump(1));
    const b = open(dir);
    b.update(bump(1));
    expect(() => a.update(bump(1), 1)).toThrow(ConflictError);
    expect(a.read().seq).toBe(2);
  });

  it("S8 a record that would not load is never written", () => {
    const dir = tempDir();
    const s = open(dir);
    expect(() => s.update((r) => ((r as unknown as { settings: string }).settings = "broken"))).toThrow();
    expect(existsSync(join(dir, RECORD))).toBe(false);
  });

  it("T10 today never goes back, even if the clock does", () => {
    const dir = tempDir();
    open(dir, { now: at("2026-12-05T18:00:00Z") }).update(bump(1));
    const s = open(dir, { now: at("2026-12-03T18:00:00Z") });
    expect(s.today()).toBe("2026-12-05");
  });

  it("S8 any run of writes and crashes always reloads to a valid record with no lost write", () => {
    fc.assert(
      fc.property(fc.array(fc.option(fc.constantFrom<WriteStep>("temp-written", "prev-moved", "record-moved"), { nil: undefined }), { minLength: 1, maxLength: 12 }), (steps) => {
        const dir = tempDir();
        let committed = 0;
        for (const crashAt of steps) {
          const s = open(dir, crashAt ? { crashAt } : {});
          const before = s.read().seq;
          try {
            s.update(bump(1));
          } catch {
            /* a crash */
          }
          const after = open(dir).read().seq;
          expect([before, before + 1]).toContain(after);
          if (!crashAt) expect(after).toBe(before + 1);
          committed = after;
        }
        const final = open(dir).read();
        expect(final.seq).toBe(committed);
        expect(final.days["2026-12-03"]?.reviewed ?? 0).toBe(committed);
        expect(JSON.parse(readFileSync(join(dir, RECORD), "utf8")).seq).toBe(committed);
      }),
      { numRuns: 40 },
    );
  });
});
