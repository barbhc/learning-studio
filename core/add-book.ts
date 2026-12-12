import { z } from "zod";

/**
 * Add a book (docs/add-a-book.md, K1 to K8). One Start turns a book into a summary, a course, or,
 * for a novel, a fiction guide. The book's files and three small JSON files live in a folder of
 * its own in the inbox: iCloud Drive/Learning Studio/inbox/<id>/.
 *   request.json   what she asked for; written by the app when she adds the book
 *   run.json       whether Claude is working on it; written by the app when she taps Start or Stop
 *   progress.json  how far it got; written by Claude while it works (the add-book skill)
 * None of this is her learner record, and the app writes nowhere else for it.
 */

/** A refusal the page shows as it is. */
export class InboxError extends Error {
  constructor(
    readonly status: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

export const BOOK_FILE = /\.(epub|pdf)$/i;

export const BookRequest = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(1).max(200),
  kind: z.enum(["nonfiction", "fiction"]),
  // Non-fiction only. Barb, 12 Dec 2026: Both is the default.
  output: z.enum(["summary", "course", "both"]).optional(),
  from: z.enum(["files", "libby"]),
  files: z.array(z.string().min(1).max(300)), // names inside the book's folder
  main: z.string().min(1).max(300).optional(), // the full text; the others are companions
  addedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type BookRequest = z.infer<typeof BookRequest>;

export const BookRun = z.object({
  state: z.enum(["working", "finished", "failed", "stopped"]),
  startedAt: z.string(),
  endedAt: z.string().optional(),
  error: z.string().max(2_000).optional(),
});
export type BookRun = z.infer<typeof BookRun>;

/** Written by Claude. Read loosely: a field it gets wrong is left out, never trusted for a path. */
export const BookProgress = z.object({
  step: z.string().max(200),
  note: z.string().max(2_000).optional(),
  waitingOnYou: z.boolean().optional(), // sources to approve in the app
  topicId: z.string().regex(/^[a-z0-9-]+$/).optional(), // the course, once planned
  summary: z.string().max(300).optional(), // the summary's name in the vault Books folder
  guideUrl: z.string().url().max(500).optional(), // a fiction guide in Literary Companion
  updatedAt: z.string().optional(),
});
export type BookProgress = z.infer<typeof BookProgress>;

/** What the Add a book page shows for one book. */
export type BookView = {
  request: BookRequest;
  run?: BookRun;
  progress?: BookProgress;
  missing: string[]; // files the request names that are not in its folder (yet)
  status: "added" | "working" | "waiting-on-you" | "finished" | "failed" | "stopped";
};

export type InboxLoose = { name: string; kind: "file" | "folder"; files: string[] };

export type AddBookPayload = {
  /** False on the iPhone for now: books are added and started in the Mac app. */
  canAdd: boolean;
  where: string;
  loose: InboxLoose[]; // book files dropped in the inbox, not yet part of a book
  books: BookView[];
};

export function bookStatus(run?: BookRun, progress?: BookProgress): BookView["status"] {
  if (run?.state === "working") return "working";
  if (run?.state === "failed") return "failed";
  if (run?.state === "stopped") return "stopped";
  if (progress?.waitingOnYou) return "waiting-on-you";
  if (run?.state === "finished") return "finished";
  return "added";
}

/** A folder name for a book: lower case, a-z 0-9 and -, unique among the names given. */
export function bookId(title: string, taken: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/, "") || "book";
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** The full text among several files: an epub before a PDF, then the largest. */
export function guessMain(files: { name: string; size: number }[]): string | undefined {
  const sorted = [...files].sort((a, b) => {
    const ea = /\.epub$/i.test(a.name) ? 0 : 1;
    const eb = /\.epub$/i.test(b.name) ? 0 : 1;
    return ea - eb || b.size - a.size || a.name.localeCompare(b.name);
  });
  return sorted[0]?.name;
}

/** A title from a file name: "Sapiens_ A Brief History ... by Yuval Noah Harari.epub" -> "Sapiens: A Brief History ...". */
export function titleFromFile(name: string): string {
  return name
    .replace(BOOK_FILE, "")
    .replace(/\s+by\s+.+$/i, "")
    .replace(/_ /g, ": ")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The prompt Start sends to Claude on her Mac. Everything else is in the add-book skill. */
export function startPrompt(dir: string): string {
  return `Use the add-book skill (.claude/skills/add-book/SKILL.md) on the book whose folder is ${JSON.stringify(dir)}. Read request.json there first. Write your progress to progress.json in that folder as you go.`;
}
