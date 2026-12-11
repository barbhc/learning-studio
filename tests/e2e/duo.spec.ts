import type { Page } from "@playwright/test";
import { approveEverything, expect, test } from "./fixtures.ts";

/**
 * The iPhone Duo layouts, drawn in Chromium at the Duo's sizes with its safe-area insets
 * (numbers from Barb's Duo playbook, device-facts.md). This is "simulated (browser)": the real
 * check is the app on the Duo simulator and on her phone.
 */
test.use({ content: "built" });

type Box = { x: number; y: number; w: number; h: number };
const OPEN = { w: 951, h: 669, insets: { top: 0, right: 84, bottom: 34, left: 0 } };
const CLOSED = { w: 466, h: 678, insets: { top: 0, right: 84, bottom: 34, left: 0 } };

async function duo(page: Page, s: typeof OPEN) {
  await page.setViewportSize({ width: s.w, height: s.h });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride" as never, { insets: s.insets } as never);
}

/**
 * Every visible control, anywhere on the page, that touches one of the boxes, with every page
 * scrolled to its top. Content may scroll under a camera on its way past, like any iPhone's
 * status bar, but nothing may rest there, and nothing may ever sit in the fold or the column.
 */
async function controlsHitting(page: Page, boxes: Box[]) {
  return page.evaluate((boxes) => {
    window.scrollTo(0, 0);
    for (const el of document.querySelectorAll(".duo-page")) el.scrollTop = 0;
    const hits: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("button, a[href], input, textarea, select, summary, [role=button]")) {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height || getComputedStyle(el).visibility === "hidden") continue;
      // A row that scrolls sideways (the path, a story's beats) hides what is past its ends.
      const r = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      for (let p = el.parentElement; p; p = p.parentElement)
        if (getComputedStyle(p).overflowX !== "visible") {
          const pr = p.getBoundingClientRect();
          r.left = Math.max(r.left, pr.left);
          r.right = Math.min(r.right, pr.right);
        }
      if (r.right <= r.left) continue;
      for (const b of boxes)
        if (r.left < b.x + b.w && r.right > b.x && r.top < b.y + b.h && r.bottom > b.y) hits.push(`${el.tagName} "${(el.textContent ?? "").trim().slice(0, 40)}" at ${Math.round(r.left)},${Math.round(r.top)}`);
    }
    return hits;
  }, boxes);
}

const TALL = 100_000; // the whole page, not only what is on screen
const FOLD: Box = { x: 475.5 - 16, y: 0, w: 32, h: TALL }; // the middle of the open phone, 16 each side
const CAMERA_COLUMN_OPEN: Box = { x: 867, y: 0, w: 84, h: TALL };
const INNER_CAMERA: Box = { x: 677.3, y: 21, w: 58, h: 37 };

test("P5 the open Duo shows a lesson as two pages: the picture on the left, the step and its questions on the right", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await duo(page, OPEN);
  await page.goto(`${server.url}/lessons/wastewater/sewers-slope-pumps?duo=open`);
  await expect(page.locator("html")).toHaveAttribute("data-duo", "open");

  await page.getByRole("button", { name: "Gravity: the pipes are laid on a downhill slope" }).click();
  await page.getByRole("button", { name: "Solids settle on the bottom, build up and can block it" }).click();
  expect(await controlsHitting(page, [FOLD, CAMERA_COLUMN_OPEN, INNER_CAMERA])).toEqual([]);
  await page.getByRole("button", { name: "Next: Learn" }).click();

  const left = page.locator(".duo-left");
  const right = page.locator(".duo-right");
  const system = page.locator('[data-anchor="system"]');
  await expect(left.locator('[data-anchor="system"]')).toBeInViewport(); // the left page brings it into view
  await expect(right.locator("#h-step")).toHaveText("Learn");
  const sb = (await system.boundingBox())!;
  expect(sb.x + sb.width).toBeLessThanOrEqual(475.5 - 16);
  const hb = (await right.locator("#h-step").boundingBox())!;
  expect(hb.x).toBeGreaterThanOrEqual(475.5 + 16);
  expect(hb.y).toBeGreaterThanOrEqual(58 + 12); // below the inner camera

  // Each page scrolls by itself: scrolling the right page leaves the picture where it was.
  await right.hover();
  await page.mouse.wheel(0, 1500);
  await expect.poll(() => right.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await system.boundingBox())!.y).toBe(sb.y);

  await page.getByRole("button", { name: "Next: Read closely" }).click();
  await expect(left.locator('[data-anchor="system"]')).toBeVisible();
  await page.getByRole("button", { name: "Too slow" }).click();
  await expect(right.locator(".feedback.tone-warn").first()).toContainText("solids settle");
  expect(await controlsHitting(page, [FOLD, CAMERA_COLUMN_OPEN, INNER_CAMERA])).toEqual([]);

  // Rebuilding from memory: the picture is not on show.
  await page.getByRole("button", { name: "Next: Rebuild" }).click();
  await expect(system).toHaveCount(0);
});

