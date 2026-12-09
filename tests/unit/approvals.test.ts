import { describe, expect, it } from "vitest";
import { pendingApprovals, type Approvals } from "../../core/approvals.ts";
import { emptyRecord, topicState, type LearnerRecord } from "../../core/record.ts";
import { createApp } from "../../server/app.ts";
import { openStore } from "../../server/store.ts";
import { allContent, tempDir } from "./helpers.ts";

const DAY = "2026-12-04";
const PORT = 4321;
const fresh = () => emptyRecord(DAY, "America/Los_Angeles");

function decide(r: LearnerRecord, topicId: string, sourceId: string, url: string, status: "approved" | "rejected") {
  r.approvals[topicId] ??= { sources: {}, requests: [] };
  r.approvals[topicId]!.sources[sourceId] = { status, on: DAY, url, history: [{ status, on: DAY }] };
}

describe("approvals in one place", () => {
  it("A10 lists every plan not yet accepted and every undecided source, across all topics", () => {
    const set = allContent();
    const a = pendingApprovals(set, fresh());
    // Topics she added wait on their plan; topics agreed in chat do not.
    for (const t of set) {
      const p = a.topics.find((x) => x.id === t.topic.id)!;
      expect(!!p.plan).toBe(!!t.topic.origin);
      expect(p.sources.map((s) => s.id)).toEqual(t.topic.sources.map((s) => s.id));
    }
    const plans = set.filter((t) => t.topic.origin).length;
    const sources = set.reduce((n, t) => n + t.topic.sources.length, 0);
    expect(a.count).toBe(plans + sources);
  });

  it("A10 a decided source leaves the list, a changed address brings it back, and a declined topic is skipped", () => {
    const set = allContent();
    const bible = set.find((t) => t.topic.id === "bible")!;
    const [first, second, third] = bible.topic.sources;
    const r = fresh();
    decide(r, "bible", first!.id, first!.url, "approved");
    decide(r, "bible", second!.id, second!.url, "rejected");
    decide(r, "bible", third!.id, "https://example.org/old-address", "approved");
    topicState(r, "geometry").placement = "declined";
    const a = pendingApprovals(set, r);
    const ids = a.topics.find((t) => t.id === "bible")!.sources.map((s) => s.id);
    expect(ids).not.toContain(first!.id);
    expect(ids).not.toContain(second!.id);
    expect(a.topics.find((t) => t.id === "bible")!.sources.find((s) => s.id === third!.id)?.status).toBe("lapsed");
    expect(a.topics.some((t) => t.id === "geometry")).toBe(false);
  });

  it("A10 each source names the written lessons it holds back, and those topics come first", () => {
    const set = allContent();
    const a = pendingApprovals(set, fresh());
    const mm = a.topics.find((t) => t.id === "mental-math")!;
    const written = mm.sources.find((s) => s.id === "benjamin-shermer")!.holds;
    expect(written.slice(0, 2)).toEqual(["Adding from Left to Right", "Subtracting with Complements"]); // in path order
    expect(written).toContain("Checking an Answer by Casting Out Nines");
    expect(mm.sources.find((s) => s.id === "great-courses")!.holds).toEqual([]);
    const holding = a.topics.map((t) => t.sources.some((s) => s.holds.length > 0));
    expect(holding).toEqual([...holding].sort((x, y) => Number(y) - Number(x)));
  });

  it("A10 a plan she accepted drops off; a new revision comes back marked as changed", () => {
    const set = allContent();
    const mm = set.find((t) => t.topic.id === "mental-math")!;
    const r = fresh();
    r.approvals["mental-math"] = { sources: {}, requests: [], plan: { accepted: true, on: DAY, planRev: mm.topic.planRev } };
    expect(pendingApprovals(set, r).topics.find((t) => t.id === "mental-math")!.plan).toBeUndefined();
    r.approvals["mental-math"]!.plan!.planRev = mm.topic.planRev - 1;
    expect(pendingApprovals(set, r).topics.find((t) => t.id === "mental-math")!.plan?.changed).toBe(true);
  });

  it("A10 the Approvals route and Today's count agree, and approving through the topic route clears an item", async () => {
    const set = allContent();
    const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date(`${DAY}T20:00:00Z`) });
    const app = createApp({ store, content: () => set, port: PORT });
    const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
    const get = async <T>(path: string) => (await (await app.request(path, { headers: h })).json()) as T;
    const before = await get<{ seq: number } & Approvals>("/api/approvals");
    expect((await get<{ approvals: number }>("/api/today")).approvals).toBe(before.count);
    const s = set.find((t) => t.topic.id === "wastewater")!.topic.sources[0]!;
    const res = await app.request(`/api/topics/wastewater/sources/${s.id}`, {
      method: "POST",
      headers: { ...h, origin: `http://127.0.0.1:${PORT}`, "content-type": "application/json" },
      body: JSON.stringify({ seq: before.seq, status: "approved" }),
    });
    expect(res.status).toBe(200);
    const after = await get<Approvals>("/api/approvals");
    expect(after.count).toBe(before.count - 1);
    expect(after.topics.find((t) => t.id === "wastewater")!.sources.some((x) => x.id === s.id)).toBe(false);
  });
});
