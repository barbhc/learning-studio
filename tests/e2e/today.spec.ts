import { addDays } from "../../core/dates.ts";
import { approveAll, expect, finishThroughApi, test } from "./fixtures.ts";

test("T1 T2 T7 Today lists the lesson once its sources are approved, with minutes for each item and the day", async ({ page, server }) => {
  await page.goto(server.url);
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  // T7: written but not approved, so it waits on her
  await expect(page.locator('[data-kind="waiting"]')).toContainText("Approve 8 sources");
  await expect(page.locator('[data-kind="lesson"]')).toHaveCount(0);
  await approveAll(page, server.url);
  await page.goto(server.url);
  await expect(page.locator('[data-kind="lesson"]')).toContainText("Six Proverbs");
  await expect(page.locator('[data-kind="lesson"] .mins')).toContainText("min");
  await expect(page.getByText(/^About \d+ minutes of a 30-minute day/)).toBeVisible();
});

test("T8 T9 she can type a question on Today, and see her week with no streak", async ({ page, server }) => {
  await page.goto(server.url);
  await page.getByLabel(/Type a topic or a question/).fill("How do sewers work?");
  await page.getByRole("button", { name: "Add to my list" }).click();
  await expect(page.getByText("How do sewers work?")).toBeVisible();
  await expect(page.locator(".week li")).toHaveCount(7);
  await expect(page.locator("body")).not.toContainText(/streak/i);
});

test("R3 R5 R7 R8 a review session, two days after finishing the lesson", async ({ page, server, context }) => {
  await approveAll(page, server.url);
  const finishedOn = await finishThroughApi(page, server.url);
  await server.restart({ LEARNING_STUDIO_TODAY: addDays(finishedOn, 2) });

  await page.goto(server.url);
  await expect(page.getByRole("status").first()).toContainText("as today, on a copy of your record");
  const review = page.locator('[data-kind="review"]');
  await expect(review).toContainText("10 items");
  await review.getByRole("link", { name: "Start review" }).click();

  await expect(page.getByText("Item 1 of 10")).toBeVisible();
  // answer the first card, whatever it is
  const card = page.locator("article[data-item]");
  if ((await card.getAttribute("data-item")) === "ex-saying") {
    await page.fill("#recall", "Line two answers line one.");
    await page.getByRole("button", { name: "Compare with the key points" }).click();
    await page.getByRole("button", { name: "Got it" }).click();
  } else {
    await card.locator(".options button").first().click();
  }
  // R5: verdict, the date it returns, and the reason with its sources
  await expect(card.locator(".verdict")).toContainText("It comes back on");
  await expect(card.locator(".feedback .claim .cite a").first()).toBeVisible();

  // R7: the item opens its spot in the lesson
  const [lessonTab] = await Promise.all([context.waitForEvent("page"), card.getByRole("link", { name: "Open this in the lesson" }).click()]);
  await expect(lessonTab.getByRole("heading", { name: /Read closely|Learn|Rebuild|Quiz/, level: 2 })).toBeVisible();
  await lessonTab.close();

  // R8: stop after one; the rest wait, with nothing lost
  await page.getByRole("button", { name: "Stop for today" }).click();
  await expect(page.getByRole("status").last()).toContainText("1 answered");
  await expect(page.getByRole("status").last()).toContainText("9 left for tomorrow, with nothing lost");
});

test("R6 explain-it-again: write from memory, see the key points beside her first answer, mark herself", async ({ page, server }) => {
  await approveAll(page, server.url);
  const finishedOn = await finishThroughApi(page, server.url);
  await server.restart({ LEARNING_STUDIO_TODAY: addDays(finishedOn, 2) });
  await page.goto(`${server.url}/review`);
  const card = page.locator("article[data-item]");
  // move through the session to the explain card
  for (let n = 0; n < 10 && (await card.getAttribute("data-item")) !== "ex-saying"; n++) {
    await card.locator(".options button").first().click();
    await card.getByRole("button", { name: /Next item|Finish/ }).click();
  }
  await expect(card).toHaveAttribute("data-item", "ex-saying");
  await expect(page.getByRole("button", { name: "Compare with the key points" })).toBeDisabled();
  await page.fill("#recall", "The second line answers the first.");
  await page.getByRole("button", { name: "Compare with the key points" }).click();
  await expect(page.getByText("The second line of 15:1 turns the first around.")).toBeVisible();
  await expect(page.getByText("The lesson's key points")).toBeVisible();
  await page.getByRole("button", { name: "Partly" }).click();
  await expect(card.locator(".verdict")).toContainText("Partly.");
});
