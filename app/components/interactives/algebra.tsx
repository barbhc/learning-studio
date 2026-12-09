/**
 * Graph drawings for the algebra topic. Like every drawing, they show the state she picked and say
 * nothing in words; the lesson's claims say what the shapes mean.
 */
type S = { state: Record<string, string> };

const U = 16, CX = 200, CY = 80; // one unit is 16 px; the origin sits in the middle
const px = (x: number) => CX + x * U;
const py = (y: number) => CY - y * U;
const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(" ");

function Axes({ id }: { id: string }) {
  return (
    <>
      <defs>
        <clipPath id={id}>
          <rect x="8" y="4" width="384" height="152" />
        </clipPath>
      </defs>
      <line className="guide" x1={8} y1={CY} x2={392} y2={CY} />
      <line className="guide" x1={CX} y1={4} x2={CX} y2={156} />
      {[-10, -5, 5, 10].map((t) => <line key={`x${t}`} className="edge" x1={px(t)} y1={CY - 4} x2={px(t)} y2={CY + 4} />)}
      {[-4, 4].map((t) => <line key={`y${t}`} className="edge" x1={CX - 4} y1={py(t)} x2={CX + 4} y2={py(t)} />)}
    </>
  );
}

/** y = mx + c: one line, its y-intercept marked, and a rise-over-run step drawn from it. */
export function LineGraph({ state }: S) {
  const m = { sm1: -1, s05: 0.5, s1: 1, s2: 2 }[state.slope ?? "s1"] ?? 1;
  const c = { cm2: -2, c0: 0, c2: 2 }[state.intercept ?? "c0"] ?? 0;
  const run = m === 0.5 ? 2 : 1;
  return (
    <div className="drawing" role="img" aria-label={`The line y = ${m}x ${c < 0 ? "− " + -c : "+ " + c}: it crosses the vertical axis at ${c} and climbs ${m} for every 1 across`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <Axes id="line-graph-clip" />
        <g clipPath="url(#line-graph-clip)">
          <path className="line-b" d={path([[-13, m * -13 + c], [13, m * 13 + c]])} />
        </g>
        <path className="line-a" d={path([[0, c], [run, c], [run, c + m * run]])} />
        <circle className="mark-a" cx={px(0)} cy={py(c)} r={6} />
      </svg>
    </div>
  );
}

/** The vertical line test: one vertical line at x = 2 against a line, a parabola, or a sideways parabola. */
export function VerticalLineTest({ state }: S) {
  const shape = state.shape ?? "line";
  const xs = Array.from({ length: 81 }, (_, i) => -10 + i / 4);
  const ys = Array.from({ length: 41 }, (_, i) => -5 + i / 4);
  const curve: [number, number][] =
    shape === "parabola" ? xs.map((x) => [x, x * x - 1]) : shape === "sideways" ? ys.map((y) => [y * y, y]) : xs.map((x) => [x, 2 * x - 3]);
  const hits: number[] = shape === "parabola" ? [3] : shape === "sideways" ? [Math.SQRT2, -Math.SQRT2] : [1];
  return (
    <div className="drawing" role="img" aria-label={`A vertical line at x = 2 meets the ${shape === "line" ? "straight line" : shape === "parabola" ? "parabola" : "sideways parabola"} in ${hits.length === 1 ? "one point" : "two points"}`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <Axes id="vlt-clip" />
        <g clipPath="url(#vlt-clip)">
          <path className="line-b" d={path(curve)} />
        </g>
        <line className="line-a" x1={px(2)} y1={6} x2={px(2)} y2={154} />
        {hits.map((y) => <circle key={y} className="mark-a" cx={px(2)} cy={py(y)} r={7} />)}
      </svg>
    </div>
  );
}
