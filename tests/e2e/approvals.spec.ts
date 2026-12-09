import { approveEverything, expect, test } from "./fixtures.ts";

test.use({ content: "all" });

test("A10 Today counts what waits on her, and she approves plans and sources from one page", async ({ page, server }) => {
  await page.goto(`${server.url}/`);
  const banner = page.locator("[data-approvals]");
  await expect(banner).toBeVisible();
  const count = Number((await banner.textContent())!.match(/\d+/)![0]);
  expect(count).toBeGreaterThan(0);
  await expect(page.getByRole("link", { name: `Approvals (${count})` })).toBeVisible();

  await banner.getByRole("link", { name: "Review them" }).click();
  await expect(page.getByRole("heading", { name: "Approvals", level: 1 })).toBeVisible();

  // Mental math has written lessons, so it comes first, with its plan and the lessons each source opens.
  const mm = page.locator('[data-topic="mental-math"]');
  await expect(mm.locator('[data-source="benjamin-shermer"] [data-holds]')).toContainText("Adding from Left to Right");
  await mm.getByRole("button", { name: "Accept the Mental math plan" }).click();
  await expect(mm.locator("[data-plan]")).toHaveCount(0);

  const card = mm.locator('[data-source="benjamin-shermer"]');
  await card.getByRole("button", { name: /^Approve / }).click();
  await expect(card).toHaveCount(0);

  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("link", { name: `Approvals (${count - 2})` })).toBeVisible();

  // The same decisions show on the topic page.
  await page.goto(`${server.url}/topics/mental-math`);
  await expect(page.locator('[data-source="benjamin-shermer"] .status')).toContainText("Approved");
  await expect(page.getByText("You accepted this plan")).toBeVisible();
});

test("A10 once everything is decided, the page says so and Today drops its banner", async ({ page, server }) => {
  await approveEverything(page, server.url);
  // approveEverything approves sources only; plans of topics she added still wait.
  await page.goto(`${server.url}/approvals`);
  const accept = page.getByRole("button", { name: /^Accept the / });
  await expect(accept.first()).toBeVisible();
  while ((await accept.count()) > 0) {
    const n = await accept.count();
    await accept.first().click();
    await expect(accept).toHaveCount(n - 1);
  }
  await expect(page.locator("[data-empty]")).toContainText("Nothing is waiting on you");
  await page.goto(`${server.url}/`);
  await expect(page.locator("[data-approvals]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Approvals", exact: true })).toBeVisible();
});

test("A11 sources from one site are one group: one tap approves them all", async ({ page, server }) => {
  await page.goto(`${server.url}/approvals`);
  const group = page.locator('[data-source-group="Encyclopaedia Britannica"]');
  await expect(group).toBeVisible();
  await expect(group.locator(".group-titles li")).toHaveCount(13);
  await group.getByRole("button", { name: "Approve all 13" }).click();
  await expect(group).toHaveCount(0); // decided, so no longer waiting
  await page.goto(`${server.url}/topics/bible`);
  await expect(page.locator('[data-source-group="Encyclopaedia Britannica"]')).toContainText("13 approved");
});
