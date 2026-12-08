/**
 * Which way Barb's iPhone Duo is being held, put on <html> as data-duo so the Duo-only
 * stylesheet (app/duo/duo.css) can lay the page out for it. Every other device gets no
 * data-duo at all, so no Duo rule can reach a Mac, an ordinary iPhone or an iPad.
 *
 * The sizes come from Barb's Duo playbook (~/Projects/Skills, device-facts.md), measured on the
 * Xcode 27.2 Duo simulator. A web page cannot see the fold itself, so the pose is read from the
 * window's size and the camera inset on the right.
 *
 *   closed      the outer screen (466 x 678), or the right app in Split View (469 x 669). Camera column on the right.
 *   split-left  the left app in Split View (469 x 669): same size, no camera inset.
 *   open        the open phone held sideways like a book (951 x 669). Two pages.
 *   upright     the open phone turned, held like a laptop (669 x 951). One page.
 */
export type Pose = "closed" | "split-left" | "open" | "upright";
export const POSES: readonly Pose[] = ["closed", "split-left", "open", "upright"];

export type Measure = { native: boolean; ua: string; w: number; h: number; insetRight: number };

/** The pose for one measurement, or null for anything that is not a Duo in the installed app. */
export function poseOf(m: Measure): Pose | null {
  // Only the installed app: a Pro Max held sideways in Safari is 932 to 956 wide and also says "iPhone".
  if (!m.native || !/iPhone/.test(m.ua)) return null;
  const { w, h } = m;
  if (w >= 441 && w <= 520 && h <= 700) return m.insetRight > 0 ? "closed" : "split-left";
  if (w >= 900 && w <= 1000 && h >= 600 && h <= 700) return "open";
  if (w >= 600 && w <= 700 && h >= 900) return "upright";
  return null;
}

/** Split View left looks exactly like the first moments of opening the phone, so it must hold this long first. */
export const SPLIT_LEFT_SETTLE_MS = 1000;

type Env = { native: boolean; search: string };

/**
 * Watch the window and keep html[data-duo] up to date. In a plain browser (not the installed app)
 * a test or a lab page may force a pose with ?duo=open; the installed app never reads that.
 */
export function watchPose(env: Env): () => void {
  const html = document.documentElement;
  const set = (p: Pose | null) => {
    if (p) html.dataset.duo = p;
    else delete html.dataset.duo;
    window.dispatchEvent(new CustomEvent("duo-pose"));
  };

  if (!env.native) {
    const forced = new URLSearchParams(env.search).get("duo");
    set(forced && (POSES as readonly string[]).includes(forced) ? (forced as Pose) : null);
    return () => {};
  }

  // The camera inset can arrive late, with no resize event, so a probe whose WIDTH is the inset is watched.
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:fixed;top:0;left:0;height:1px;visibility:hidden;pointer-events:none;width:env(safe-area-inset-right,0px)";
  document.body.append(probe);

  let settle: number | undefined;
  const measure = () => {
    // Keep the last pose while typing: the keyboard shrinks the window to about 350 tall.
    const a = document.activeElement;
    if (a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && (a as HTMLInputElement).type !== "checkbox"))) return;
    const p = poseOf({
      native: true,
      ua: navigator.userAgent,
      w: Math.max(window.innerWidth, html.clientWidth),
      h: Math.max(window.innerHeight, html.clientHeight),
      insetRight: probe.getBoundingClientRect().width,
    });
    window.clearTimeout(settle);
    if (p === "split-left") settle = window.setTimeout(() => set("split-left"), SPLIT_LEFT_SETTLE_MS);
    else if (p !== (html.dataset.duo ?? null)) set(p);
  };
  // innerWidth and clientWidth disagree for one event as the phone opens: measure again next frame and at 250 ms.
  const onChange = () => {
    measure();
    requestAnimationFrame(measure);
    window.setTimeout(measure, 250);
  };
  const ro = new ResizeObserver(onChange);
  ro.observe(probe);
  window.addEventListener("resize", onChange);
  window.addEventListener("orientationchange", onChange);
  onChange();
  return () => {
    ro.disconnect();
    window.removeEventListener("resize", onChange);
    window.removeEventListener("orientationchange", onChange);
    window.clearTimeout(settle);
    probe.remove();
  };
}

/** The pose now, for components that lay out differently on the open phone. */
export function currentPose(): Pose | null {
  return (document.documentElement.dataset.duo as Pose | undefined) ?? null;
}
