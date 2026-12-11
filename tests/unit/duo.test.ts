import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { poseOf, type Measure } from "../../app/duo/pose.ts";

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const m = (w: number, h: number, insetRight: number, extra: Partial<Measure> = {}): Measure => ({ native: true, ua: UA, w, h, insetRight, ...extra });

describe("iPhone Duo pose", () => {
  it("P3 reads each Duo setup from the window and the camera inset (sizes from the Duo playbook)", () => {
    expect(poseOf(m(466, 678, 84))).toBe("closed");
    expect(poseOf(m(469, 669, 84))).toBe("closed"); // Split View, right app: camera column on its right
    expect(poseOf(m(469, 669, 0))).toBe("split-left");
    expect(poseOf(m(951, 669, 84))).toBe("open");
    expect(poseOf(m(669, 951, 0))).toBe("upright");
  });

  it("P3 gives no pose to any other device, so no Duo rule can reach it", () => {
    // Ordinary iPhones and iPads, upright and sideways, in the installed app.
    for (const [w, h] of [[375, 667], [393, 852], [440, 956], [956, 440], [932, 430], [820, 1180], [1180, 820], [507, 1366], [1280, 650]] as const)
      expect(poseOf(m(w, h, 0)), `${w} x ${h}`).toBeNull();
    // A Duo-sized window in Safari, or on a Mac, is not the installed app.
    expect(poseOf(m(951, 669, 84, { native: false }))).toBeNull();
    expect(poseOf(m(951, 669, 84, { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" }))).toBeNull();
  });

  it("P3 every Duo rule is fenced behind html[data-duo", () => {
    const css = readFileSync("app/duo/duo.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((x) => x[1]!.split(",").map((s) => s.trim())).filter(Boolean);
    expect(selectors.length).toBeGreaterThan(5);
    // Commas inside :is(...) split a selector into pieces; only whole selectors start a rule.
    const whole = [...css.matchAll(/([^{}]+)\{/g)].map((x) => x[1]!.trim());
    for (const s of whole) for (const part of s.split(/,(?![^(]*\))/)) expect(part.trim(), s).toMatch(/^html\[data-duo/);
  });

  it("P4 fixed and sticky parts of the page keep clear of the camera column and the status bar", () => {
    const css = readFileSync("app/styles/app.css", "utf8");
    const rule = (sel: string) => new RegExp(`(^|\\n|\\s)${sel.replace(/[.]/g, "\\.")} \\{([^}]*)\\}`).exec(css)?.[2] ?? "";
    expect(rule(".ask")).toMatch(/padding-right: max\(16px, env\(safe-area-inset-right/);
    expect(rule(".ask-open")).not.toMatch(/position: fixed/); // Ask sits with the steps, never over the text
    // Pinned bars rest at the very top and pad themselves below the status bar, so nothing scrolls by above them.
    for (const s of [".path-strip", ".system", ".beat-stops"]) expect(rule(s), s).toMatch(/padding: calc\(env\(safe-area-inset-top, 0px\) \+ 8px\)/);
    for (const s of [".path-strip", ".system"]) expect(rule(s), s).toMatch(/top: 0;/);
    expect(rule(".wrap")).toMatch(/padding-block: max\(24px, env\(safe-area-inset-top/);
    expect(rule(".wrap")).toMatch(/env\(safe-area-inset-right/);
  });
});
