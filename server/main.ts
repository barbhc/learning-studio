import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDay } from "../core/dates.ts";
import { createApp } from "./app.ts";
import { contentDir, liveContent } from "./content.ts";
import { AgentSdkBookRunner, openInbox } from "./add-book.ts";
import { readShelf } from "./library.ts";
import { defaultDataDir, openStore, PREV, RECORD } from "./store.ts";
import { AgentSdkTutor, NotConnected, type TutorClient } from "./tutor.ts";

/**
 * The local server: 127.0.0.1 only. It reads content/ and writes only her record.
 *   LEARNING_STUDIO_DATA   the record folder (default ~/Library/Application Support/Learning Studio)
 *   LEARNING_STUDIO_TODAY  YYYY-MM-DD: treat that date as today, against a copy of the record,
 *                          to try a review session without waiting. Her real record is not touched.
 *   LEARNING_STUDIO_ASK    "off" to leave the Ask box unconnected
 *   LEARNING_STUDIO_BOOKS  the Books folder the Library reads (default: her Obsidian vault's Books)
 *   PORT                   default 4321
 */
const port = Number(process.env.PORT ?? 4321);
const dist = resolve(import.meta.dirname, "..", "dist");

const trying = process.env.LEARNING_STUDIO_TODAY;
let store;
if (trying) {
  if (!isDay(trying)) throw new Error(`LEARNING_STUDIO_TODAY must be a date like 2026-12-05, not ${trying}`);
  const real = process.env.LEARNING_STUDIO_DATA ?? defaultDataDir();
  const copy = join(real, "trying");
  rmSync(copy, { recursive: true, force: true });
  mkdirSync(copy, { recursive: true });
  for (const f of [RECORD, PREV]) if (existsSync(join(real, f))) copyFileSync(join(real, f), join(copy, f));
  store = openStore({ dir: copy, now: () => new Date(`${trying}T20:00:00Z`) });
  console.log(`Trying ${trying} as today, on a copy of the record in ${copy}. Your real record is not changed.`);
} else store = openStore();

// Content is read from the live folder in iCloud Drive once it exists (docs/content-folder.md), else
// from the repository, and read again when it changes. A lesson that fails the content check is not served.
// LEARNING_STUDIO_CONTENT points at another topics folder; the end-to-end tests use it for a fixture.
const where = contentDir();
const content = liveContent(where.dir);
content.get();
console.log(`Content: ${where.dir}${where.live ? " (live folder)" : ""}`);

// K5: Start runs Claude on this Mac, in this repository, unless LEARNING_STUDIO_ASK is off.
const inbox = openInbox(process.env.LEARNING_STUDIO_ASK === "off" ? {} : { runner: new AgentSdkBookRunner(resolve(import.meta.dirname, "..")) });
inbox.closeOrphans();

let tutor: TutorClient = new NotConnected();
if (process.env.LEARNING_STUDIO_ASK !== "off") {
  try {
    await import("@anthropic-ai/claude-agent-sdk");
    tutor = new AgentSdkTutor(store.read().settings.askModel ?? "claude-opus-5-5");
  } catch {
    console.log("The Ask box is not connected: the Claude Agent SDK is not installed (npm install).");
  }
}

const app = createApp({
  store,
  content: content.get,
  contentWhere: () => ({ where: where.live ? where.dir : `the repository, ${where.dir} (the live folder in iCloud Drive is not there yet)`, live: where.live, held: content.problems().length }),
  port,
  devPort: process.env.NODE_ENV === "production" ? undefined : 5173,
  tutor,
  library: () => readShelf(),
  inbox,
  ...(trying ? { trying } : {}),
});

if (existsSync(dist)) {
  app.use("/assets/*", serveStatic({ root: dist }));
  app.get("*", (c) => c.html(readFileSync(resolve(dist, "index.html"), "utf8")));
}

serve({ fetch: app.fetch, hostname: "127.0.0.1", port }, () => {
  console.log(`Learning Studio: http://127.0.0.1:${port}  (record in ${store.dir}; Ask: ${tutor.name})`);
});
