import { describe, expect, it } from "vitest";
import { createApp } from "../../server/app.ts";
import { packContent } from "../../server/content.ts";
import { ConflictError } from "../../server/store-shared.ts";
import { unpackContent } from "../../app/phone/content.ts";
import { BACKUPS, memoryFiles, openPhoneStore, PREV, RECORD, TEMP } from "../../app/phone/store.ts";
import { allContent, bible, realContent } from "./helpers.ts";

const TZ = "America/Los_Angeles";
const at = (iso: string) => () => new Date(iso);

describe("phone record: plain files on the phone", () => {
  it("P2 a change is written to record.json, and the copy before it to record.prev.json", async () => {
    const files = memoryFiles();
    const store = await openPhoneStore(files, { timeZone: TZ, now: at("2026-12-06T18:00:00Z") });
    expect(store.loadedFrom).toBe("new");
    store.update((r) => void (r.settings.reviewCap = 7));
    store.update((r) => void (r.settings.reviewCap = 8));
    await store.flush();
    expect(JSON.parse(files.all.get(RECORD)!).settings.reviewCap).toBe(8);
    expect(JSON.parse(files.all.get(PREV)!).settings.reviewCap).toBe(7);
    expect(files.all.has(TEMP)).toBe(false);

    const again = await openPhoneStore(files, { timeZone: TZ, now: at("2026-12-06T19:00:00Z") });
    expect(again.loadedFrom).toBe("record");
    expect(again.read().settings.reviewCap).toBe(8);
    expect(again.read().seq).toBe(2);
  });

  it("P2 a stale page is refused, as on the Mac", async () => {
    const store = await openPhoneStore(memoryFiles(), { timeZone: TZ, now: at("2026-12-06T18:00:00Z") });
    store.update(() => {}, 0);
    expect(() => store.update(() => {}, 0)).toThrow(ConflictError);
  });

  it("P2 the first write of a new day keeps yesterday's record in backups/", async () => {
    const files = memoryFiles();
    const day1 = await openPhoneStore(files, { timeZone: TZ, now: at("2026-12-06T18:00:00Z") });
    day1.update((r) => void (r.settings.reviewCap = 6));
    await day1.flush();
    const day2 = await openPhoneStore(files, { timeZone: TZ, now: at("2026-12-07T18:00:00Z") });
    day2.update((r) => void (r.settings.reviewCap = 9));
    day2.update((r) => void (r.settings.reviewCap = 10));
    await day2.flush();
    const backup = files.all.get(`${BACKUPS}/record-2026-12-07.json`);
    expect(backup && JSON.parse(backup).settings.reviewCap).toBe(6);
    expect([...files.all.keys()].filter((k) => k.startsWith(`${BACKUPS}/`))).toHaveLength(1);
  });

  it("P2 a failed write is said out loud, kept, and saved with the next change", async () => {
    const files = memoryFiles();
    const errors: string[] = [];
    const store = await openPhoneStore(files, { timeZone: TZ, now: at("2026-12-06T18:00:00Z"), onSaveError: (e) => errors.push(e.message) });
    files.failNext = "write";
    store.update((r) => void (r.settings.reviewCap = 7));
    await expect(store.flush()).rejects.toThrow("disk full");
    expect(errors).toEqual(["disk full"]);
    expect(store.read().settings.reviewCap).toBe(7); // still in the app
    store.update((r) => void (r.settings.budgetMinutes = 20));
    await store.flush();
    const saved = JSON.parse(files.all.get(RECORD)!);
    expect([saved.settings.reviewCap, saved.settings.budgetMinutes]).toEqual([7, 20]);
  });

  it("P2 an unreadable record is set aside and the copy from before the last change is used", async () => {
    const files = memoryFiles();
    const store = await openPhoneStore(files, { timeZone: TZ, now: at("2026-12-06T18:00:00Z") });
    store.update((r) => void (r.settings.reviewCap = 7));
    store.update((r) => void (r.settings.reviewCap = 8));
    await store.flush();
    files.all.set(RECORD, "{ half a file");
    const again = await openPhoneStore(files, { timeZone: TZ, now: at("2026-12-06T19:00:00Z") });
    expect(again.loadedFrom).toBe("prev");
    expect(again.read().settings.reviewCap).toBe(7);
    expect([...files.all.keys()].some((k) => k.startsWith(`${RECORD}.corrupt-`))).toBe(true);
  });
});

describe("phone app: the Mac's routes, inside the page", () => {
  it("P1 the routes answer inside the page with no host name or origin, and the Mac server still refuses that", async () => {
    const content = realContent();
    const store = await openPhoneStore(memoryFiles(), { timeZone: TZ, now: at("2026-12-06T18:00:00Z") });
    const phone = createApp({ store, content: () => content, port: 0, inPage: true });
    const h = { "x-learning-studio": "1", "content-type": "application/json" };
    const source = bible(content).topic.sources[0]!.id;
    const ok = await phone.request(`/api/topics/bible/sources/${source}`, { method: "POST", headers: h, body: JSON.stringify({ seq: 0, status: "approved" }) });
    expect(ok.status).toBe(200);
    await store.flush();
    expect(store.read().approvals.bible?.sources[source]?.status).toBe("approved");

    const mac = createApp({ store, content: () => content, port: 4321 });
    expect((await mac.request("/api/home", { headers: h })).status).toBe(421);
    // The app header is still required inside the page.
    expect((await phone.request("/api/home")).status).toBe(403);
  });

  it("P1 the bundled content comes back exactly as the Mac loads it", () => {
    const set = allContent();
    const back = unpackContent(JSON.parse(JSON.stringify(packContent(set))));
    expect(back).toEqual(set);
  });
});
