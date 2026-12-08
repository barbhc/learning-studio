import { approveEverything, expect, test } from "./fixtures.ts";

test.use({ content: "built" }); // the Bible and wastewater topics these tests were written for

test("L3 S3 L5 a Mechanism lesson: the system stays pinned, the model answers, a borrowed block waits folded at the end", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await page.goto(`${server.url}/lessons/wastewater/sewers-slope-pumps`);
  await page.getByRole("button", { name: "Gravity: the pipes are laid on a downhill slope" }).click();
  await page.getByRole("button", { name: "Solids settle on the bottom, build up and can block it" }).click();
  await page.getByRole("button", { name: "Next: Learn" }).click();

  // S3: the chain of parts, pinned, and picking a part says what it does
  const system = page.locator('[data-anchor="system"]');
  await expect(system).toBeVisible();
  await system.getByRole("button", { name: /Force main/ }).click();
  await expect(system).toContainText("under pressure");
  await page.mouse.wheel(0, 2000);
  await expect(system).toBeInViewport();

  await page.getByRole("button", { name: "Next: Read closely" }).click();
  await expect(system).toBeVisible(); // still pinned above the work
  // the working model: each state carries its sourced claims
  await page.getByRole("button", { name: "Too slow" }).click();
  await expect(page.locator(".feedback.tone-warn").first()).toContainText("solids settle");
  // a What if: picked, then answered with its reason
  const wi = page.locator("#wi-slope");
  await wi.getByRole("button", { name: /speeds up/ }).click();
  await expect(wi).toContainText("Yes.");
  await expect(wi.locator(".claim .cite a").first()).toBeVisible();

  // L5: the borrowed Story block comes last, folded shut
  const fold = page.locator("details.fold").last();
  await expect(fold).toContainText("A Seacliff pump station over time");
  await expect(fold).not.toHaveAttribute("open");
  await fold.locator("summary").click();
  await expect(fold).toContainText("1930");

  // an order question: build the order, then check it
  await page.getByRole("button", { name: "Next: Rebuild" }).click();
  const card = page.locator('[data-item="rb-lift"]');
  for (const step of [
    "Sewage flows into the wet well by gravity",
    "The level reaches a set depth",
    "A pump turns on",
    "The force main carries it uphill under pressure",
    "At the uphill manhole, gravity takes over",
  ])
    await card.getByRole("button", { name: step }).click();
  await card.getByRole("button", { name: "Check order" }).click();
  await expect(card).toContainText("Yes.");
});

test("L3 S3 S6 a Story lesson: the path stays pinned, the beats read in order, and a Debate marks no reading right", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await page.goto(`${server.url}/lessons/bible/creation-eden`);
  const path = page.locator('[data-anchor="path"]');
  await expect(path).toContainText("Creation and Eden");
  await expect(path).toContainText("Noah and the Flood");
  await page.getByRole("button", { name: "It doesn't say" }).click();
  await page.getByRole("button", { name: "The man", exact: true }).click();
  await page.getByRole("button", { name: "Next: Learn" }).click();

  // the beat reader shows each beat's verses, quoted from the notes
  await page.getByRole("button", { name: /The serpent and the fruit/ }).click();
  await expect(page.locator(".verses")).toContainText("more subtle than any animal of the field");
  await page.mouse.wheel(0, 3000);
  await expect(path).toBeInViewport();

  await page.getByRole("button", { name: "Next: Read closely" }).click();
  const debate = page.locator("#accounts");
  await expect(debate.locator(".tag.debated")).toHaveCount(0); // views come after her pick
  await debate.getByRole("button", { name: /^Two accounts/ }).click();
  await expect(debate.locator(".tag.debated")).toHaveCount(2);
  await expect(debate).toContainText("Shaw");
  await expect(debate).toContainText("Mastnjak");
  await expect(debate.locator(".right, .wrong")).toHaveCount(0);

  // the Sorter: each answer comes with its sources, and the note once all are sorted
  const echo = page.locator("#echo");
  for (const id of ["waters", "split", "battle", "humans"]) await page.locator(`#echo-${id}`).getByRole("button", { name: "Both" }).click();
  await expect(echo).toContainText("Not quite: Enuma elish.");
  await expect(echo).toContainText("many similarities");
});

test("T4 T5 Today offers one lesson, with a swap to the other topic, a skip, and an undo", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await page.goto(server.url);
  const lesson = page.locator('[data-kind="lesson"] h3').first();
  const swap = page.getByRole("button", { name: /^Swap for / });
  await expect(swap).toBeVisible();
  const before = await lesson.textContent();
  await swap.click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(page.locator('[data-kind="lesson"] h3').first()).not.toHaveText(before!);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator('[data-kind="lesson"] h3').first()).toHaveText(before!);
  await page.getByRole("button", { name: "Skip for today" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
});

for (const scheme of ["light", "dark"] as const)
  test(`S11 the new lessons at phone width in ${scheme}: nothing scrolls sideways and every control is at least 44px`, async ({ browser, server }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await approveEverything(page, server.url);
    for (const url of ["/lessons/bible/creation-eden", "/lessons/wastewater/sewers-slope-pumps", "/topics/wastewater", "/"]) {
      await page.goto(server.url + url);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(375);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll("button, .btn, input[type=checkbox]")]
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
