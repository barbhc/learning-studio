import { test as base, expect, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Each test gets its own server on its own port, with an empty record folder. Run after npm run build. */
export const test = base.extend<{ server: { url: string; dir: string; restart: (env?: Record<string, string>) => Promise<void> } }>({
  server: async ({}, use, info) => {
    const dir = mkdtempSync(join(tmpdir(), "ls-e2e-"));
    const port = 4400 + info.workerIndex * 10 + (info.repeatEachIndex % 10) + Math.floor(Math.random() * 500);
    let proc: ChildProcess | undefined;
    const start = async (extra: Record<string, string> = {}) => {
      proc = spawn(process.execPath, ["--import", "tsx", "server/main.ts"], {
        env: { ...process.env, PORT: String(port), LEARNING_STUDIO_DATA: dir, LEARNING_STUDIO_MIRROR: "", LEARNING_STUDIO_ASK: "off", NODE_ENV: "production", ...extra },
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
  await expect(page.locator("[data-source]")).toHaveCount(8);
  const approve = page.getByRole("button", { name: /^Approve / });
  while ((await approve.count()) > 0) {
    const n = await approve.count();
    await approve.first().click();
    await expect(approve).toHaveCount(n - 1);
  }
  await expect(page.locator(".status.approved")).toHaveCount(8);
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
