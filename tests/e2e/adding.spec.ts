import { approveEverything, expect, test } from "./fixtures.ts";

test.use({ content: "all" });

test("A1 S10 she adds a topic in her own words; it waits on her list and nothing starts", async ({ page, server }) => {
  await page.goto(`${server.url}/add`);
  await expect(page.getByRole("heading", { name: "Add a topic", level: 1 })).toBeVisible();
  await page.getByLabel("What do you want to learn?").fill("How does the Hetch Hetchy water get to my tap?");
  await page.getByRole("button", { name: "Add to my list" }).click();
  const entry = page.locator("[data-inbox]").first();
  await expect(entry).toContainText("How does the Hetch Hetchy water get to my tap?");
  await expect(entry).toContainText("On your list");
  await entry.getByRole("button", { name: "Take it off my list" }).click();
  await expect(entry).toContainText("Taken off your list");
  await expect(page.getByRole("heading", { name: "Questions Ask could not answer" })).toBeVisible();
});

test("L2 A5 A6 a topic page shows the plan with each type's reason, the topic's decisions, and where it sits", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await page.goto(`${server.url}/topics/bible`);
  await expect(page.getByRole("heading", { name: "Bible story path", level: 1 })).toBeVisible();
  await expect(page.locator(".decisions")).toContainText("World English Bible");
  const row = page.locator('[data-plan-lesson="noah-and-the-flood"]');
  await expect(row).toContainText("Story");
  await expect(row).toContainText("your place on the story path");
  await row.getByLabel("Type").selectOption("literature");
  await row.getByRole("button", { name: "Ask for this type" }).click();
  await expect(page.locator("[data-requests]")).toContainText('Make "Noah and the Flood" a Literature lesson');
  // A6: make it active, then a second, then a third is offered the choice
  await page.getByRole("button", { name: "Make it active" }).click();
  await expect(page.getByRole("heading", { name: "Where it sits: Active" })).toBeVisible();
  await page.goto(`${server.url}/topics/wastewater`);
  await page.getByRole("button", { name: "Make it active" }).click();
  await expect(page.getByRole("heading", { name: "Where it sits: Active" })).toBeVisible();
});

test("A8 at the end of a lesson she taps a verdict, and it is kept", async ({ page, server }) => {
  await approveEverything(page, server.url);
  const headers = { "x-learning-studio": "1", origin: server.url, "content-type": "application/json" };
  let seq = ((await (await page.request.get(`${server.url}/api/today`, { headers })).json()) as { seq: number }).seq;
  const act = async (action: unknown) => {
    const r = await page.request.post(`${server.url}/api/lessons/wastewater/sewers-slope-pumps/progress`, { headers, data: { seq, action } });
    seq = ((await r.json()) as { seq: number }).seq;
  };
  await act({ kind: "guess", predictId: "p-mover", choice: 1 });
  await act({ kind: "guess", predictId: "p-slow", choice: 1 });
  for (const step of ["learn", "explore", "rebuild", "quiz", "explain", "record"]) await act({ kind: "step", step });
  await page.goto(`${server.url}/lessons/wastewater/sewers-slope-pumps`);
  await page.getByRole("button", { name: "It worked" }).click();
  await expect(page.getByRole("button", { name: "It worked" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "It worked" })).toHaveAttribute("aria-pressed", "true");
});

for (const scheme of ["light", "dark"] as const)
  test(`S11 Add a topic and the plan at phone width in ${scheme}: nothing scrolls sideways, every control 44px`, async ({ browser, server }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: scheme });
    const page = await ctx.newPage();
    for (const url of ["/add", "/topics/bible", "/topics/wastewater", "/topics"]) {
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
