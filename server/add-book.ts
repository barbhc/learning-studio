import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import {
  BOOK_FILE,
  BookProgress,
  BookRequest,
  BookRun,
  bookId,
  bookStatus,
  guessMain,
  InboxError,
  startPrompt,
  type AddBookPayload,
  type BookView,
  type InboxLoose,
} from "../core/add-book.ts";

/**
 * K2 (docs/add-a-book.md): the inbox in iCloud Drive, beside the live content folder. The app only
 * makes book folders, moves files she dropped in the inbox into them, and writes request.json and
 * run.json. It never edits, renames or deletes a book file.
 *   LEARNING_STUDIO_INBOX  another inbox folder (the tests point it at a temporary one)
 */
export function defaultInboxDir(): string {
  return join(homedir(), "Library/Mobile Documents/com~apple~CloudDocs/Learning Studio/inbox");
}

/** What Start runs: Claude on her Mac, working one book. Tests pass a stand-in. */
export interface BookRunner {
  readonly name: string;
  start(o: { dir: string; request: BookRequest; onEnd: (r: { ok: boolean; error?: string }) => void }): { stop: () => void };
}

const readJson = <T>(file: string, schema: { safeParse: (x: unknown) => { success: true; data: T } | { success: false } }): T | undefined => {
  try {
    const r = schema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    return r.success ? r.data : undefined;
  } catch {
    return undefined;
  }
};

const write = (file: string, data: unknown) => writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf8");

export function openInbox(o: { dir?: string; runner?: BookRunner; now?: () => Date } = {}) {
  const dir = o.dir ?? process.env.LEARNING_STUDIO_INBOX ?? defaultInboxDir();
  const now = o.now ?? (() => new Date());
  const running = new Map<string, { stop: () => void }>();

  const bookDir = (id: string) => {
    if (!/^[a-z0-9-]+$/.test(id)) throw new InboxError(400, "no such book");
    return join(dir, id);
  };
  const request = (id: string) => readJson(join(bookDir(id), "request.json"), BookRequest);

  const filesIn = (folder: string) =>
    existsSync(folder) ? readdirSync(folder).filter((n) => BOOK_FILE.test(n) && !n.startsWith(".")).sort() : [];

  function list(): AddBookPayload {
    if (!existsSync(dir)) return { canAdd: true, where: dir, loose: [], books: [] };
    const loose: InboxLoose[] = [];
    const books: BookView[] = [];
    for (const name of readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const path = join(dir, name);
      let st;
      try {
        st = statSync(path);
      } catch {
        continue;
      }
      if (st.isFile()) {
        if (BOOK_FILE.test(name)) loose.push({ name, kind: "file", files: [name] });
        continue;
      }
      if (!st.isDirectory()) continue;
      const req = readJson(join(path, "request.json"), BookRequest);
      if (!req) {
        const files = filesIn(path);
        if (files.length) loose.push({ name, kind: "folder", files });
        continue;
      }
      const run = readJson(join(path, "run.json"), BookRun);
      const progress = readJson(join(path, "progress.json"), BookProgress);
      const here = new Set(filesIn(path));
      books.push({
        request: req,
        ...(run ? { run } : {}),
        ...(progress ? { progress } : {}),
        missing: req.files.filter((f) => !here.has(f)),
        status: bookStatus(run, progress),
      });
    }
    books.sort((a, b) => (a.request.addedOn < b.request.addedOn ? 1 : a.request.addedOn > b.request.addedOn ? -1 : a.request.title.localeCompare(b.request.title)));
    return { canAdd: true, where: dir, loose, books };
  }

  /** K3: a new book. Loose files she picked move into the book's own folder; a folder she dropped becomes the book's folder. */
  function add(b: { title: string; kind: "nonfiction" | "fiction"; output?: "summary" | "course" | "both"; from: "files" | "libby"; pick?: string[]; main?: string }, today: string): BookView {
    mkdirSync(dir, { recursive: true });
    const current = list();
    const picked = b.from === "files" ? (b.pick ?? []) : [];
    if (b.from === "files" && picked.length === 0) throw new InboxError(400, "Pick the book's files from your inbox.");
    const found = picked.map((p) => current.loose.find((l) => l.name === p));
    if (found.some((f) => !f)) throw new InboxError(409, "A file you picked is no longer in the inbox. The list has been reloaded.");
    const folders = found.filter((f) => f!.kind === "folder");
    if (folders.length > 1 || (folders.length === 1 && found.length > 1)) throw new InboxError(400, "Pick one folder, or loose files, for one book.");

    const taken = new Set(readdirSync(dir).map((n) => n.toLowerCase()));
    let id: string;
    if (folders.length === 1 && /^[a-z0-9-]+$/.test(folders[0]!.name)) id = folders[0]!.name;
    else id = bookId(b.title, taken);
    const target = join(dir, id);

    if (folders.length === 1) {
      if (folders[0]!.name !== id) renameSync(join(dir, folders[0]!.name), target);
    } else {
      mkdirSync(target, { recursive: true });
      for (const f of found) renameSync(join(dir, f!.name), join(target, basename(f!.name)));
    }
    const files = filesIn(target);
    const main = b.main && files.includes(b.main) ? b.main : guessMain(files.map((n) => ({ name: n, size: statSync(join(target, n)).size })));
    const req = BookRequest.parse({
      id,
      title: b.title,
      kind: b.kind,
      ...(b.kind === "nonfiction" ? { output: b.output ?? "both" } : {}),
      from: b.from,
      files,
      ...(main ? { main } : {}),
      addedOn: today,
    });
    write(join(target, "request.json"), req);
    return list().books.find((x) => x.request.id === id)!;
  }

  function setMain(id: string, main: string): BookView {
    const req = request(id);
    if (!req) throw new InboxError(404, "no such book");
    if (!req.files.includes(main)) throw new InboxError(400, "That file is not part of this book.");
    write(join(bookDir(id), "request.json"), { ...req, main });
    return list().books.find((x) => x.request.id === id)!;
  }

  /** K5: Start. One book at a time; the run's end is written to run.json, whatever happens. */
  function start(id: string): BookView {
    if (!o.runner) throw new InboxError(409, "Start works in the Learning Studio app on your Mac.");
    const req = request(id);
    if (!req) throw new InboxError(404, "no such book");
    if (running.size > 0) throw new InboxError(409, "Claude is already working on a book. Start this one when that one is done, or stop it.");
    const folder = bookDir(id);
    const missing = req.files.filter((f) => !existsSync(join(folder, f)));
    if (missing.length) throw new InboxError(409, `Still waiting for ${missing.join(", ")} to download from iCloud.`);
    const runFile = join(folder, "run.json");
    write(runFile, { state: "working", startedAt: now().toISOString() });
    const end = (state: "finished" | "failed" | "stopped", error?: string) => {
      running.delete(id);
      const was = readJson(runFile, BookRun);
      write(runFile, { state, startedAt: was?.startedAt ?? now().toISOString(), endedAt: now().toISOString(), ...(error ? { error: error.slice(0, 2_000) } : {}) });
    };
    try {
      const handle = o.runner.start({
        dir: resolve(folder),
        request: req,
        onEnd: (r) => {
          if (running.has(id)) end(r.ok ? "finished" : "failed", r.error);
        },
      });
      running.set(id, handle);
    } catch (e) {
      end("failed", (e as Error).message);
    }
    return list().books.find((x) => x.request.id === id)!;
  }

  function stop(id: string): BookView {
    const h = running.get(id);
    if (!h) throw new InboxError(409, "Claude is not working on this book.");
    running.delete(id);
    h.stop();
    const runFile = join(bookDir(id), "run.json");
    const was = readJson(runFile, BookRun);
    write(runFile, { state: "stopped", startedAt: was?.startedAt ?? now().toISOString(), endedAt: now().toISOString() });
    return list().books.find((x) => x.request.id === id)!;
  }

  /** A run.json left at "working" by an app that quit mid-run is closed out when the app starts again. */
  function closeOrphans() {
    for (const b of list().books) {
      if (b.run?.state === "working" && !running.has(b.request.id)) {
        write(join(bookDir(b.request.id), "run.json"), { ...b.run, state: "stopped", endedAt: now().toISOString(), error: "The app was closed while Claude was working. Tap Start to pick up where it left off." });
      }
    }
  }

  return { dir, list, add, setMain, start, stop, closeOrphans, runner: o.runner?.name ?? "none" };
}
export type Inbox = ReturnType<typeof openInbox>;

