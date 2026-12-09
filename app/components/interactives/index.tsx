import type { ComponentType } from "react";
import { GrowthDecay, InterestGrowth } from "./growth.tsx";
import { LineGraph, VerticalLineTest } from "./algebra.tsx";
import { BarAxis, BellCurve, FairTrial, IntervalPlot, SampleIntervals, SpreadDots } from "./stats.tsx";
import { CircleSlices, CrossingLines, ParallelogramArea, PythagorasSquares, SimilarShadows, TriangleSum } from "./geometry.tsx";

/**
 * Drawings for the registered interactives (core/interactives.ts). A drawing shows the state she
 * picked and says nothing in words: every sentence comes from the lesson's claims.
 */
export type Drawing = ComponentType<{ state: Record<string, string> }>;

/** A sewer pipe: its tilt follows the flow control, and how deep it ends follows the depth control. */
function SlopeAndDepth({ state }: { state: Record<string, string> }) {
  const drop = { slow: 6, ok: 22, fast: 48 }[state.flow ?? "ok"] ?? 22;
  const settled = state.flow === "slow";
  const depth = { shallow: 14, mid: 46, deep: 84 }[state.depth ?? "mid"] ?? 46;
  // left panel: a length of pipe on a slope, with solids on the floor when the flow is too slow
  const x0 = 20;
  const x1 = 300;
  const y0 = 40;
  const y1 = y0 + drop;
  const at = (t: number) => ({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });
  const dots = [0.2, 0.35, 0.5, 0.65, 0.8].map((t, i) => {
    const p = at(t);
    return { x: p.x, y: settled ? p.y + 9 : p.y + (i % 2 ? -3 : 3) };
  });
  // right panel: the ground, and a pipe that ends shallow or deep below it
  return (
    <div className="drawing" role="img" aria-label={`A sewer pipe with ${state.flow ?? "ok"} slope, ending ${state.depth ?? "mid"} below the ground`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 320 120" className="draw">
        <line className="pipe" x1={x0} y1={y0} x2={x1} y2={y1} />
        <line className="water" x1={x0} y1={y0 + 4} x2={x1} y2={y1 + 4} />
        {dots.map((d, i) => (
          <circle key={i} className="solid" cx={d.x} cy={d.y} r={3.5} />
        ))}
      </svg>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 320 120" className="draw">
        <line className="ground" x1={10} y1={20} x2={310} y2={20} />
        <rect className="trench" x={220} y={20} width={40} height={depth + 8} />
        <line className="pipe" x1={20} y1={34} x2={240} y2={20 + depth} />
      </svg>
    </div>
  );
}

export const INTERACTIVE_DRAWINGS: Record<string, Drawing> = {
  "slope-and-depth": SlopeAndDepth,
  "crossing-lines": CrossingLines,
  "triangle-sum": TriangleSum,
  "parallelogram-area": ParallelogramArea,
  "pythagoras-squares": PythagorasSquares,
  "circle-slices": CircleSlices,
  "similar-shadows": SimilarShadows,
  "interest-growth": InterestGrowth,
  "growth-decay": GrowthDecay,
  "line-graph": LineGraph,
  "vertical-line-test": VerticalLineTest,
  "spread-dots": SpreadDots,
  "bar-axis": BarAxis,
  "sample-intervals": SampleIntervals,
  "fair-trial": FairTrial,
  "bell-curve": BellCurve,
  "interval-plot": IntervalPlot,
};