test("P4 P5 on the open Duo every screen is two pages, clear of the fold and the cameras", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await duo(page, OPEN);
  for (const path of ["/", "/topics", "/topics/wastewater", "/review", "/review/calendar", "/approvals", "/next", "/add", "/settings"]) {
    await page.goto(`${server.url}${path}?duo=open`);
    const left = page.locator(".duo-left");
    const right = page.locator(".duo-right");
    await expect(left.locator("h1"), path).toBeVisible();
    const lb = (await left.boundingBox())!;
    const rb = (await right.boundingBox())!;
    expect(lb.x + lb.width, path).toBeLessThanOrEqual(476);
    expect(rb.x, path).toBeGreaterThanOrEqual(475);
    expect(await right.evaluate((e) => e.children.length), path).toBeGreaterThan(0);
    expect(await controlsHitting(page, [FOLD, CAMERA_COLUMN_OPEN, INNER_CAMERA]), path).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(951);
  }
  // A list on the left brings its part of the right page into view.
  await page.goto(`${server.url}/topics?duo=open`);
  await page.locator(".duo-index").getByRole("button", { name: /San Francisco wastewater/ }).click();
  await expect(page.locator("#h-wastewater")).toBeInViewport();
});

test("P4 on the closed Duo nothing sits under the camera column", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await duo(page, CLOSED);
  const column: Box = { x: 466 - 84, y: 0, w: 84, h: TALL };
  for (const path of ["/", "/topics/wastewater", "/lessons/wastewater/sewers-slope-pumps", "/review", "/settings"]) {
    await page.goto(`${server.url}${path}?duo=closed`);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await controlsHitting(page, [column]), path).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(466);
  }
});

test("S3 P4 P5 a story's beats stay pinned while she reads, on the closed and the open Duo, with nothing showing above them", async ({ page, server }) => {
  await approveEverything(page, server.url);
  // The closed Duo with the status bar's inset the real phone reports (Barb's screenshot, 9 December).
  for (const [s, pose] of [[{ ...CLOSED, insets: { ...CLOSED.insets, top: 59 } }, "closed"], [OPEN, "open"]] as const) {
    await duo(page, s);
    await page.goto(`${server.url}/lessons/bible/creation-eden?duo=${pose}`);
    if (pose === "closed") {
      await page.getByRole("button", { name: "It doesn't say" }).click();
      await page.getByRole("button", { name: "The man", exact: true }).click();
      await page.getByRole("button", { name: "Next: Learn" }).click();
    } else await page.locator(".step-btn", { hasText: "Learn" }).click(); // her guesses are saved
    await page.locator(".verses p").nth(12).scrollIntoViewIfNeeded();
    const beats = page.getByRole("group", { name: /beats$/ });
    await expect(beats, pose).toBeInViewport();
    const top = (await beats.boundingBox())!;
    if (pose === "closed") {
      const strip = (await page.locator('[data-anchor="path"]').boundingBox())!;
      expect(strip.y, pose).toBe(0); // the strip reaches up under the status bar
      expect(Math.round(top.y), pose).toBe(Math.round(strip.y + strip.height));
    } else expect(top.y, pose).toBe(0); // the top of the right page
    // Switching beats brings the new beat's first verse up under the bar.
    await beats.getByRole("button", { name: /The woman/ }).click();
    const first = async () => (await page.locator(".verses p").first().boundingBox())!.y;
    await expect.poll(first, pose).toBeGreaterThanOrEqual(top.y + top.height);
    expect(await first(), pose).toBeLessThan(top.y + top.height + 120);
    if (pose === "open") expect(await controlsHitting(page, [INNER_CAMERA, CAMERA_COLUMN_OPEN, FOLD]), pose).toEqual([]);
  }
});

test("P3 a laptop browser gets no Duo layout: the lesson is laid out as before", async ({ page, server }) => {
  await approveEverything(page, server.url);
  await page.goto(`${server.url}/lessons/wastewater/sewers-slope-pumps`);
  await expect(page.locator("h1")).toBeVisible();
  expect(await page.locator("html").getAttribute("data-duo")).toBeNull();
  for (const el of await page.locator(".duo-page").all()) expect(await el.evaluate((e) => getComputedStyle(e).display)).toBe("contents");
});
