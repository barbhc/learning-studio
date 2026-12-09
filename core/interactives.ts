/**
 * The registry of one-off interactives (spec: "One-off interactives"). An interactive holds no
 * facts: it draws, and every sentence it shows arrives as a claim in the lesson. The content
 * check uses this list to make sure a lesson names a registered interactive and supplies the
 * controls and states it draws. The drawings live in app/components/interactives/.
 */
export const INTERACTIVES: Record<string, { controls: Record<string, string[]> }> = {
  // a sewer pipe on a slope: how fast the flow runs, and how deep the pipe ends up
  "slope-and-depth": { controls: { flow: ["slow", "ok", "fast"], depth: ["shallow", "mid", "deep"] } },
  // geometry: a line crossing a line, or crossing two parallels; how steeply it crosses
  "crossing-lines": { controls: { view: ["cross", "parallels"], tilt: ["shallow", "mid", "steep"] } },
  // a triangle with a parallel through its top corner
  "triangle-sum": { controls: { shape: ["acute", "right", "obtuse"] } },
  // a parallelogram cut and rearranged into a rectangle
  "parallelogram-area": { controls: { step: ["whole", "cut", "moved"] } },
  // squares on the sides of a right triangle
  "pythagoras-squares": { controls: { triangle: ["t345", "t6810", "t51213"] } },
  // a circle sliced and laid out flat
  "circle-slices": { controls: { slices: ["s8", "s16", "s32"] } },
  // a post and a tower casting shadows in the same sun
  "similar-shadows": { controls: { sun: ["low", "mid", "high"] } },
  // one dollar under simple and compound interest
  "interest-growth": { controls: { rate: ["r2", "r5", "r10"], years: ["y10", "y20", "y30"] } },
  // twenty-two multiplications by 0.9, 1 or 1.1
  "growth-decay": { controls: { factor: ["f09", "f1", "f11"] } },
  // algebra: the line y = mx + c, with its slope and intercept picked
  "line-graph": { controls: { slope: ["sm1", "s05", "s1", "s2"], intercept: ["cm2", "c0", "c2"] } },
  // algebra: a vertical line at x = 2 against three graphs
  "vertical-line-test": { controls: { shape: ["line", "parabola", "sideways"] } },
  // statistics: ten values, and the range, middle half or standard deviation shaded
  "spread-dots": { controls: { data: ["tight", "wide", "outlier"], measure: ["range", "iqr", "sd"] } },
  // statistics: thirteen hospitals' survival as bars, axis from 0% or from 95%
  "bar-axis": { controls: { axis: ["zero", "cut"], order: ["size", "ranked"] } },
  // statistics: sample means with 95% intervals for four sample sizes
  "sample-intervals": { controls: { size: ["n10", "n50", "n200", "n796"] } },
  // statistics: treated and control rows, allocated by hand or at random
  "fair-trial": { controls: { allocate: ["chosen", "random"], look: ["hidden", "shown"] } },
  // statistics: a bell curve with ±1, 2 or 3 standard deviations shaded
  "bell-curve": { controls: { band: ["sd1", "sd2", "sd3"], mark: ["none", "baby"] } },
  // statistics: a trial result as an estimate with its 95% confidence interval
  "interval-plot": { controls: { outcome: ["heart", "stroke", "death"] } },
};
