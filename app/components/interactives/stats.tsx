/**
 * Drawings for the statistics and risk topic. Like every drawing, they show the state she picked
 * and say nothing in words; the lesson's claims say what the shapes mean. Where a drawing plots
 * numbers from the book (hospital survival, the Natsal samples, the Heart Protection Study), the
 * numbers are the ones the lesson's claims cite.
 */
type S = { state: Record<string, string> };

const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/* ---------------------------------------------------------------- spread */

const TIGHT = [40, 44, 46, 48, 50, 50, 52, 54, 56, 60];
const WIDE = [10, 20, 30, 40, 50, 50, 60, 70, 80, 90];
const OUTLIER = [40, 44, 46, 48, 50, 50, 52, 54, 56, 98];

/** Ten values on a line from 0 to 100, their mean, and one measure of spread drawn as a band. */
export function SpreadDots({ state }: S) {
  const data = state.data === "wide" ? WIDE : state.data === "outlier" ? OUTLIER : TIGHT;
  const measure = state.measure ?? "range";
  const x = (v: number) => 20 + v * 3.6;
  const mean = data.reduce((s, v) => s + v, 0) / data.length;
  const sd = Math.sqrt(data.reduce((s, v) => s + (v - mean) ** 2, 0) / (data.length - 1));
  const sorted = [...data].sort((a, b) => a - b);
  const [lo, hi] =
    measure === "iqr" ? [sorted[2]!, sorted[7]!] : measure === "sd" ? [mean - sd, mean + sd] : [sorted[0]!, sorted.at(-1)!];
  // stack equal values so every point shows
  const seen = new Map<number, number>();
  const dots = data.map((v) => {
    const k = seen.get(v) ?? 0;
    seen.set(v, k + 1);
    return { cx: x(v), cy: 70 - k * 14 };
  });
  const name = measure === "iqr" ? "the middle half" : measure === "sd" ? "one standard deviation either side of the mean" : "the range";
  return (
    <div className="drawing" role="img" aria-label={`Ten values from ${sorted[0]} to ${sorted.at(-1)}, with ${name} shaded from ${Math.round(lo)} to ${Math.round(hi)}`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <rect className="fill-a" x={x(lo)} y={96} width={Math.max(x(hi) - x(lo), 2)} height={22} rx={4} />
        <line className="edge" x1={x(0)} y1={84} x2={x(100)} y2={84} />
        {[0, 25, 50, 75, 100].map((t) => <line key={t} className="edge" x1={x(t)} y1={80} x2={x(t)} y2={88} />)}
        {dots.map((d, i) => <circle key={i} className="mark-b" cx={d.cx} cy={d.cy} r={6} />)}
        <line className="line-a" x1={x(mean)} y1={24} x2={x(mean)} y2={140} />
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- honest charts */

// Children's heart surgery 2012-2015, survival to 30 days, in the order of how many operations each hospital did
const HOSPITALS = [98.8, 97.7, 97.8, 96.3, 98.3, 98.3, 97.7, 97.9, 98.3, 98.2, 97.1, 97.5, 99.0];

/** Thirteen hospitals' survival rates as bars, with the axis starting at 0% or at 95%. */
export function BarAxis({ state }: S) {
  const cut = state.axis === "cut";
  const ranked = state.order === "ranked";
  const vals = ranked ? [...HOSPITALS].sort((a, b) => b - a) : HOSPITALS;
  const base = cut ? 95 : 0;
  const Y0 = 145, Y1 = 15;
  const y = (v: number) => Y0 - ((Y0 - Y1) * (v - base)) / (100 - base);
  const w = 360 / vals.length;
  return (
    <div className="drawing" role="img" aria-label={`Thirteen survival rates from 96.3% to 99.0% as bars, ${ranked ? "sorted highest first" : "in order of hospital size"}, the axis starting at ${base}%`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        {vals.map((v, i) => <rect key={i} className={cut ? "fill-a" : "fill-b"} x={24 + i * w + 3} y={y(v)} width={w - 6} height={Y0 - y(v)} />)}
        <line className="edge" x1={20} y1={Y0} x2={388} y2={Y0} />
        <line className="edge" x1={20} y1={Y0} x2={20} y2={Y1} />
        {cut && <path className="edge" d="M14,138 L26,134 M14,144 L26,140" />}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- samples */

// Natsal-3 men: the mean number of partners in random samples of growing size, with 95% bootstrap intervals
const SAMPLES: Record<string, [number, number, number]> = { n10: [21.1, 10.4, 34.6], n50: [18.8, 12.2, 27.2], n200: [15.4, 12.7, 18.6], n796: [14.9, 13.4, 16.6] };

/** Four samples, each a mean with its 95% interval on a scale from 0 to 40; the one picked is drawn strong. */
export function SampleIntervals({ state }: S) {
  const pick = state.size ?? "n10";
  const x = (v: number) => 30 + v * 8.6;
  const keys = Object.keys(SAMPLES);
  const [m, lo, hi] = SAMPLES[pick] ?? SAMPLES.n10!;
  return (
    <div className="drawing" role="img" aria-label={`A sample mean of ${m} with a 95% interval from ${lo} to ${hi}, against the other sample sizes`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <line className="edge" x1={x(0)} y1={146} x2={x(40)} y2={146} />
        {[0, 10, 20, 30, 40].map((t) => <line key={t} className="edge" x1={x(t)} y1={142} x2={x(t)} y2={150} />)}
        <line className="guide" x1={x(14.9)} y1={8} x2={x(14.9)} y2={140} />
        {keys.map((k, i) => {
          const [km, klo, khi] = SAMPLES[k]!;
          const yy = 24 + i * 32;
          const on = k === pick;
          return (
            <g key={k}>
              <line className={on ? "line-a" : "guide"} x1={x(klo)} y1={yy} x2={x(khi)} y2={yy} />
              <circle className={on ? "mark-a" : "mark-b"} cx={x(km)} cy={yy} r={on ? 8 : 5} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- fair trial */

// which of 20 people are the healthier ones (1), seated 10 in the treated row and 10 in the control row
const CHOSEN = [1, 1, 1, 1, 0, 1, 1, 1, 0, 1, /* control */ 0, 0, 1, 0, 0, 0, 0, 1, 0, 0];
const RANDOM = [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, /* control */ 0, 1, 1, 0, 1, 0, 0, 1, 0, 1];

/** Two rows of ten people, treated above and control below; when shown, the healthier people are filled differently. */
export function FairTrial({ state }: S) {
  const people = state.allocate === "random" ? RANDOM : CHOSEN;
  const shown = state.look === "shown";
  const treatedHealthy = people.slice(0, 10).reduce((s, v) => s + v, 0);
  return (
    <div className="drawing" role="img" aria-label={`Ten treated and ten control people, ${state.allocate === "random" ? "allocated at random" : "chosen by hand"}; ${shown ? `${treatedHealthy} of the healthier people are in the treated row and ${10 - treatedHealthy} in the control row` : "the healthier people are not marked"}`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <rect className="fill-c" x={14} y={14} width={372} height={56} rx={10} />
        <rect className="fill-b" x={14} y={90} width={372} height={56} rx={10} />
        {people.map((h, i) => {
          const cx = 40 + (i % 10) * 36;
          const cy = i < 10 ? 42 : 118;
          return <circle key={i} className={shown && h ? "mark-a" : "mark-b"} cx={cx} cy={cy} r={12} />;
        })}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- normal curve */

/** A bell curve with ±1, ±2 or ±3 standard deviations shaded, and optionally the tail below a 2,910 g baby. */
export function BellCurve({ state }: S) {
  const k = { sd1: 1, sd2: 2, sd3: 3 }[state.band ?? "sd2"] ?? 2;
  const baby = state.mark === "baby";
  const zb = (2910 - 3480) / 462; // about −1.23
  const x = (z: number) => 200 + z * 52;
  const y = (z: number) => 146 - 124 * Math.exp((-z * z) / 2);
  const zs = (a: number, b: number) => Array.from({ length: 61 }, (_, i) => a + ((b - a) * i) / 60);
  const area = (a: number, b: number) => `${path([[x(a), 146], ...zs(a, b).map((z) => [x(z), y(z)] as [number, number]), [x(b), 146]])} Z`;
  return (
    <div className="drawing" role="img" aria-label={`A bell curve with the area within ${k} standard deviation${k > 1 ? "s" : ""} of the mean shaded${baby ? ", and the tail below a 2,910 g baby, 1.2 standard deviations under the mean, shaded too" : ""}`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <path className="fill-a" d={area(-k, k)} />
        {baby && <path className="fill-b" d={area(-3.7, zb)} />}
        <path className="line-b" d={path(zs(-3.7, 3.7).map((z) => [x(z), y(z)]))} />
        <line className="edge" x1={8} y1={146} x2={392} y2={146} />
        {[-3, -2, -1, 0, 1, 2, 3].map((t) => <line key={t} className="edge" x1={x(t)} y1={142} x2={x(t)} y2={152} />)}
        {baby && <circle className="mark-a" cx={x(zb)} cy={146} r={7} />}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- confidence intervals */

// Heart Protection Study: relative risk reduction with statins, estimate and 95% interval, in %
const HPS: Record<string, [number, number, number]> = { heart: [27, 21, 33], stroke: [25, 15, 34], death: [13, 6, 19] };

/** One estimate with its 95% confidence interval on a scale from −10% to 40%, and a dashed line at no effect. */
export function IntervalPlot({ state }: S) {
  const [m, lo, hi] = HPS[state.outcome ?? "heart"] ?? HPS.heart!;
  const x = (v: number) => 40 + (v + 10) * 6.6;
  return (
    <div className="drawing" role="img" aria-label={`An estimated reduction of ${m}% with a 95% interval from ${lo}% to ${hi}%, clear of the line at 0%, no effect`}>
      {/* design-rules: allow inline-svg (lesson drawing, not an icon) */}
      <svg viewBox="0 0 400 160" className="draw">
        <line className="edge" x1={x(-10)} y1={130} x2={x(40)} y2={130} />
        {[-10, 0, 10, 20, 30, 40].map((t) => <line key={t} className="edge" x1={x(t)} y1={126} x2={x(t)} y2={134} />)}
        <line className="guide" x1={x(0)} y1={14} x2={x(0)} y2={124} />
        <line className="line-a" x1={x(lo)} y1={70} x2={x(hi)} y2={70} />
        <line className="line-a" x1={x(lo)} y1={58} x2={x(lo)} y2={82} />
        <line className="line-a" x1={x(hi)} y1={58} x2={x(hi)} y2={82} />
        <circle className="mark-a" cx={x(m)} cy={70} r={9} />
      </svg>
    </div>
  );
}
