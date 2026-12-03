/**
 * The registry of one-off interactives (spec: "One-off interactives"). An interactive holds no
 * facts: it draws, and every sentence it shows arrives as a claim in the lesson. The content
 * check uses this list to make sure a lesson names a registered interactive and supplies the
 * controls and states it draws. The drawings live in app/components/interactives/.
 */
export const INTERACTIVES: Record<string, { controls: Record<string, string[]> }> = {
  // a sewer pipe on a slope: how fast the flow runs, and how deep the pipe ends up
  "slope-and-depth": { controls: { flow: ["slow", "ok", "fast"], depth: ["shallow", "mid", "deep"] } },
};
