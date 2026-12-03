import { test as base, expect, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Each test gets its own server on its own port, with an empty record folder. Run after npm run build. */
export const test = base.extend<{ server: { url: string; dir: string; restart: () => Promise<void> } }>({
  server: async ({}, use, info) => {
    const dir = mkdtempSync(join(tmpdir(), "ls-e2e-"));
    const port = 4400 + info.workerIndex * 10 + (info.repeatEachIndex % 10) + Math.floor(Math.random() * 500);
    let proc: ChildProcess | undefined;
    const start = async () => {
      proc = spawn(process.execPath, ["--import", "tsx", "server/main.ts"], {
        env: { ...process.env, PORT: String(port), LEARNING_STUDIO_DATA: dir, LEARNING_STUDIO_MIRROR: "", NODE_ENV: "production" },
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
    await use({ url: `http://127.0.0.1:${port}`, dir, restart: async () => (await stop(), await start()) });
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
