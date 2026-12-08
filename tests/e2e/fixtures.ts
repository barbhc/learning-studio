import { test as base, expect, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * The phase 1 and 2 tests run against the Proverbs lesson alone, so lessons added later do not
 * move what they count. Tests that set `content: "all"` see every topic.
 */
let proverbsDir: string | undefined;
function proverbsOnly(): string {
  if (proverbsDir) return proverbsDir;
  const dir = mkdtempSync(join(tmpdir(), "ls-content-"));
  cpSync("content/topics/bible", join(dir, "bible"), { recursive: true });
  const topicFile = join(dir, "bible", "topic.json");
  const topic = JSON.parse(readFileSync(topicFile, "utf8"));
  const lesson = JSON.parse(readFileSync(join(dir, "bible", "lessons", "six-proverbs.json"), "utf8"));
  topic.sources = topic.sources.filter((s: { id: string }) => lesson.sources.includes(s.id));
  topic.path = topic.path.filter((p: { lessonId: string }) => p.lessonId === "six-proverbs");
  writeFileSync(topicFile, JSON.stringify(topic, null, 2));
  for (const f of ["creation-eden.json"]) rmSync(join(dir, "bible", "lessons", f), { force: true });
  rmSync(join(dir, "bible", "ideas.json"), { force: true });
  return (proverbsDir = dir);
}

/**
 * The phase 3 to 5 tests were written against the Bible and wastewater topics alone. Topics added
 * since (mental math, geometry, Jesus in history) have their own tests, so they do not move these.
 */
let builtDir: string | undefined;
function builtOnly(): string {
  if (builtDir) return builtDir;
  const dir = mkdtempSync(join(tmpdir(), "ls-content-"));
  for (const t of ["bible", "wastewater"]) cpSync(join("content/topics", t), join(dir, t), { recursive: true });
  return (builtDir = dir);
}

/** Each test gets its own server on its own port, with an empty record folder. Run after npm run build. */
export const test = base.extend<{ content: "proverbs" | "built" | "all"; server: { url: string; dir: string; restart: (env?: Record<string, string>) => Promise<void> } }>({
  content: ["proverbs", { option: true }],
  server: async ({ content }, use, info) => {
    const dir = mkdtempSync(join(tmpdir(), "ls-e2e-"));
    const port = 4400 + info.workerIndex * 10 + (info.repeatEachIndex % 10) + Math.floor(Math.random() * 500);
    let proc: ChildProcess | undefined;
    const start = async (extra: Record<string, string> = {}) => {
      proc = spawn(process.execPath, ["--import", "tsx", "server/main.ts"], {
        env: {
          ...process.env,
          PORT: String(port),
          LEARNING_STUDIO_DATA: dir,
          LEARNING_STUDIO_MIRROR: "",
          LEARNING_STUDIO_ASK: "off",
          NODE_ENV: "production",
          ...(content === "proverbs" ? { LEARNING_STUDIO_CONTENT: proverbsOnly() } : {}),
          ...(content === "built" ? { LEARNING_STUDIO_CONTENT: builtOnly() } : {}),
          ...extra,
        },
        stdio: ["ignore", "pipe", "inherit"],
      });
      await new Promise<void>((ok, fail) => {
        const t = setTimeout(() => fail(new Error("server did not start")), 20_000);
        proc!.stdout!.on("data", (d: Buffer) => {
          if (d.toString().includes("Learning Studio:")) {
            clearTimeout(t);
            ok();
          }
        });
      });
    };
    const stop = async () => {
      if (!proc) return;
      const p = proc;
      await new Promise((r) => {
        p.once("exit", r);
        p.kill();
      });
    };
    await start();
    await use({ url: `http://127.0.0.1:${port}`, dir, restart: async (env) => (await stop(), await start(env)) });
    await stop();
  },
});
export { expect };

export async function approveAll(page: Page, url: string) {
  await page.goto(`${url}/topics/bible`);
  // A11: sources from one site come as a group with "Approve all N"; the rest one by one.
  await expect(page.locator("[data-source], [data-source-group]").first()).toBeVisible();
  const approve = page.getByRole("button", { name: /^Approve / });
  while ((await approve.count()) > 0) {
    const n = await approve.count();
    await approve.first().click();
    await expect(approve).toHaveCount(n - 1);
  }
  const headers = { "x-learning-studio": "1" };
  const statuses = async () => ((await (await page.request.get(`${url}/api/topics/bible`, { headers })).json()) as { sources: { status: string }[] }).sources.map((s) => s.status);
  await expect.poll(statuses).toEqual(Array(8).fill("approved"));
}

/** Walk the lesson to the end through the API, so a test can start from a finished lesson. */
export async function finishThroughApi(page: Page, url: string): Promise<string> {
  const headers = { "x-learning-studio": "1", origin: url, "content-type": "application/json" };
  const home = (await (await page.request.get(`${url}/api/today`, { headers })).json()) as { seq: number; plan: { date: string } };
  let seq = home.seq;
  const act = async (action: unknown) => {
    const r = await page.request.post(`${url}/api/lessons/bible/six-proverbs/progress`, { headers, data: { seq, action } });
    expect(r.status()).toBe(200);
    seq = ((await r.json()) as { seq: number }).seq;
  };
  await act({ kind: "guess", predictId: "pr-16-18", choice: 0 });
  await act({ kind: "guess", predictId: "pr-26-4", choice: 0 });
  for (const step of ["learn", "explore", "rebuild", "quiz", "explain", "record"]) await act({ kind: "step", step });
  await act({ kind: "explain", text: "The second line of 15:1 turns the first around.", checklist: [0] });
  await act({ kind: "finish" });
  return home.plan.date;
}

/** Approve every source of every topic through the API, as her taps on the topic pages would. */
export async function approveEverything(page: Page, url: string) {
  const headers = { "x-learning-studio": "1", origin: url, "content-type": "application/json" };
  const home = (await (await page.request.get(`${url}/api/home`, { headers })).json()) as { seq: number; topics: { id: string }[] };
  let seq = home.seq;
  for (const t of home.topics) {
    const detail = (await (await page.request.get(`${url}/api/topics/${t.id}`, { headers })).json()) as { sources: { id: string }[] };
    for (const s of detail.sources) {
      const r = await page.request.post(`${url}/api/topics/${t.id}/sources/${s.id}`, { headers, data: { seq, status: "approved" } });
      expect(r.status()).toBe(200);
      seq = ((await r.json()) as { seq: number }).seq;
    }
  }
}
