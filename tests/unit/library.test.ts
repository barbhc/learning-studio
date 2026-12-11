import { createHash } from "node:crypto";
import { cpSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { bookId, inline, parseBook, shelfBooks, toDay } from "../../core/library.ts";
import type { BookPayload, LibraryPayload } from "../../core/view.ts";
import { createApp } from "../../server/app.ts";
import { readShelf } from "../../server/library.ts";
import { openStore } from "../../server/store.ts";
import { realContent, tempDir } from "./helpers.ts";

const FIXTURE = resolve(import.meta.dirname, "..", "fixtures", "books");
const PORT = 4321;

function setup(dir = FIXTURE) {
  const store = openStore({ dir: tempDir(), timeZone: "America/Los_Angeles", now: () => new Date("2026-12-11T18:00:00Z") });
  const content = realContent();
  const app = createApp({ store, content: () => content, port: PORT, library: () => readShelf(dir) });
  const h = { host: `127.0.0.1:${PORT}`, "x-learning-studio": "1" };
  const get = async <T,>(p: string) => {
    const r = await app.request(p, { headers: h });
    return { status: r.status, body: (await r.json()) as T };
  };
  const post = async (p: string, body: unknown) => {
    const r = await app.request(p, { method: "POST", headers: { ...h, origin: `http://127.0.0.1:${PORT}`, "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  };
  return { store, get, post };
}

const digest = (dir: string) =>
  createHash("sha256")
    .update(readdirSync(dir).sort().map((f) => f + readFileSync(join(dir, f), "utf8")).join("\n"))
    .digest("hex");

describe("Library: book summaries from the vault", () => {
  it("V1 lists the summaries in the Books folder, old and new format, and leaves other notes out", async () => {
    const { get } = setup();
    const { body } = await get<LibraryPayload>("/api/library");
    expect(body.found).toBe(true);
    expect(body.books.map((b) => b.title).sort()).toEqual(["Good Energy", "Tiny Habits"]);
    const ge = body.books.find((b) => b.id === "means-good-energy")!;
    expect(ge).toMatchObject({ author: "Casey Means", summarized: "2026-08-06", highlights: 404, status: "unknown", topics: ["Health", "Nutrition", "Science"] });
    expect(ge.coreArgument).toMatch(/one root cause/);
    const th = body.books.find((b) => b.id === "fogg-tiny-habits")!;
    expect(th).toMatchObject({ author: "BJ Fogg", status: "to-read", chaptersTotal: 2, topics: ["Habits", "Behavior"], summarized: "2026-12-11" });
  });

  it("V1 splits a summary into its parts and chapters", () => {
    const b = parseBook({ name: "Means - Good Energy.md", text: readFileSync(join(FIXTURE, "Means - Good Energy.md"), "utf8") })!;
    expect(b.sections.map((s) => s.title)).toEqual(["Part 1: Overview", "Part 2: Thematic Concepts", "Part 3: Chapter-by-Chapter Detail", "Candidate Insights"]);
    expect(b.sections[2]!.parts.map((p) => p.title)).toEqual(["Chapter 1: A Nation", "Chapter 2: Machinery"]);
    expect(new Set(b.sections.flatMap((s) => [s.id, ...s.parts.map((p) => p.id)])).size).toBe(7);
    expect(bookId("Means - Good Energy.md")).toBe("means-good-energy");
    expect(toDay("August 6, 2026")).toBe("2026-08-06");
  });

  it("V2 never writes to the Books folder", async () => {
    const dir = tempDir("ls-books-");
    cpSync(FIXTURE, dir, { recursive: true });
    const before = digest(dir);
    const { get, post } = setup(dir);
    const { body } = await get<LibraryPayload>("/api/library");
    const book = await get<BookPayload>("/api/library/fogg-tiny-habits");
    const part = book.body.book.sections[1]!.parts[0]!.id;
    expect((await post("/api/library/fogg-tiny-habits/place", { seq: body.seq, section: part, read: { part, done: true } })).status).toBe(200);
    expect(digest(dir)).toBe(before);
    expect(readFileSync(resolve("server/library.ts"), "utf8")).not.toMatch(/\b(write\w*|append\w*|unlink\w*|rename\w*|mkdir\w*|rm\w*|copyFile\w*|createWriteStream|cp\w*)\s*\(/);
  });

  it("V3 builds the page from the markdown with no HTML and only web links", () => {
    expect(inline("a [link](https://example.com) and [bad](javascript:void)")).toEqual([
      { t: "text", v: "a " },
      { t: "link", href: "https://example.com", c: [{ t: "text", v: "link" }] },
      { t: "text", v: " and bad" },
    ]);
    const b = shelfBooks(readShelf(FIXTURE)).find((x) => x.id === "fogg-tiny-habits")!;
    // The script tag is text, for the page to show as text; nothing in a block is markup.
    expect(JSON.stringify(b.sections[0])).toContain("<script>");
    expect(inline("**bold** and *it* and ![[pic.png]] and [[Note|shown]]")).toEqual([
      { t: "b", c: [{ t: "text", v: "bold" }] },
      { t: "text", v: " and " },
      { t: "i", c: [{ t: "text", v: "it" }] },
      { t: "text", v: " and  and shown" },
    ]);
  });

  it("V4 remembers where she stopped and which chapters she read, in her record", async () => {
    const { get, post, store } = setup();
    const lib = await get<LibraryPayload>("/api/library");
    const book = await get<BookPayload>("/api/library/means-good-energy");
    const ch2 = book.body.book.sections[2]!.parts[1]!;
    const r1 = await post("/api/library/means-good-energy/place", { seq: lib.body.seq, section: ch2.id });
    expect(r1.status).toBe(200);
    const r2 = await post("/api/library/means-good-energy/place", { seq: r1.body.seq, read: { part: ch2.id, done: true } });
    expect(r2.body.place).toEqual({ opened: "2026-12-11", section: ch2.id, read: [ch2.id] });
    expect(store.read().library?.["means-good-energy"]?.section).toBe(ch2.id);
    const again = await get<LibraryPayload>("/api/library");
    expect(again.body.books.find((b) => b.id === "means-good-energy")).toMatchObject({ at: "Chapter 2: Machinery" });
    expect((await post("/api/library/means-good-energy/place", { seq: r2.body.seq, section: "no-such-part" })).status).toBe(400);
    expect((await post("/api/library/means-good-energy/place", { seq: 0, section: ch2.id })).status).toBe(409);
  });

  it("V5 says plainly when the Books folder is missing, and a gone summary is a 404", async () => {
    const { get } = setup(join(tempDir(), "nowhere"));
    const { status, body } = await get<LibraryPayload>("/api/library");
    expect(status).toBe(200);
    expect(body).toMatchObject({ found: false, books: [] });
    expect((await get("/api/library/means-good-energy")).status).toBe(404);
  });

  it("V6 keeps what she highlights in her record, only text that is in that part, and lets her remove it", async () => {
    const { get, post, store } = setup();
    const lib = await get<LibraryPayload>("/api/library");
    const book = await get<BookPayload>("/api/library/means-good-energy");
    const ch1 = book.body.book.sections[2]!.parts[0]!.id;
    const r1 = await post("/api/library/means-good-energy/highlights", { seq: lib.body.seq, part: ch1, text: "First   chapter\npoint" });
    expect(r1.status).toBe(200);
    expect((r1.body.place as { highlights: unknown[] }).highlights).toEqual([{ id: "h1", part: ch1, text: "First chapter point", on: "2026-12-11" }]);
    // The same words again do not make a second highlight; words from elsewhere are refused.
    const r2 = await post("/api/library/means-good-energy/highlights", { seq: r1.body.seq, part: ch1, text: "First chapter point" });
    expect((r2.body.place as { highlights: unknown[] }).highlights).toHaveLength(1);
    expect((await post("/api/library/means-good-energy/highlights", { seq: r2.body.seq, part: ch1, text: "Second chapter point" })).status).toBe(400);
    expect(store.read().library?.["means-good-energy"]?.highlights?.[0]?.text).toBe("First chapter point");
    const r3 = await post("/api/library/means-good-energy/highlights/h1/remove", { seq: r2.body.seq });
    expect((r3.body.place as { highlights: unknown[] }).highlights).toEqual([]);
    expect((await post("/api/library/means-good-energy/highlights/h1/remove", { seq: r3.body.seq })).status).toBe(404);
  });
});
