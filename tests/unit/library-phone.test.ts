import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ShelfFile } from "../../core/library.ts";
import type { LibraryPayload } from "../../core/view.ts";
import { phoneShelf, type BooksFolderPlugin } from "../../app/phone/books.ts";
import { memoryFiles, openPhoneStore } from "../../app/phone/store.ts";
import { createApp } from "../../server/app.ts";
import { realContent } from "./helpers.ts";

const FIXTURE = resolve(import.meta.dirname, "..", "fixtures", "books");
const fixtureFiles = (): ShelfFile[] =>
  readdirSync(FIXTURE).map((name) => ({ name, text: readFileSync(join(FIXTURE, name), "utf8"), modified: statSync(join(FIXTURE, name)).mtime.toISOString().slice(0, 10) }));

/** A stand-in for ios/App/App/BooksFolderPlugin.swift: a folder she may or may not have picked. */
function fakePlugin(start: ShelfFile[] | null) {
  let folder = start;
  const calls: string[] = [];
  const plugin: BooksFolderPlugin = {
    async pick() {
      calls.push("pick");
      folder = fixtureFiles();
      return { picked: true, name: "Books" };
    },
    async read() {
      calls.push("read");
      return folder ? { found: true, name: "Books", files: folder } : { found: false, files: [] };
    },
  };
  return { plugin, calls, set: (f: ShelfFile[]) => (folder = f) };
}

async function phoneApp(books: ReturnType<typeof phoneShelf>) {
  const store = await openPhoneStore(memoryFiles(), { timeZone: "America/Los_Angeles", now: () => new Date("2026-12-11T18:00:00Z") });
  const content = realContent();
  const app = createApp({ store, content: () => content, port: 0, inPage: true, library: books.get });
  return async () => (await (await app.fetch(new Request("http://in-page.local/api/library", { headers: { "x-learning-studio": "1" } }))).json()) as LibraryPayload;
}

describe("Library on the iPhone: the Books folder she picked", () => {
  it("V7 before she picks a folder the Library says so; after she picks it, her summaries are listed", async () => {
    const fake = fakePlugin(null);
    const books = phoneShelf(fake.plugin);
    const library = await phoneApp(books);
    await books.refresh();
    expect((await library()).found).toBe(false);

    expect(await books.pick()).toBe(true);
    const after = await library();
    expect(after.found).toBe(true);
    expect(after.where).toMatch(/Books folder you chose on this phone/);
    expect(after.books.map((b) => b.title).sort()).toEqual(["Good Energy", "Tiny Habits"]);
  });

  it("V7 the folder is read fresh each time, so a new summary shows up; only markdown files count", async () => {
    const fake = fakePlugin(fixtureFiles().filter((f) => f.name.startsWith("Means")));
    const books = phoneShelf(fake.plugin);
    const library = await phoneApp(books);
    await books.refresh();
    expect((await library()).books.map((b) => b.title)).toEqual(["Good Energy"]);
    fake.set([...fixtureFiles(), { name: ".hidden.md", text: "---\ntype: book-summary\n---\n" }, { name: "notes.txt", text: "**Summarized:** today" }]);
    await books.refresh();
    expect((await library()).books.map((b) => b.title).sort()).toEqual(["Good Energy", "Tiny Habits"]);
  });

  it("V7 summaries iCloud is still downloading are counted and said, not silently missing", async () => {
    const plugin: BooksFolderPlugin = {
      pick: async () => ({ picked: true }),
      read: async () => ({ found: true, name: "Books", files: fixtureFiles().filter((f) => f.name.startsWith("Means")), waiting: 2 }),
    };
    const books = phoneShelf(plugin);
    await books.refresh();
    expect(books.get().where).toMatch(/2 summaries are still downloading from iCloud/);
    expect(books.get().files).toHaveLength(1);
  });

  it("V7 a failed read keeps the last good list instead of emptying the Library", async () => {
    const fake = fakePlugin(fixtureFiles());
    const books = phoneShelf(fake.plugin);
    await books.refresh();
    fake.plugin.read = async () => {
      throw new Error("The folder is offline");
    };
    const quiet = console.error;
    console.error = () => {};
    await books.refresh();
    console.error = quiet;
    expect(books.get().found).toBe(true);
    expect(books.get().files.length).toBeGreaterThan(0);
  });

  it("V2 the phone plugin has no way to write to the folder", () => {
    const swift = readFileSync(resolve(import.meta.dirname, "..", "..", "ios", "App", "App", "BooksFolderPlugin.swift"), "utf8");
    const code = swift.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
    expect(code).not.toMatch(/\.write\(|createFile|removeItem|moveItem|copyItem|replaceItem|forWritingTo|coordinate\(writingItemAt/);
    expect(swift).toMatch(/CAPPluginMethod\(name: "pick"/);
    expect(swift).toMatch(/CAPPluginMethod\(name: "read"/);
    expect(swift).toMatch(/jsName = "BooksFolder"/);
  });
});
