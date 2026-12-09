/**
 * Growth drawings for the percent, ratio and growth topic. Like every drawing, they show the state
 * she picked and say nothing in words; the lesson's claims say what the shapes mean.
 */
type S = { state: Record<string, string> };

const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** $1 growing for some years at one rate: simple interest is a straight line, compound a curve. */
export function InterestGrowth({ state }: S) {
  const r = { r2: 0.02, r5: 0.05, r10: 0.1 }[state.rate ?? "r5"] ?? 0.05;
  const years = { y10: 10, y20: 20, y30: 30 }[state.years ?? "y20"] ?? 20;
  const top = (1 + r) ** years; // the compound value sets the scale
  const X0 = 30, X1 = 380, Y0 = 145, Y1 = 15;
  const x = (t: number) => X0 + ((X1 - X0) * t) / years;
  const y = (v: number) => Y0 - ((Y0 - Y1) * v) / top;
  const ts = Array.from({ length: years + 1 }, (_, t) => t);
  return (
    <div className="drawing" role="img" aria-label={`One dollar over ${years} years at ${Math.round(r * 100)}% a year: simple interest as a straight line, compound interest as a curve that bends upward above it`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <line className="edge" x1={X0} y1={Y0} x2={X1} y2={Y0} />
        <line className="edge" x1={X0} y1={Y0} x2={X0} y2={Y1} />
        <line className="guide" x1={X0} y1={y(1)} x2={X1} y2={y(1)} />
        <path className="line-a" d={path(ts.map((t) => [x(t), y(1 + r * t)]))} />
        <path className="line-b" d={path(ts.map((t) => [x(t), y((1 + r) ** t)]))} />
      </svg>
    </div>
  );
}

/** Twenty-two multiplications by the same number: below 1 it dies away, at 1 it stays, above 1 it climbs. */
export function GrowthDecay({ state }: S) {
  const f = { f09: 0.9, f1: 1, f11: 1.1 }[state.factor ?? "f11"] ?? 1.1;
  const n = 22, top = 1.1 ** n; // one scale for all three, so they can be compared
  const X0 = 20, X1 = 390, Y0 = 145, Y1 = 15;
  const w = (X1 - X0) / (n + 1);
  return (
    <div className="drawing" role="img" aria-label={`${n} steps of multiplying by ${f}: ${f < 1 ? "the bars shrink toward zero" : f > 1 ? "the bars climb faster and faster" : "the bars stay level"}`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        {Array.from({ length: n + 1 }, (_, k) => {
          const h = ((Y0 - Y1) * f ** k) / top;
          return <rect key={k} className={f < 1 ? "fill-a" : f > 1 ? "fill-b" : "fill-c"} x={X0 + k * w + 1} y={Y0 - h} width={w - 2} height={Math.max(h, 0.5)} />;
        })}
        <line className="edge" x1={X0} y1={Y0} x2={X1} y2={Y0} />
      </svg>
    </div>
  );
}
