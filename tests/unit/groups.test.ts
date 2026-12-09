import { describe, expect, it } from "vitest";
import { groupSources } from "../../core/approvals.ts";
import { createApp } from "../../server/app.ts";
import { openStore } from "../../server/store.ts";
import { allContent, tempDir } from "./helpers.ts";

const src = (id: string, url: string, publisher: string) => ({ id, url, publisher });

describe("sources grouped by site", () => {
  it("A11 sources from one site are one group, in the order they first appear; a DOI link groups by publisher", () => {
    const g = groupSources([
      src("a", "https://www.britannica.com/topic/Proverbs", "Encyclopaedia Britannica"),
      src("b", "https://bible-api.com/proverbs+15", "World English Bible"),
      src("c", "https://britannica.com/topic/Eden", "Encyclopaedia Britannica"),
      src("d", "https://doi.org/10.1/x", "Circulation Research"),
      src("e", "https://doi.org/10.2/y", "CA: A Cancer Journal"),
    ]);
    expect(g.map((x) => [x.name, x.sources.map((s) => s.id)])).toEqual([
      ["Encyclopaedia Britannica", ["a", "c"]],
      ["World English Bible", ["b"]],
      ["Circulation Research", ["d"]],
      ["CA: A Cancer Journal", ["e"]],
    ]);
  });

  it("A11 the Bible topic's 79 sources come down to far fewer decisions", () => {
    const bible = allContent().find((t) => t.topic.id === "bible")!;
    const groups = groupSources(bible.topic.sources);
    expect(bible.topic.sources).toHaveLength(79);
    expect(groups.find((x) => x.name === "Encyclopaedia Britannica")?.sources).toHaveLength(13);
    expect(groups.length).toBeLessThan(16);
  });

  it("A11 one tap approves a whole group, saved one by one in a single write", async () => {
    const content = allContent();
    const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date("2026-12-08T04:00:00Z") });
    const app = createApp({ store, content: () => content, port: 4321 });
    const ids = groupSources(content.find((t) => t.topic.id === "bible")!.topic.sources).find((x) => x.name === "Encyclopaedia Britannica")!.sources.map((s) => s.id);
    const h = { host: "127.0.0.1:4321", origin: "http://127.0.0.1:4321", "x-learning-studio": "1", "content-type": "application/json" };
    const r = await app.request("/api/topics/bible/sources", { method: "POST", headers: h, body: JSON.stringify({ seq: 0, status: "approved", ids }) });
    expect(r.status).toBe(200);
    const rec = store.read();
    expect(rec.seq).toBe(1);
    for (const id of ids) expect(rec.approvals.bible?.sources[id]?.status).toBe("approved");
    const bad = await app.request("/api/topics/bible/sources", { method: "POST", headers: h, body: JSON.stringify({ seq: 1, status: "approved", ids: ["no-such"] }) });
    expect(bad.status).toBe(404);
  });
});
