/**
 * Geometry drawings for the registered interactives. Like every drawing, they show the state she
 * picked and say nothing in words; matched colours stand for equal angles or equal areas, and the
 * lesson's claims say what they mean.
 */
type S = { state: Record<string, string> };
type P = [number, number];

/** A filled wedge at vertex v, from direction a1 to a2 (radians, measured with y down), radius r. */
function wedge(v: P, a1: number, a2: number, r: number): string {
  let d = a2 - a1;
  while (d < 0) d += 2 * Math.PI;
  if (d > Math.PI) { a1 = a2; d = 2 * Math.PI - d; } // always the angle under 180°, whichever way round it is given
  const p1: P = [v[0] + r * Math.cos(a1), v[1] + r * Math.sin(a1)];
  const p2: P = [v[0] + r * Math.cos(a1 + d), v[1] + r * Math.sin(a1 + d)];
  return `M${v[0]},${v[1]} L${p1[0]},${p1[1]} A${r},${r} 0 0 1 ${p2[0]},${p2[1]} Z`;
}
const dir = (a: P, b: P) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const poly = (ps: P[]) => ps.map((p) => p.join(",")).join(" ");

/** Two lines crossing, or one line crossing two parallels; equal angles share a colour. */
export function CrossingLines({ state }: S) {
  const tilt = { shallow: 0.45, mid: 0.9, steep: 1.6 }[state.tilt ?? "mid"] ?? 0.9;
  const parallels = state.view === "parallels";
  const ys = parallels ? [45, 115] : [80];
  const xAt = (y: number) => 160 + (y - 80) / tilt;
  const top: P = [xAt(5), 5];
  const bot: P = [xAt(155), 155];
  const a = dir([0, 0], [1, 0]);
  const t = dir(top, bot); // direction down the crossing line
  return (
    <div className="drawing" role="img" aria-label={`A line crossing ${parallels ? "two parallel lines" : "another line"}, with equal angles in matching colours`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 320 160" className="draw">
        {ys.map((y) => {
          const v: P = [xAt(y), y];
          return (
            <g key={y}>
              <path className="mark-a" d={wedge(v, a, t, 22)} />
              <path className="mark-a" d={wedge(v, a + Math.PI, t + Math.PI, 22)} />
              <path className="mark-b" d={wedge(v, t, a + Math.PI, 22)} />
              <path className="mark-b" d={wedge(v, t + Math.PI, a, 22)} />
              <line className="edge" x1={10} y1={y} x2={310} y2={y} />
            </g>
          );
        })}
        <line className="edge" x1={top[0]} y1={top[1]} x2={bot[0]} y2={bot[1]} />
      </svg>
    </div>
  );
}

/** A triangle with a parallel through its top corner: its two base angles reappear up there. */
export function TriangleSum({ state }: S) {
  const apex: P = { acute: [150, 25], right: [70, 25], obtuse: [40, 25] }[state.shape ?? "acute"] as P;
  const A: P = [70, 140];
  const B: P = [260, 140];
  const C = apex;
  return (
    <div className="drawing" role="img" aria-label={`An ${state.shape ?? "acute"} triangle with a line through its top corner parallel to its base; the base angles reappear at the top`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 320 160" className="draw">
        <path className="mark-a" d={wedge(A, dir(A, B), dir(A, C), 24)} />
        <path className="mark-b" d={wedge(B, dir(B, C), dir(B, A), 24)} />
        <path className="mark-c" d={wedge(C, dir(C, A), dir(C, B), 24)} />
        <path className="mark-a" d={wedge(C, Math.PI, dir(C, A), 24)} />
        <path className="mark-b" d={wedge(C, dir(C, B), 0, 24)} />
        <line className="guide" x1={5} y1={C[1]} x2={315} y2={C[1]} />
        <polygon className="edge" points={poly([A, B, C])} />
      </svg>
    </div>
  );
}

/** A parallelogram, the triangle cut off one end, and that triangle moved to make a rectangle. */
export function ParallelogramArea({ state }: S) {
  const step = state.step ?? "whole";
  const s = 60; // slant
  const L = 40, R = 220, T = 30, Bt = 130;
  const cut = step !== "whole";
  const moved = step === "moved";
  const tri: P[] = moved ? [[R, Bt], [R + s, T], [R + s, Bt]] : [[L, Bt], [L + s, T], [L + s, Bt]];
  return (
    <div className="drawing" role="img" aria-label={`A parallelogram${cut ? ", with a triangle cut off one end" : ""}${moved ? " and moved to the other end, making a rectangle" : ""}`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 320 160" className="draw">
        {cut ? <polygon className="fill-a" points={poly([[L + s, T], [R + s, T], [R, Bt], [L + s, Bt]])} /> : <polygon className="fill-b" points={poly([[L, Bt], [L + s, T], [R + s, T], [R, Bt]])} />}
        {cut ? <polygon className="fill-c" points={poly(tri)} /> : null}
        {cut ? <line className="guide" x1={moved ? R : L + s} y1={moved ? Bt : T} x2={moved ? R + s : L + s} y2={moved ? T : Bt} /> : null}
        <polygon className="edge" points={poly(moved ? [[L + s, T], [R + s, T], [R + s, Bt], [L + s, Bt]] : [[L, Bt], [L + s, T], [R + s, T], [R, Bt]])} />
      </svg>
    </div>
  );
}

/** Squares on the three sides of a right triangle: the two small areas together make the big one. */
export function PythagorasSquares({ state }: S) {
  const [a, b] = { t345: [3, 4], t51213: [5, 12], t6810: [6, 8] }[state.triangle ?? "t345"] as [number, number];
  const c = Math.hypot(a, b);
  const k = 150 / (a + b + c); // fit the figure
  const O: P = [120, 100]; // right angle
  const X: P = [O[0] + b * k, O[1]];
  const Y: P = [O[0], O[1] - a * k];
  const sqA = [Y, O, [O[0] - a * k, O[1]], [Y[0] - a * k, Y[1]]] as P[];
  const sqB = [O, X, [X[0], X[1] + b * k], [O[0], O[1] + b * k]] as P[];
  const ux = (X[0] - Y[0]) / (c * k), uy = (X[1] - Y[1]) / (c * k);
  const n: P = [-uy * c * k, ux * c * k]; // outward normal, away from O
  const sqC = [Y, X, [X[0] - n[0], X[1] - n[1]], [Y[0] - n[0], Y[1] - n[1]]] as P[];
  return (
    <div className="drawing" role="img" aria-label={`A ${a}-${b} right triangle with a square on each side`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="-20 -150 340 330" className="draw">
        <polygon className="fill-a" points={poly(sqA)} />
        <polygon className="fill-b" points={poly(sqB)} />
        <polygon className="fill-c" points={poly(sqC)} />
        <polygon className="edge" points={poly([O, X, Y])} />
      </svg>
    </div>
  );
}

/** A circle cut into slices, and the slices laid head to tail into a near rectangle. */
export function CircleSlices({ state }: S) {
  const n = { s8: 8, s16: 16, s32: 32 }[state.slices ?? "s16"] ?? 16;
  const r = 45;
  const c: P = [75, 80];
  const step = (2 * Math.PI) / n;
  const arc = r * step; // width of a slice along the circle
  const w = ((n + 1) / 2) * arc; // slices overlap by half a slice
  const x0 = 160 + (150 - w) / 2;
  return (
    <div className="drawing" role="img" aria-label={`A circle cut into ${n} slices, and the slices laid alternately up and down into a shape close to a rectangle`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 320 160" className="draw">
        {Array.from({ length: n }, (_, i) => (
          <path key={i} className={i % 2 ? "fill-a" : "fill-b"} d={wedge(c, i * step, (i + 1) * step, r)} />
        ))}
        {Array.from({ length: n }, (_, i) => {
          const up = i % 2 === 0;
          const x = x0 + (i * arc) / 2;
          const pts: P[] = up ? [[x, 105], [x + arc, 105], [x + arc / 2, 105 - r]] : [[x, 105 - r], [x + arc, 105 - r], [x + arc / 2, 105]];
          return <polygon key={i} className={i % 2 ? "fill-a" : "fill-b"} points={poly(pts)} />;
        })}
      </svg>
    </div>
  );
}

/** A post and a tower in the same sunlight: their shadows make two triangles of the same shape. */
export function SimilarShadows({ state }: S) {
  const lean = { low: 2.2, mid: 1.3, high: 0.7 }[state.sun ?? "mid"] ?? 1.3;
  const post: P = [40, 140], postTop: P = [40, 110];
  const tower: P = [150, 140], towerTop: P = [150, 30];
  const postTip: P = [40 + 30 * lean, 140];
  const towerTip: P = [150 + 110 * lean, 140];
  return (
    <div className="drawing" role="img" aria-label="A short post and a tall tower casting shadows in the same sunlight, making two right triangles of the same shape">
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <polygon className="fill-a" points={poly([post, postTop, postTip])} />
        <polygon className="fill-b" points={poly([tower, towerTop, towerTip])} />
        <line className="edge" x1={5} y1={140} x2={395} y2={140} />
        <line className="edge" x1={post[0]} y1={post[1]} x2={postTop[0]} y2={postTop[1]} />
        <line className="edge" x1={tower[0]} y1={tower[1]} x2={towerTop[0]} y2={towerTop[1]} />
        <line className="guide" x1={postTop[0]} y1={postTop[1]} x2={postTip[0]} y2={postTip[1]} />
        <line className="guide" x1={towerTop[0]} y1={towerTop[1]} x2={towerTip[0]} y2={towerTip[1]} />
      </svg>
    </div>
  );
}
