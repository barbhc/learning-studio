import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bookId, bookStatus, guessMain, startPrompt, titleFromFile } from "../../core/add-book.ts";
import { openInbox, type BookRunner } from "../../server/add-book.ts";
import { memoryFiles, openPhoneStore } from "../../app/phone/store.ts";
import { createApp } from "../../server/app.ts";

const TODAY = "2026-12-12";
const box = () => {
  const dir = mkdtempSync(join(tmpdir(), "ls-inbox-"));
  const drop = (name: string, bytes = 10) => writeFileSync(join(dir, name), "x".repeat(bytes));
  return { dir, drop };
};

function fakeRunner() {
  const runs: { dir: string; end: (r: { ok: boolean; error?: string }) => void; stopped: boolean }[] = [];
  const runner: BookRunner = {
    name: "fake",
    start(o) {
      const r = { dir: o.dir, end: o.onEnd, stopped: false };
      runs.push(r);
      return { stop: () => (r.stopped = true) };
    },
  };
  return { runner, runs };
}

describe("Add a book (docs/add-a-book.md)", () => {
  it("K1 a book's folder name, title and full text are worked out from its files", () => {
    expect(bookId("Sapiens: A Brief History of Humankind", new Set())).toBe("sapiens-a-brief-history-of-humankind");
    expect(bookId("Sapiens", new Set(["sapiens"]))).toBe("sapiens-2");
    expect(titleFromFile("Sapiens_ A Brief History of Humankind by Yuval Noah Harari.epub")).toBe("Sapiens: A Brief History of Humankind");
    expect(guessMain([{ name: "Sapiens - A Graphic History, Volume 1.pdf", size: 9e7 }, { name: "Sapiens.epub", size: 3e6 }])).toBe("Sapiens.epub");
    expect(guessMain([{ name: "a.pdf", size: 1 }, { name: "b.pdf", size: 5 }])).toBe("b.pdf");
    expect(startPrompt("/x/inbox/sapiens")).toContain("add-book skill");
  });

  it("K2 the inbox lists the book files she dropped, loose or in a folder, and ignores other files", () => {
    const { dir, drop } = box();
    drop("Sapiens.epub");
    drop("notes.txt");
    mkdirSync(join(dir, "Graphic"));
    writeFileSync(join(dir, "Graphic", "Vol 1.pdf"), "x");
    writeFileSync(join(dir, "Graphic", "Vol 2.pdf"), "x");
    const p = openInbox({ dir }).list();
    expect(p.loose).toEqual([
      { name: "Graphic", kind: "folder", files: ["Vol 1.pdf", "Vol 2.pdf"] },
      { name: "Sapiens.epub", kind: "file", files: ["Sapiens.epub"] },
    ]);
    expect(p.books).toEqual([]);
  });

  it("K3 adding a book moves the files she picked into its own folder, as one book, and writes request.json", () => {
    const { dir, drop } = box();
    drop("Sapiens.epub", 3000);
    drop("Sapiens - A Graphic History, Volume 1.pdf", 9000);
    drop("Sapiens - A Graphic History, Volume 2.pdf", 9000);
    drop("Other.pdf");
    const inbox = openInbox({ dir });
    const b = inbox.add(
      { title: "Sapiens", kind: "nonfiction", from: "files", pick: ["Sapiens.epub", "Sapiens - A Graphic History, Volume 1.pdf", "Sapiens - A Graphic History, Volume 2.pdf"] },
      TODAY,
    );
    expect(b.request).toMatchObject({ id: "sapiens", output: "both", main: "Sapiens.epub", addedOn: TODAY });
    expect(b.request.files).toHaveLength(3);
    expect(existsSync(join(dir, "sapiens", "Sapiens.epub"))).toBe(true);
    expect(existsSync(join(dir, "Sapiens.epub"))).toBe(false);
    expect(JSON.parse(readFileSync(join(dir, "sapiens", "request.json"), "utf8")).title).toBe("Sapiens");
    expect(inbox.list().loose.map((l) => l.name)).toEqual(["Other.pdf"]);
    expect(b.status).toBe("added");
  });

  it("K3 a Libby book needs no files; a fiction book has no output; a file already gone is refused", () => {
    const { dir } = box();
    const inbox = openInbox({ dir });
    const l = inbox.add({ title: "What We Can Know", kind: "fiction", output: "both", from: "libby" }, TODAY);
    expect(l.request).toMatchObject({ kind: "fiction", from: "libby", files: [] });
    expect(l.request.output).toBeUndefined();
    expect(() => inbox.add({ title: "X", kind: "nonfiction", from: "files", pick: [] }, TODAY)).toThrow(/Pick the book's files/);
    expect(() => inbox.add({ title: "X", kind: "nonfiction", from: "files", pick: ["gone.epub"] }, TODAY)).toThrow(/no longer in the inbox/);
  });

  it("K4 she can say which file is the full text", () => {
    const { dir, drop } = box();
    drop("a.epub");
    drop("b.pdf", 99);
    const inbox = openInbox({ dir });
    inbox.add({ title: "A", kind: "nonfiction", from: "files", pick: ["a.epub", "b.pdf"] }, TODAY);
    expect(inbox.setMain("a", "b.pdf").request.main).toBe("b.pdf");
    expect(() => inbox.setMain("a", "c.pdf")).toThrow(/not part of this book/);
  });

  it("K5 Start runs Claude on one book at a time, and run.json says how it ended", () => {
    const { dir, drop } = box();
    drop("a.epub");
    drop("b.epub");
    const { runner, runs } = fakeRunner();
    const inbox = openInbox({ dir, runner, now: () => new Date("2026-12-12T19:00:00Z") });
    inbox.add({ title: "A", kind: "nonfiction", from: "files", pick: ["a.epub"] }, TODAY);
    inbox.add({ title: "B", kind: "nonfiction", from: "files", pick: ["b.epub"] }, TODAY);
    expect(inbox.start("a").status).toBe("working");
    expect(runs[0]!.dir).toBe(join(dir, "a"));
    expect(() => inbox.start("b")).toThrow(/already working/);
    runs[0]!.end({ ok: true });
    expect(inbox.list().books.find((b) => b.request.id === "a")!.run).toMatchObject({ state: "finished", endedAt: "2026-12-12T19:00:00.000Z" });
    inbox.start("b");
    expect(inbox.stop("b").status).toBe("stopped");
    expect(runs[1]!.stopped).toBe(true);
    runs[1]!.end({ ok: false, error: "aborted" }); // a run's late end does not overwrite Stop
    expect(inbox.list().books.find((b) => b.request.id === "b")!.run!.state).toBe("stopped");
  });

  it("K5 Start waits for files still downloading, and a run left working by a closed app is closed out", () => {
    const { dir, drop } = box();
    drop("a.epub");
    const { runner } = fakeRunner();
    const inbox = openInbox({ dir, runner });
    inbox.add({ title: "A", kind: "nonfiction", from: "files", pick: ["a.epub"] }, TODAY);
    const req = JSON.parse(readFileSync(join(dir, "a", "request.json"), "utf8"));
    writeFileSync(join(dir, "a", "request.json"), JSON.stringify({ ...req, files: [...req.files, "b.pdf"] }));
    expect(() => inbox.start("a")).toThrow(/download from iCloud/);
    writeFileSync(join(dir, "a", "run.json"), JSON.stringify({ state: "working", startedAt: "2026-12-12T18:00:00Z" }));
    openInbox({ dir, runner }).closeOrphans();
    expect(inbox.list().books[0]!.run!.state).toBe("stopped");
    expect(openInbox({ dir }).list().books[0]!.missing).toEqual(["b.pdf"]);
    expect(() => openInbox({ dir }).start("a")).toThrow(/on your Mac/);
  });

  it("K6 Claude's progress shows on the page; sources to approve read as waiting on her", () => {
    const { dir, drop } = box();
    drop("a.epub");
    const inbox = openInbox({ dir });
    inbox.add({ title: "A", kind: "nonfiction", from: "files", pick: ["a.epub"] }, TODAY);
    writeFileSync(join(dir, "a", "progress.json"), JSON.stringify({ step: "Sources ready for you to approve", waitingOnYou: true, topicId: "a" }));
    writeFileSync(join(dir, "a", "run.json"), JSON.stringify({ state: "finished", startedAt: "x", endedAt: "y" }));
    const b = inbox.list().books[0]!;
    expect(b.status).toBe("waiting-on-you");
    expect(b.progress).toMatchObject({ topicId: "a" });
    writeFileSync(join(dir, "a", "progress.json"), JSON.stringify({ step: "x", topicId: "../../etc" }));
    expect(inbox.list().books[0]!.progress).toBeUndefined(); // a bad field: the whole file is not trusted
    expect(bookStatus(undefined, undefined)).toBe("added");
  });

  it("K7 the iPhone shows Add a book but sends her to the Mac to add and start", async () => {
    const store = await openPhoneStore(memoryFiles(), { timeZone: "America/Los_Angeles", now: () => new Date("2026-12-12T18:00:00Z") });
    const app = createApp({ store, content: () => [], port: 0, inPage: true });
    const h = { "x-learning-studio": "1", "content-type": "application/json" };
    const get = await (await app.fetch(new Request("http://in-page.local/api/books-inbox", { headers: h }))).json();
    expect(get).toMatchObject({ canAdd: false, books: [] });
    const post = await app.fetch(new Request("http://in-page.local/api/books-inbox", { method: "POST", headers: h, body: JSON.stringify({ title: "A", kind: "fiction", from: "libby" }) }));
    expect(post.status).toBe(409);
  });

  it("K8 on the Mac the routes add, start and stop a book", async () => {
    const { dir, drop } = box();
    drop("a.epub");
    const { runner } = fakeRunner();
    const store = await openPhoneStore(memoryFiles(), { timeZone: "America/Los_Angeles", now: () => new Date("2026-12-12T18:00:00Z") });
    const app = createApp({ store, content: () => [], port: 0, inPage: true, inbox: openInbox({ dir, runner }) });
    const h = { "x-learning-studio": "1", "content-type": "application/json" };
    const post = (path: string, body: unknown) => app.fetch(new Request(`http://in-page.local${path}`, { method: "POST", headers: h, body: JSON.stringify(body) }));
    const added = await (await post("/api/books-inbox", { title: "A", kind: "nonfiction", from: "files", pick: ["a.epub"] })).json();
    expect(added.book.request.id).toBe("a");
    expect((await (await post("/api/books-inbox/a/start", {})).json()).books[0].status).toBe("working");
    expect((await (await post("/api/books-inbox/a/stop", {})).json()).books[0].status).toBe("stopped");
    expect((await post("/api/books-inbox/a/stop", {})).status).toBe(409);
    expect((await post("/api/books-inbox/..%2Fx/start", {})).status).toBe(400);
  });
});
