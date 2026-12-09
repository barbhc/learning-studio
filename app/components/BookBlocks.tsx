import { createContext, useContext, useEffect, useState } from "react";
import type { Claim } from "../../core/schemas.ts";
import type { NumberedSource } from "../../core/view.ts";
import { shortDay } from "../../core/dates.ts";
import type { Block, FactVerdict } from "../../core/schemas.ts";
import { ClaimView, Claims } from "./Claim.tsx";

type Of<N extends Block["block"]> = Extract<Block, { block: N }>;

/** The moves of the chapter's argument, by id, so highlights can be placed beside them (B3). */
export const MovesContext = createContext<
  Map<string, { n: number; name: string }>
>(new Map());

/** B2: what to watch for, the key terms, and a question to carry, read before the chapter. */
export function Primer({
  block,
  chapter,
}: {
  block: Of<"Primer">;
  chapter?: { n: number; title: string } | undefined;
}) {
  const { watchFor, terms, carry } = block.props;
  // lines that rest on the book alone show no reference: the book is named in the Sources (Barb, 7 Dec 2026)
  const srcs = new Set(
    [...watchFor, ...(terms ?? [])].flatMap((x) =>
      x.claim.kind === "text" ? x.claim.cite.map((c) => c.src) : [],
    ),
  );
  const quiet = srcs.size === 1 ? [...srcs][0] : undefined;
  return (
    <section
      className="card stack"
      id={block.id}
      aria-labelledby={`${block.id}-h`}
    >
      <h3 id={`${block.id}-h`}>
        {chapter
          ? `Before you read chapter ${chapter.n}: ${chapter.title}`
          : "Before you read"}
      </h3>
      <div className="stack-s">
        <p className="micro">What to watch for</p>
        <ul className="bullets">
          {watchFor.map((w) => (
            <li key={w.claim.id}>
              <strong>{w.name}.</strong>{" "}
              <ClaimView claim={w.claim} inline quiet={quiet} />
            </li>
          ))}
        </ul>
      </div>
      {terms && terms.length > 0 && (
        <div className="stack-s">
          <p className="micro">Key terms</p>
          <ul className="bullets">
            {terms.map((t) => (
              <li key={t.claim.id}>
                <strong>{t.term}:</strong>{" "}
                <ClaimView claim={t.claim} inline quiet={quiet} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="carry">
        <span className="micro">A question to carry</span>
        <span>{carry}</span>
      </p>
    </section>
  );
}

/**
 * Chapter anchor (S3). In full, the chapter's argument as numbered moves (the Notes). Pinned, the
 * same moves as a chain above the highlights and the fact check: pick one to see what it says.
 */
export function ArgumentMap({
  block,
  pinned = false,
}: {
  block: Of<"ArgumentMap">;
  pinned?: boolean;
}) {
  const { thesis, steps, heading } = block.props;
  const [cur, setCur] = useState(0);
  if (pinned) {
    const step = steps[cur]!;
    return (
      <section
        className="system stack-s"
        data-anchor="argument"
        aria-label={heading ?? "The argument"}
      >
        <p className="micro">{heading ?? "The argument"}</p>
        <ol className="chain" aria-label="Moves of the argument, in order">
          {steps.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className="stop"
                aria-pressed={i === cur}
                onClick={() => setCur(i)}
              >
                <span className="n">{i + 1}</span>
                {s.name}
              </button>
            </li>
          ))}
        </ol>
        <div className="system-note" aria-live="polite">
          <Claims claims={step.claims} />
        </div>
      </section>
    );
  }
  return (
    <section className="stack" id={block.id} aria-labelledby={`${block.id}-h`}>
      <h3 id={`${block.id}-h`}>{heading ?? "The argument"}</h3>
      <div className="thesis">
        <p className="micro">In one line</p>
        <ClaimView claim={thesis} />
      </div>
      <ol className="moves-map">
        {steps.map((s, i) => (
          <li key={s.id} id={s.id} className="move-node">
            <span className="move-n" aria-hidden="true">
              {i + 1}
            </span>
            <div className="stack-s">
              <h4>{s.name}</h4>
              <Claims claims={s.claims} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** B3: her highlights, word for word, grouped under the move of the argument they belong to. */
export function Highlights({ block }: { block: Of<"Highlights"> }) {
  const moves = useContext(MovesContext);
  const groups = new Map<string, typeof block.props.items>();
  for (const h of block.props.items)
    groups.set(h.beside, [...(groups.get(h.beside) ?? []), h]);
  const order = [...groups.keys()].sort(
    (a, b) => (moves.get(a)?.n ?? 99) - (moves.get(b)?.n ?? 99),
  );
  return (
    <section
      className="card stack"
      id={block.id}
      aria-labelledby={`${block.id}-h`}
    >
      <h3 id={`${block.id}-h`}>{block.props.heading ?? "My highlights"}</h3>
      {order.map((k) => {
        const m = moves.get(k);
        return (
          <div key={k} className="stack-s">
            <p className="micro">{m ? `Move ${m.n}: ${m.name}` : k}</p>
            {groups.get(k)!.map((h) => (
              <figure key={h.id} id={h.id} className="highlight">
                <blockquote>{h.quote.text}</blockquote>
                <figcaption className="small muted">{h.quote.at}</figcaption>
                {h.note && (
                  <p className="small">
                    <span className="micro">My note </span>
                    {h.note.text}
                  </p>
                )}
              </figure>
            ))}
          </div>
        );
      })}
    </section>
  );
}

export const VERDICT_NAMES: Record<
  FactVerdict,
  { name: string; means: string }
> = {
  "holds-up": { name: "Holds up", means: "still matches the evidence" },
  updated: {
    name: "Updated",
    means: "newer work has changed a number or a detail",
  },
  disputed: {
    name: "Disputed",
    means: "experts disagree, or one side is stated as settled",
  },
  interpretation: {
    name: "Interpretation",
    means: "the author's framing or judgement, worth arguing with",
  },
};

/** B4: each checked claim, its label, what the evidence says now, and when it was checked. */
export function FactCheck({ block }: { block: Of<"FactCheck"> }) {
  const { rows, summary, heading } = block.props;
  const used = (Object.keys(VERDICT_NAMES) as FactVerdict[]).filter((v) =>
    rows.some((r) => r.verdict === v),
  );
  return (
    <section
      className="card stack"
      id={block.id}
      aria-labelledby={`${block.id}-h`}
    >
      <h3 id={`${block.id}-h`}>{heading ?? "Fact check"}</h3>
      {summary && <ClaimView claim={summary} />}
      <ul className="plain verdict-key small">
        {used.map((v) => (
          <li key={v}>
            <span className={`fc ${v}`}>{VERDICT_NAMES[v].name}</span>{" "}
            {VERDICT_NAMES[v].means}
          </li>
        ))}
      </ul>
      <ol className="plain fact-rows">
        {rows.map((r) => (
          <li key={r.id} id={r.id} className={`fact-row ${r.verdict}`}>
            <p>
              <span className={`fc ${r.verdict}`}>
                {VERDICT_NAMES[r.verdict].name}
              </span>
              <span className="micro"> Checked {shortDay(r.checkedOn)}</span>
            </p>
            <div className="stack-s">
              <p className="micro">The book</p>
              <ClaimView claim={r.claim} />
            </div>
            <div className="stack-s">
              <p className="micro">Now</p>
              <Claims claims={r.now} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Where in the chapter a move's points are: "Chapter 1, part 2; Chapter 1, part 3" -> "Parts 2 and 3",
 * and for a book of numbered protocols "Chapter 1, Sleep Protocol 1; Chapter 1, Sleep Protocol 3"
 * -> "Protocols 1 and 3". A claim may cite several places at once, joined by ";".
 */
export function partsOf(claims: Claim[], book: string): string {
  const parts: string[] = [];
  for (const c of claims)
    if (c.kind === "text")
      for (const ct of c.cite)
        if (ct.src === book)
          for (const at of ct.at.split(/\s*;\s*/)) {
            const p = at
              .replace(/^Chapter \d+,\s*/i, "")
              .replace(/^part\s*/i, "")
              .replace(/^[A-Za-z ]*?\bProtocol\s+(\d+)$/i, "P$1");
            if (!parts.includes(p)) parts.push(p);
          }
  if (!parts.length) return "";
  if (parts.every((p) => /^\d+$/.test(p))) parts.sort((a, b) => Number(a) - Number(b));
  const list = (xs: string[]) => (xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
  if (parts.every((p) => /^\d+$/.test(p))) return `${parts.length === 1 ? "Part" : "Parts"} ${list(parts)}`;
  if (parts.every((p) => /^P\d+$/.test(p))) {
    const ns = parts.map((p) => p.slice(1)).sort((a, b) => Number(a) - Number(b));
    return `${ns.length === 1 ? "Protocol" : "Protocols"} ${list(ns)}`;
  }
  return parts.map((p) => p.replace(/^P(\d+)$/, "Protocol $1").replace(/^opening/, "Opening")).join("; ");
}

/**
 * B3, B4 in one reading pass (Barb, 7 Dec 2026: Notes, highlights and fact check read the same
 * thing three times). Each move of the argument shows once: the book's points as prose, her
 * highlights from that part folded under it (the prose already covers them), and a fact check
 * note under any move with a checked claim.
 * The book is named once at the top; only other sources carry a number on the line.
 */
export function ChapterNotes({
  map,
  highlights,
  facts,
  book,
  focus,
}: {
  map: Of<"ArgumentMap">;
  highlights?: Of<"Highlights"> | undefined;
  facts?: Of<"FactCheck"> | undefined;
  book: NumberedSource | undefined;
  focus?: string | null | undefined;
}) {
  const { thesis, steps, heading } = map.props;
  const src = book?.id;
  const hl = (id: string) =>
    highlights?.props.items.filter((h) => h.beside === id) ?? [];
  const rows = facts?.props.rows ?? [];
  const placed = new Set(steps.map((s) => s.id));
  // Barb, 7 Dec 2026: only what changed or is contested speaks up; Interpretation is not shown
  const loose = rows.filter(
    (r) =>
      (!r.beside || !placed.has(r.beside)) && r.verdict !== "interpretation",
  );
  const [here, setHere] = useState<string>(steps[0]?.id ?? "");
  useEffect(() => {
    // the outline marks the part being read (Apple HIG: persistently highlight the current item in a sidebar)
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (es) => {
        const seen = es.filter((e) => e.isIntersecting).map((e) => e.target.id);
        if (seen[0]) setHere(seen[0]);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    for (const st of steps) {
      const el = document.getElementById(st.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [steps]);
  return (
    <section
      className="notes"
      id={map.id}
      aria-label={heading ?? "The argument"}
    >
      {/* Barb, 7 Dec 2026, redesigned with Apple's HIG: an outline sidebar on a wide Mac window, a short list on a phone */}
      <nav className="notes-outline" aria-label="Parts of this chapter">
        <p className="outline-title">In this chapter</p>
        <ol>
          {steps.map((st, i) => (
            <li key={st.id}>
              <a
                href={`#${st.id}`}
                aria-current={here === st.id ? "location" : undefined}
              >
                <span className="dot" aria-hidden="true">
                  {i + 1}
                </span>
                <span>{st.name}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <p className="thesis-plain">
        <ClaimView claim={thesis} inline quiet={src} />
      </p>
      {/* numbered parts joined by one line, so the chapter reads as one argument */}
      <ol className="notes-moves">
        {steps.map((s, i) => {
          const mine = hl(s.id);
          const checks = rows.filter((r) => r.beside === s.id);
          return (
            <li key={s.id} id={s.id} className="part">
              <span className="move-dot" aria-hidden="true">
                {i + 1}
              </span>
              {/* one bold headline per part, its main point; the support plain, as bullets */}
              <h3>
                <span className="sr-only">{i + 1}. </span>
                {s.claims[0] ? (
                  <ClaimView claim={s.claims[0]} inline quiet={src} />
                ) : (
                  s.name
                )}
                {src && (
                  <span className="where"> · {partsOf(s.claims, src)}</span>
                )}
              </h3>
              {s.claims.length > 1 && (
                <ul className="bullets">
                  {s.claims.slice(1).map((c, k) => (
                    <li key={"kind" in c ? c.id : k}>
                      <ClaimView claim={c} inline quiet={src} />
                    </li>
                  ))}
                </ul>
              )}
              {s.figure && <FigureView fig={s.figure} id={`${s.id}-fig`} />}
              {checks
                .filter(
                  (r) => r.verdict === "updated" || r.verdict === "disputed",
                )
                .map((r) => (
                  <FactNote key={r.id} row={r} open={focus === r.id} />
                ))}
              {mine.length > 0 && (
                <details
                  className="hl-fold"
                  open={mine.some((h) => h.id === focus)}
                >
                  <summary>
                    Your highlights from this part ({mine.length})
                  </summary>
                  <div className="stack-s">
                    {mine.map((h) => (
                      <figure key={h.id} id={h.id} className="highlight">
                        <blockquote>{h.quote.text}</blockquote>
                        {h.note && <p className="small">{h.note.text}</p>}
                      </figure>
                    ))}
                  </div>
                </details>
              )}
              <HoldsUp
                rows={checks.filter((r) => r.verdict === "holds-up")}
                focus={focus}
              />
            </li>
          );
        })}
      </ol>
      {loose.length > 0 && (
        <div className="stack-s">
          <h3>More fact checks</h3>
          {loose
            .filter((r) => r.verdict !== "holds-up")
            .map((r) => (
              <FactNote key={r.id} row={r} open={focus === r.id} />
            ))}
          <HoldsUp
            rows={loose.filter((r) => r.verdict === "holds-up")}
            focus={focus}
          />
        </div>
      )}
      {book && (
        <p className="small muted">
          From <cite>{book.title}</cite>{" "}
          <a
            href={`#src-${book.id}`}
            aria-label={`Source ${book.n}: ${book.publisher}, ${book.title}`}
          >
            [{book.n}]
          </a>
          . Points were checked against newer sources: a note says what has been
          updated or is disputed, and what still holds up is folded under each
          part.
        </p>
      )}
    </section>
  );
}

type Row = Of<"FactCheck">["props"]["rows"][number];
type AnyFig = NonNullable<
  Of<"ArgumentMap">["props"]["steps"][number]["figure"]
>;
type Fig = Extract<AnyFig, { kind: "scale" }>;
type CurvesFig = Extract<AnyFig, { kind: "curves" }>;

/** A move's figure, whichever kind it is. */
function FigureView({ fig, id }: { fig: AnyFig; id: string }) {
  return fig.kind === "scale" ? (
    <ScaleFig fig={fig} id={id} />
  ) : (
    <CurvesView fig={fig} id={id} />
  );
}

const DASH = { solid: undefined, dashed: "8 6", dotted: "2 5" } as const;

/** A schematic chart, drawn in our own plain style: axes, a few labelled curves, a reference line. */
function CurvesView({ fig, id }: { fig: CurvesFig; id: string }) {
  // lines are drawn in a stretched SVG; every label is HTML, so text keeps its real size on any screen
  const fx = (x: number) => ((x - fig.x.min) / (fig.x.max - fig.x.min)) * 100;
  const fy = (y: number) =>
    (1 - (y - fig.y.min) / (fig.y.max - fig.y.min)) * 100;
  const said = fig.series
    .map(
      (se) =>
        `${se.label}: ${se.points.map(([x, y]) => `${y} at ${x}`).join(", ")}`,
    )
    .join("; ");
  return (
    <figure className="scale-fig curves-fig" id={id}>
      <figcaption>
        <strong>{fig.title}</strong>
        {fig.notice && <span className="muted"> {fig.notice}</span>}
      </figcaption>
      <div className="plot-wrap">
        <span className="y-label" aria-hidden="true">
          {fig.y.label}
        </span>
        <div
          className="plot"
          role="img"
          aria-label={`${fig.title}. ${fig.x.label} against ${fig.y.label}. ${said}.`}
        >
          {/* design-rules: allow inline-svg (chart art, not an icon) */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {fig.guide && (
              <line
                className="guide"
                x1="0"
                x2="100"
                y1={fy(fig.guide.y)}
                y2={fy(fig.guide.y)}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {fig.series.map((se, i) => (
              <polyline
                key={se.label}
                className={`curve c${i}`}
                points={se.points
                  .map(([x, y]) => `${fx(x)},${fy(y)}`)
                  .join(" ")}
                strokeDasharray={DASH[se.line]}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {fig.guide && (
            <span
              className="guide-label"
              style={{ top: `${fy(fig.guide.y)}%` }}
              aria-hidden="true"
            >
              {fig.guide.label}
            </span>
          )}
        </div>
        <div className="x-ticks" aria-hidden="true">
          {fig.x.ticks.map((t) => (
            <span key={t} style={{ left: `${fx(t)}%` }}>
              {t}
            </span>
          ))}
        </div>
        <span className="x-label" aria-hidden="true">
          {fig.x.label}
        </span>
      </div>
      <ul className="curve-key">
        {fig.series.map((se, i) => (
          <li key={se.label}>
            {/* design-rules: allow inline-svg (chart art, not an icon) */}
            <svg width="36" height="10" aria-hidden="true">
              <line
                className={`curve c${i}`}
                x1="0"
                x2="36"
                y1="5"
                y2="5"
                strokeDasharray={DASH[se.line]}
              />
            </svg>
            {se.label}
          </li>
        ))}
      </ul>
      <ul className="bullets small">
        {fig.claims.map((c) => (
          <li key={c.id}>
            <ClaimView claim={c} inline />
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** A scale drawn from sourced numbers, with its bands, the line that matters, and its sources. */
function ScaleFig({ fig, id }: { fig: Fig; id: string }) {
  const at = (v: number) => `${((v - fig.min) / (fig.max - fig.min)) * 100}%`;
  const ticks = [...new Set(fig.bands.flatMap((b) => [b.from, b.to]))].filter(
    (v) => v > fig.min && v < fig.max,
  );
  const said = fig.bands
    .map((b) => `${b.label} ${b.from} to ${b.to}`)
    .join(", ");
  return (
    <figure className="scale-fig" id={id}>
      <figcaption>
        <strong>{fig.title}</strong>
        {fig.notice && <span className="muted"> {fig.notice}</span>}
      </figcaption>
      <div
        className="scale"
        role="img"
        aria-label={`${fig.title}, ${fig.unit}: ${said}. ${fig.marks.map((m) => `${m.label} at ${m.at}`).join(". ")}.`}
      >
        {fig.bands.map((b) => (
          <div
            key={b.label}
            className={`band ${b.tone}`}
            style={{
              left: at(b.from),
              width: `calc(${at(b.to)} - ${at(b.from)})`,
            }}
          >
            <span>{b.label}</span>
          </div>
        ))}
        {fig.marks.map((m) => (
          <div key={m.label} className="mark" style={{ left: at(m.at) }} />
        ))}
      </div>
      <div className="scale-ticks" aria-hidden="true">
        {ticks.map((v) => (
          <span key={v} style={{ left: at(v) }}>
            {v}
          </span>
        ))}
      </div>
      {fig.marks.map((m) => (
        <p key={m.label} className="small mark-label">
          <span className="mark-key" aria-hidden="true" /> {m.label} ({m.at})
        </p>
      ))}
      <ul className="bullets small">
        {fig.claims.map((c) => (
          <li key={c.id}>
            <ClaimView claim={c} inline />
          </li>
        ))}
      </ul>
    </figure>
  );
}

/**
 * B4 inside the Notes. The book's words are already in the prose above, so the note leads with
 * what the evidence says now; opening it shows the claim checked, the rest of the evidence, and the day.
 */
function FactNote({ row, open }: { row: Row; open: boolean }) {
  const [first, ...rest] = row.now;
  return (
    <details className={`fact-note ${row.verdict}`} id={row.id} open={open}>
      <summary>
        <strong className={`fc-word ${row.verdict}`}>
          {VERDICT_NAMES[row.verdict].name}:
        </strong>{" "}
        {first && <ClaimView claim={first} inline bare />}
      </summary>
      <div className="stack-s">
        {rest.length > 0 && (
          <p className="prose">
            {rest.map((c, k) => (
              <ClaimView key={"kind" in c ? c.id : k} claim={c} inline />
            ))}
          </p>
        )}
        <p className="small muted">
          Checked {shortDay(row.checkedOn)} against the book's line: “
          {row.claim.text}”
        </p>
      </div>
    </details>
  );
}

/** Holds up, folded: one quiet line per move that opens to what each check found and its source. */
function HoldsUp({
  rows,
  focus,
}: {
  rows: Row[];
  focus?: string | null | undefined;
}) {
  if (!rows.length) return null;
  return (
    <details className="hl-fold holds" open={rows.some((r) => r.id === focus)}>
      <summary>
        {rows.length === 1
          ? "1 point checked, still holds up"
          : `${rows.length} points checked, still hold up`}
      </summary>
      <ul className="plain stack-s">
        {rows.map((r) => (
          <li key={r.id} id={r.id}>
            {r.now.map((c, k) => (
              <ClaimView key={"kind" in c ? c.id : k} claim={c} inline bare />
            ))}
          </li>
        ))}
      </ul>
    </details>
  );
}
