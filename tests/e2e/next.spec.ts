import type { Page } from "@playwright/test";
import { approveEverything, expect, test } from "./fixtures.ts";

test.use({ content: "built" }); // the Bible and wastewater topics these tests were written for

/** Walk Sewers, Slope and Pumps to the end through the API. */
async function finishSewers(page: Page, url: string) {
  const headers = { "x-learning-studio": "1", origin: url, "content-type": "application/json" };
  let seq = ((await (await page.request.get(`${url}/api/today`, { headers })).json()) as { seq: number }).seq;
  const act = async (action: unknown) => {
    const r = await page.request.post(`${url}/api/lessons/wastewater/sewers-slope-pumps/progress`, { headers, data: { seq, action } });
    expect(r.status()).toBe(200);
    seq = ((await r.json()) as { seq: number }).seq;
  };
  await act({ kind: "guess", predictId: "p-mover", choice: 1 });
  await act({ kind: "guess", predictId: "p-slow", choice: 1 });
  for (const step of ["learn", "explore", "rebuild", "quiz", "explain", "record"]) await act({ kind: "step", step });
  await act({ kind: "finish" });
}

test("G1 G2 G3 G5 What next shows up to three, each with its reason, type, size and stage, and her list in full", async ({ page, server }) => {
  await page.goto(`${server.url}/`);
  await page.getByRole("link", { name: "What next" }).click();
  await expect(page.getByRole("heading", { name: "What next", level: 1 })).toBeVisible();
  const cards = page.locator("[data-suggestion]");
  await expect(cards).toHaveCount(2); // a deep dive and a source mention; nothing she asked yet
  const deep = page.locator('[data-suggestion="deep-dive"]');
  await expect(deep).toContainText("A deep dive off the Bible story path.");
  await expect(deep.locator("[data-meta]")).toHaveText("Literature lesson · about 1 lesson · Sources found");
  const mention = page.locator('[data-suggestion="source-mention"]');
  await expect(mention.locator("[data-meta]")).toHaveText("Story lesson · about 1 lesson · Idea only");
  await mention.getByRole("button", { name: "Not interested" }).click();
  await expect(mention).toContainText("You won't see this one again.");
  await deep.getByRole("button", { name: "Add to Up next" }).click();
  await expect(deep).toContainText("Added to your list");
  await expect(page.locator("[data-own]")).toContainText("Six Proverbs, Read Slowly");
  await page.reload();
  await expect(cards).toHaveCount(0);
  await expect(page.locator("[data-own] li")).toHaveCount(1);
});

test("G6 the end of a lesson offers one suggestion: the next on its path", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await finishSewers(page, server.url);
  await page.goto(`${server.url}/lessons/wastewater/sewers-slope-pumps`);
  const next = page.locator('[data-suggestion="next-on-path"]');
  await expect(next).toContainText("Next on the San Francisco wastewater path.");
  await expect(next.locator("[data-meta]")).toContainText("Idea only");
  await expect(next).toContainText("It opens here once it is written");
});

test("R9 the review calendar shows what comes back on which day", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await finishSewers(page, server.url);
  await page.goto(`${server.url}/review`);
  await page.getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Review calendar", level: 1 })).toBeVisible();
  const days = page.locator("[data-calendar] li");
  await expect(days).toHaveCount(1);
  await expect(days.first()).toContainText("Sewers, Slope and Pumps");
  await page.getByRole("button", { name: "Show all 60 days" }).click();
  await expect(days).toHaveCount(60);
});

for (const scheme of ["light", "dark"] as const)
  test(`S11 What next and the calendar at phone width in ${scheme}: nothing scrolls sideways, every control 44px`, async ({ browser, server }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await approveEverything(page, server.url);
    await finishSewers(page, server.url);
    for (const url of ["/next", "/review/calendar", "/lessons/wastewater/sewers-slope-pumps"]) {
      await page.goto(server.url + url);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(375);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll("button, .btn, select, input[type=checkbox]")]
          .map((e) => {
            const r = (e.closest("label") ?? e).getBoundingClientRect();
            return { t: (e.textContent ?? "").trim().slice(0, 30), h: r.height, w: r.width };
          })
          .filter((r) => r.h > 0 && (r.h < 44 || r.w < 44)),
      );
      expect(small, url).toEqual([]);
    }
    await ctx.close();
  });
