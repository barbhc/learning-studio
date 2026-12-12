import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isContentPath } from "../../core/content-files.ts";
import { contentFromFiles, phoneContent, type ContentFolderPlugin } from "../../app/phone/live-content.ts";
import { memoryFiles, openPhoneStore } from "../../app/phone/store.ts";
import { createApp } from "../../server/app.ts";
import { CONTENT_DIR, liveContent, loadContent, notesHash, readContentFiles, servedContent } from "../../server/content.ts";

const tmp = () => mkdtempSync(join(tmpdir(), "ls-live-"));
const copyTopic = (to: string, id: string) => cpSync(join(CONTENT_DIR, id), join(to, id), { recursive: true });
const asList = (dir: string) => [...readContentFiles(dir)].map(([path, text]) => ({ path, text }));

describe("The live content folder (docs/content-folder.md)", () => {
  it("C1 the Mac and the phone load the same files to the same content", async () => {
    const mac = servedContent(loadContent());
    const phone = await contentFromFiles(asList(CONTENT_DIR));
    expect(phone.problems).toEqual(mac.problems);
    expect(phone.content.map((t) => [t.topic.id, t.lessons.map((l) => l.id)])).toEqual(mac.content.map((t) => [t.topic.id, t.lessons.map((l) => l.id)]));
    const s = mac.content.find((t) => t.topic.id === "outlive")!.notes;
    const p = phone.content.find((t) => t.topic.id === "outlive")!.notes;
    for (const [id, n] of s) expect(p.get(id)?.hash).toBe(n.hash);
  });

  it("C1 only content files are read: topic, ideas, lessons and notes", () => {
    expect(isContentPath("outlive/topic.json")).toBe(true);
    expect(isContentPath("outlive/lessons/ch01.json")).toBe(true);
    expect(isContentPath("outlive/notes/attia-outlive.md")).toBe(true);
    expect(isContentPath("outlive/ideas.json")).toBe(true);
    expect(isContentPath("outlive/notes/deep/x.md")).toBe(false);
    expect(isContentPath("outlive/builder.py")).toBe(false);
    expect(isContentPath("../outlive/topic.json")).toBe(false);
  });

  it("C3 a lesson copied into the folder is served on the next look, with no restart", () => {
    const dir = tmp();
    copyTopic(dir, "wastewater");
    let t = 0;
    const live = liveContent(dir, { every: 1000, now: () => t, log: () => {} });
    const count = () => live.get().find((x) => x.topic.id === "wastewater")!.lessons.length;
    const before = count();
    const lessons = join(dir, "wastewater", "lessons");
    const [first] = [...readContentFiles(dir).keys()].filter((p) => p.startsWith("wastewater/lessons/"));
    const moved = join(dir, first!);
    const text = readFileSync(moved, "utf8");
    rmSync(moved);
    t += 500;
    expect(count()).toBe(before); // looked too recently to look again
    t += 1000;
    expect(count()).toBe(before - 1);
    writeFileSync(join(lessons, first!.split("/").pop()!), text);
    t += 1000;
    expect(count()).toBe(before);
    rmSync(dir, { recursive: true });
  });

  it("C3 a broken lesson in the folder is held back, not served", () => {
    const dir = tmp();
    copyTopic(dir, "wastewater");
    const live = liveContent(dir, { log: () => {} });
    const all = live.get().find((x) => x.topic.id === "wastewater")!.lessons;
    const path = [...readContentFiles(dir).keys()].find((p) => p.startsWith("wastewater/lessons/"))!;
    const lesson = JSON.parse(readFileSync(join(dir, path), "utf8"));
    const live2 = liveContent(dir, { log: () => {} });
    writeFileSync(join(dir, path), JSON.stringify({ ...lesson, sources: [...lesson.sources, "no-such-source"] }));
    const served = live2.get().find((x) => x.topic.id === "wastewater")!.lessons;
    expect(served.length).toBe(all.length - 1);
    expect(served.some((l) => l.id === lesson.id)).toBe(false);
    expect(live2.problems().length).toBeGreaterThan(0);
    rmSync(dir, { recursive: true });
  });

  it("C4 Settings says where lessons come from", async () => {
    const store = await openPhoneStore(memoryFiles(), { timeZone: "America/Los_Angeles", now: () => new Date("2026-12-12T18:00:00Z") });
    const app = createApp({ store, content: () => [], port: 0, inPage: true, contentWhere: () => ({ where: "/x/content/topics", live: true, held: 2 }) });
    const r = (await (await app.fetch(new Request("http://in-page.local/api/settings", { headers: { "x-learning-studio": "1" } }))).json()) as { content: unknown };
    expect(r.content).toEqual({ where: "/x/content/topics", live: true, held: 2 });
  });

  it("C5 the phone uses the built-in copy until she picks the folder, then the folder", async () => {
    const bundled = servedContent(loadContent()).content.filter((t) => t.topic.id === "wastewater");
    const dir = tmp();
    copyTopic(dir, "wastewater");
    copyTopic(dir, "outlive");
    let picked = false;
    const plugin: ContentFolderPlugin = {
      async pick() {
        picked = true;
        return { picked: true, name: "content" };
      },
      async read() {
        return picked ? { found: true, name: "content", files: asList(dir) } : { found: false, files: [] };
      },
    };
    const live = phoneContent(plugin, bundled);
    await live.refresh();
    expect(live.get().map((t) => t.topic.id)).toEqual(["wastewater"]);
    expect(live.where().live).toBe(false);
    await live.pick();
    expect(live.get().map((t) => t.topic.id)).toEqual(["outlive", "wastewater"]);
    expect(live.where()).toMatchObject({ live: true, held: 0 });
    rmSync(dir, { recursive: true });
  });

  it("C5 an empty or unreadable folder leaves the built-in copy in place", async () => {
    const bundled = servedContent(loadContent()).content.filter((t) => t.topic.id === "wastewater");
    let fail = false;
    const plugin: ContentFolderPlugin = {
      async pick() {
        return { picked: true };
      },
      async read() {
        if (fail) throw new Error("offline");
        return { found: true, name: "content", files: [] };
      },
    };
    const live = phoneContent(plugin, bundled);
    await live.refresh();
    expect(live.get()).toBe(bundled);
    fail = true;
    await live.refresh();
    expect(live.get()).toBe(bundled);
  });

  it("C6 publish-content copies checked content, removes what the repository dropped, and changes nothing on a second run", () => {
    const dir = tmp();
    const run = (...a: string[]) => execFileSync("npx", ["tsx", "scripts/publish-content.ts", "--to", dir, ...a], { encoding: "utf8" });
    expect(run("--topic", "wastewater")).toMatch(/^Copied \d+ file\(s\)/);
    expect(readContentFiles(dir)).toEqual(new Map([...readContentFiles(CONTENT_DIR)].filter(([p]) => p.startsWith("wastewater/"))));
    writeFileSync(join(dir, "wastewater", "lessons", "stale.json"), "{}");
    const again = run("--topic", "wastewater");
    expect(again).toMatch(/Copied 0 file\(s\).*removed 1/);
    expect(run("--topic", "wastewater")).toMatch(/Nothing changed/);
    expect(notesHash("x")).toHaveLength(16);
    rmSync(dir, { recursive: true });
  }, 60_000);
});
