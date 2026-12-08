import { approveAll, expect, test } from "./fixtures.ts";

test("A1 the lesson opens only after every source is approved", async ({ page, server }) => {
  await page.goto(`${server.url}/topics`);
  await expect(page.getByRole("link", { name: "Approve 8 sources to open" })).toBeVisible();
  await page.goto(`${server.url}/lessons/bible/six-proverbs`);
  await expect(page.getByRole("alert")).toContainText("not open yet");
  await approveAll(page, server.url);
  await page.goto(`${server.url}/topics`);
  await expect(page.getByRole("link", { name: "Start" })).toBeVisible();
});

test("S1 S2 S4 S8 she can work through the whole lesson and finish it", async ({ page, server }) => {
  await approveAll(page, server.url);
  await page.goto(`${server.url}/lessons/bible/six-proverbs`);
  // S1: guesses before teaching, and Next waits for them
  await expect(page.getByRole("heading", { name: "Guess", level: 2 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next: Learn" })).toBeDisabled();
  await page.getByRole("button", { name: "a fall" }).click();
  await page.getByRole("button", { name: "The opposite: answer a fool according to his folly" }).click();
  await expect(page.getByText("The first line ends with")).toBeVisible();
  // S2: the explanation comes next
  await page.getByRole("button", { name: "Next: Learn" }).click();
  await expect(page.getByRole("heading", { name: "How a proverb is built" })).toBeVisible();
  await page.getByRole("button", { name: "Next: Read closely" }).click();
  await page.getByRole("button", { name: "Look closely" }).click();
  await page.getByRole("button", { name: "It says the opposite" }).click();
  await expect(page.getByText("Yes.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next: Rebuild" }).click();
  await page.getByRole("button", { name: "but a harsh word stirs up anger." }).first().click();
  await page.getByRole("button", { name: "Next: Quiz" }).click();
  await page.getByRole("button", { name: '"haughty spirit" and "a fall"' }).click();
  await expect(page.getByText("Line two swaps in")).toBeVisible();
  await page.getByRole("button", { name: "Next: Explain" }).click();
  await page.fill("#explain-box", "In 15:1 the second line says the opposite of the first, and I read it as a description of how things usually go, not a promise.");
  await page.getByRole("button", { name: "Compare with the key ideas" }).click();
  await page.getByLabel("I quoted or closely paraphrased both lines").check();
  await page.getByRole("button", { name: "Next: Save" }).click();
  // S1: her guesses are shown again at the end
  await expect(page.getByText("You guessed a fall.")).toBeVisible();
  await page.getByRole("button", { name: "Finish and save" }).click();
  await expect(page.getByRole("status")).toContainText("10 items come back on");
  await page.goto(`${server.url}/topics`);
  await expect(page.getByText(/^Finished/)).toBeVisible();
});

test("T10 a lesson resumes at the step she left, after the app restarts", async ({ page, server }) => {
  await approveAll(page, server.url);
  await page.goto(`${server.url}/lessons/bible/six-proverbs`);
  await page.getByRole("button", { name: "a fall" }).click();
  await page.getByRole("button", { name: "A prayer" }).click();
  await page.getByRole("button", { name: "Next: Learn" }).click();
  await page.getByRole("button", { name: "Next: Read closely" }).click();
  await page.getByLabel("Your own words for Proverbs 15:1").fill("Soft words calm people down");
  await page.getByRole("button", { name: "Look closely" }).click();
  await expect(page.getByText("2. Look closely")).toBeVisible();
  await server.restart();
  await page.goto(`${server.url}/topics`);
  await page.getByRole("link", { name: "Continue at Read closely" }).click();
  await expect(page.getByRole("heading", { name: "Read closely", level: 2 })).toBeVisible();
  await expect(page.getByLabel("Your own words for Proverbs 15:1")).toHaveValue("Soft words calm people down");
  await expect(page.getByText("2. Look closely")).toBeVisible();
});

test("S3 the passage stays in view while she works beside it", async ({ page, server }) => {
  await approveAll(page, server.url);
  await page.goto(`${server.url}/lessons/bible/six-proverbs`);
  await page.getByRole("button", { name: "a fall" }).click();
  await page.getByRole("button", { name: "A prayer" }).click();
  await page.getByRole("button", { name: "Next: Learn" }).click();
  await page.getByRole("button", { name: "Next: Read closely" }).click();
  await page.getByRole("button", { name: "Look closely" }).click();
  await page.getByRole("button", { name: "It says the opposite" }).click();
  await page.getByRole("button", { name: "My own anger" }).click();
  await page.getByText("Next passage").scrollIntoViewIfNeeded();
  const box = await page.locator("[data-anchor=desk]").boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeLessThan(900);
});

test("S6 where sources disagree, both are named and neither is marked right", async ({ page, server }) => {
  await approveAll(page, server.url);
  await page.goto(`${server.url}/lessons/bible/six-proverbs`);
  await page.getByRole("button", { name: "a fall" }).click();
  await page.getByRole("button", { name: "A prayer" }).click();
  await page.getByRole("button", { name: "Next: Learn" }).click();
  await page.getByRole("button", { name: "Next: Read closely" }).click();
  await page.getByRole("button", { name: /Train up a child/ }).click();
  await page.getByRole("button", { name: "Look closely" }).click();
  await page.getByRole("button", { name: "It gives the result" }).click();
  await page.getByRole("button", { name: "Not sure yet" }).click();
  const debated = page.locator(".claim", { has: page.locator(".tag.debated") });
  await expect(debated).toHaveCount(2);
  await expect(debated.nth(0)).toContainText("Wilkin");
  await expect(debated.nth(1)).toContainText("Krol");
  await expect(page.getByRole("group", { name: "Your reading" }).locator(".right, .wrong")).toHaveCount(0);
});

for (const scheme of ["light", "dark"] as const)
  test(`S11 at phone width in ${scheme}, nothing scrolls sideways and every control is at least 44px`, async ({ browser, server }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await approveAll(page, server.url);
    await page.goto(`${server.url}/lessons/bible/six-proverbs`);
    await page.getByRole("button", { name: "a fall" }).click();
    for (const path of ["", "/topics", "/topics/bible", "/lessons/bible/six-proverbs", "/review", "/settings"]) {
      await page.goto(server.url + path);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll("button, .btn, input[type=checkbox]")]
          .map((e) => {
            const target = e.closest("label") ?? e;
            const r = target.getBoundingClientRect();
            return { t: (e.textContent ?? "").trim().slice(0, 30), h: r.height, w: r.width };
          })
          .filter((r) => r.h > 0 && (r.h < 44 || r.w < 44)),
      );
      expect(small, path).toEqual([]);
      const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
      expect(body).toContain("-apple-system"); // the system sans (Barb, 7 Dec 2026)
    }
    await ctx.close();
  });
