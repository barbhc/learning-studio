import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkContent } from "../core/check.ts";
import { createApp } from "./app.ts";
import { loadContent } from "./content.ts";
import { openStore } from "./store.ts";

/**
 * The local server: 127.0.0.1 only. It reads content/ and writes only her record.
 *   LEARNING_STUDIO_DATA  the record folder (default ~/Library/Application Support/Learning Studio)
 *   PORT                  default 4321
 */
const port = Number(process.env.PORT ?? 4321);
const dist = resolve(import.meta.dirname, "..", "dist");
const store = openStore();

// Content is read once at start. A lesson that fails the content check is not served.
const loaded = loadContent();
const problems = [...loaded.errors, ...checkContent(loaded.set)];
if (problems.length) {
  console.error(`The content check found ${problems.length} problem(s); the lessons involved are held back:`);
  for (const p of problems) console.error(`  ${p}`);
}
const bad = new Set(problems.map((p) => /^lesson ([a-z0-9-]+):/.exec(p)?.[1]).filter(Boolean));
const content = loaded.set.map((t) => ({ ...t, lessons: t.lessons.filter((l) => !bad.has(l.id)) }));

const app = createApp({ store, content: () => content, port, devPort: process.env.NODE_ENV === "production" ? undefined : 5173 });

if (existsSync(dist)) {
  app.use("/assets/*", serveStatic({ root: dist }));
  app.get("*", (c) => c.html(readFileSync(resolve(dist, "index.html"), "utf8")));
}

serve({ fetch: app.fetch, hostname: "127.0.0.1", port }, () => {
  console.log(`Learning Studio: http://127.0.0.1:${port}  (record in ${store.dir})`);
});