/**
 * K5: Claude on her Mac, through the Claude Agent SDK and her own Claude account, in this
 * repository, with the project's and her own skills. Auto mode decides each step; a Libby book
 * also gets Claude in Chrome, where she is signed in to Libby. What it says goes to log.txt.
 */
export class AgentSdkBookRunner implements BookRunner {
  readonly name = "agent-sdk";
  constructor(
    private readonly repo: string,
    private readonly model = "claude-opus-5-5",
  ) {}
  start(o: { dir: string; request: BookRequest; onEnd: (r: { ok: boolean; error?: string }) => void }) {
    const abortController = new AbortController();
    const log = join(o.dir, "log.txt");
    const say = (line: string) => {
      try {
        writeFileSync(log, `${new Date().toISOString()} ${line}\n`, { flag: "a" });
      } catch {
        // the log is a convenience; a failed write must not stop the run
      }
    };
    void (async () => {
      try {
        const { query } = await import("@anthropic-ai/claude-agent-sdk");
        say(`Start: ${o.request.title}`);
        let ok = false;
        let error: string | undefined;
        for await (const m of query({
          prompt: startPrompt(o.dir),
          options: {
            model: this.model,
            cwd: this.repo,
            additionalDirectories: [o.dir],
            settingSources: ["user", "project"],
            permissionMode: "auto",
            abortController,
            ...(o.request.from === "libby" ? { extraArgs: { chrome: null } } : {}),
          },
        })) {
          if (m.type === "assistant") {
            for (const part of m.message.content) if (part.type === "text" && part.text.trim()) say(part.text.trim().slice(0, 4_000));
          } else if (m.type === "result") {
            ok = m.subtype === "success";
            if (!ok) error = `Claude stopped: ${m.subtype}`;
          }
        }
        say(ok ? "Done." : `Stopped: ${error}`);
        o.onEnd({ ok, ...(error ? { error } : {}) });
      } catch (e) {
        const msg = abortController.signal.aborted ? "stopped" : (e as Error).message;
        say(`Stopped: ${msg}`);
        o.onEnd({ ok: false, error: msg });
      }
    })();
    return { stop: () => abortController.abort() };
  }
}
