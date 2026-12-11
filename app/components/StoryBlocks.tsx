import { useContext, useEffect, useRef, useState } from "react";
import type { Block, Quote } from "../../core/schemas.ts";
import type { PathView, SorterView } from "../../core/view.ts";
import type { Action } from "../api.ts";
import { ClaimContext, ClaimView, Claims } from "./Claim.tsx";
import { Options } from "./Options.tsx";

type Of<N extends Block["block"]> = Extract<Block, { block: N }>;
export type Live = {
  work: Record<string, string | number>;
  picks: Record<string, number>;
  act: (a: Action) => Promise<Record<string, unknown> | undefined>;
  focus?: string | null;
};

/** A source's number, linked to the list at the foot of the page. */
export function SourceLink({ src }: { src: string }) {
  const s = useContext(ClaimContext).sources.get(src);
  if (!s) return null;
  return (
    <a className="cite" href={`#src-${s.id}`} aria-label={`Source ${s.n}: ${s.publisher}, ${s.title}`}>
      [{s.n}]
    </a>
  );
}

function QuoteView({ label, quote }: { label: string; quote: Quote }) {
  return (
    <figure className="quote-side">
      <figcaption className="micro">{label}</figcaption>
      <blockquote className="saying sm">{quote.text}</blockquote>
      <p className="small muted">
        {quote.at} <SourceLink src={quote.src} />
      </p>
    </figure>
  );
}

/** Story anchor (S3): her place on the topic's path, pinned at the top of the lesson. */
export function PathStrip({ path, heading }: { path: PathView; heading?: string | undefined }) {
  const onPath = path.filter((p) => p.onPath);
  const here = onPath.findIndex((p) => p.here);
  // A long path scrolls sideways; start with the current story in view, not the first.
  const stops = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const ol = stops.current;
    const cur = ol?.querySelector<HTMLElement>(".here");
    if (ol && cur && ol.scrollWidth > ol.clientWidth)
      ol.scrollLeft += cur.getBoundingClientRect().left - ol.getBoundingClientRect().left - (ol.clientWidth - cur.offsetWidth) / 2;
  }, [here]);
  // The beats bar pins itself just under this strip, so it needs the strip's height.
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = strip.current;
    const root = document.documentElement;
    if (!el) return;
    const set = () => root.style.setProperty("--path-strip-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--path-strip-h");
    };
  }, []);
  return (
    <nav className="path-strip" data-anchor="path" ref={strip} aria-label={heading ?? "Your place on the path"}>
      <p className="micro">
        {heading ?? "The path"}
        {here >= 0 ? ` · story ${here + 1} of ${onPath.length} written so far` : ""}
      </p>
      <ol className="path-stops" ref={stops}>
        {onPath.map((p, i) => (
          <li key={p.lessonId} className={`path-stop ${p.here ? "here" : ""} ${p.finished ? "done" : ""}`} aria-current={p.here ? "step" : undefined}>
            <span className="n">{i + 1}</span>
            <span>{p.title}</span>
            {p.finished && <span className="sr-only"> (finished)</span>}
            {!p.written && <span className="muted small"> not written yet</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The text in beats, verse by verse (Story). */
export function BeatReader({ block, live }: { block: Of<"BeatReader">; live?: Live | undefined }) {
  const { beats, textLabel, textSource } = block.props;
  const start = Math.max(0, beats.findIndex((b) => b.id === live?.focus));
  const [cur, setCur] = useState(start);
  const beat = beats[cur]!;
  const bar = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // A new beat starts at its first verse, just under the pinned bars, and its button is in view.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const b = bar.current;
    const c = card.current;
    if (!b || !c) return;
    const on = b.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on) b.scrollLeft += on.getBoundingClientRect().left - b.getBoundingClientRect().left - (b.clientWidth - on.offsetWidth) / 2;
    // Where the bar rests once pinned (a short new beat can push it up out of place for now).
    const page = c.closest<HTMLElement>(".duo-page");
    const paged = !!page && page.scrollHeight > page.clientHeight && getComputedStyle(page).overflowY !== "visible";
    const edge = paged ? page.getBoundingClientRect().top + parseFloat(getComputedStyle(page).paddingTop) : 0;
    const gap = c.getBoundingClientRect().top - (edge + parseFloat(getComputedStyle(b).top) + b.offsetHeight);
    if (gap >= 0) return;
    if (paged) page.scrollTop += gap;
    else window.scrollBy(0, gap);
  }, [cur]);
  return (
    <div className="stack" id={block.id}>
      <div className="stops beat-stops" ref={bar} role="group" aria-label={`The ${beats.length} beats`}>
        {beats.map((b, i) => (
          <button key={b.id} type="button" className="stop" aria-pressed={i === cur} onClick={() => setCur(i)}>
            <span className="n">{i + 1}</span>
            {b.name}
          </button>
        ))}
      </div>
      <div className="card stack-s" ref={card} aria-live="polite">
        <p className="micro">
          {beat.name} · {beat.range}
        </p>
        <div className="verses">
          {beat.verses.map((v) => (
            <p key={v.at}>
              <span className="vn">{v.at}</span> {v.text.replace(/^\d+:\d+\s*/, "")}
            </p>
          ))}
        </div>
        <p className="small muted">
          {textLabel} <SourceLink src={textSource} />
        </p>
        <div className="feedback">
          <ClaimView claim={beat.summary} />
        </div>
        {cur < beats.length - 1 && (
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => setCur(cur + 1)}>
              Next beat
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function Cast({ block }: { block: Of<"Cast"> }) {
  return (
    <section className="stack-s" id={block.id}>
      {block.props.heading && <h3>{block.props.heading}</h3>}
      <ul className="cast plain">
        {block.props.people.map((p) => (
          <li key={p.name} className="card stack-s">
            <p className="micro">{p.role}</p>
            <h4>{p.name}</h4>
            <ClaimView claim={p.claim} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Compare({ block }: { block: Of<"Compare"> }) {
  const { a, b, claims, heading } = block.props;
  return (
    <section className="card stack" id={block.id}>
      {heading && <h3>{heading}</h3>}
      <div className="pair">
        <QuoteView label={a.label} quote={a.quote} />
        <QuoteView label={b.label} quote={b.quote} />
      </div>
      <Claims claims={claims} />
    </section>
  );
}

/** S6: two passages in tension. She picks a reading; then each named view, none marked right. */
export function Debate({ block, live }: { block: Of<"Debate">; live?: Live | undefined }) {
  const { a, b, question, options, notes, heading } = block.props;
  const key = `debate-${block.id}`;
  const picked = live?.work[key] as number | undefined;
  return (
    <section className="card stack" id={block.id}>
      {heading && <h3>{heading}</h3>}
      <div className="pair">
        <QuoteView label={a.label} quote={a.quote} />
        <QuoteView label={b.label} quote={b.quote} />
      </div>
      <p className="verdict">{question}</p>
      <p className="muted small">Readers disagree here, and no answer is marked right. Pick your reading first.</p>
      <Options label={question} options={options} picked={picked} answer={null} onPick={(i) => void live?.act({ kind: "pick", key, choice: i })} />
      {picked !== undefined && (
        <div className="stack-s" aria-live="polite">
          <Claims claims={notes} />
        </div>
      )}
    </section>
  );
}

/** Sort each statement into a column, then see the answer and its sources. */
export function Sorter({ block, live }: { block: SorterView; live?: Live | undefined }) {
  const { columns, items, prompt, heading, note } = block.props;
  const answered = items.filter((it) => live?.work[`sort-${it.id}`] !== undefined).length;
  return (
    <section className="card stack" id={block.id}>
      {heading && <h3>{heading}</h3>}
      <p>{prompt}</p>
      <ol className="plain stack">
        {items.map((it) => {
          const key = `sort-${it.id}`;
          const picked = live?.work[key] as number | undefined;
          const answer = live?.picks[key];
          return (
            <li key={it.id} className="stack-s" id={`${block.id}-${it.id}`}>
              <p className="verdict">{it.text}</p>
              <Options label={it.text} options={columns} picked={picked} answer={answer} onPick={(i) => void live?.act({ kind: "pick", key, choice: i })} />
              {picked !== undefined && answer !== undefined && (
                <div className="stack-s" aria-live="polite">
                  <p className={`verdict ${picked === answer ? "right" : "wrong"}`}>{picked === answer ? "Yes." : `Not quite: ${columns[answer]}.`}</p>
                  <div className="feedback">
                    <Claims claims={it.notes} />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {note && answered === items.length && <ClaimView claim={note} />}
    </section>
  );
}

/** Years carry BCE or CE only on a line that reaches back before year 1. */
const yearOf = (era: boolean) => (y: number) => (y < 0 ? `${-y} BCE` : era ? `${y} CE` : `${y}`);

/** Dated spans on one line, each labelled by a claim. */
export function Timeline({ block }: { block: Of<"Timeline"> }) {
  const { from, to, rows, claims, heading } = block.props;
  const span = to - from || 1;
  const year = yearOf(from < 0);
  const pct = (y: number) => `${((y - from) / span) * 100}%`;
  return (
    <section className="card stack" id={block.id}>
      {heading && <h3>{heading}</h3>}
      <div className="timeline" role="list">
        <div className="tl-axis" aria-hidden="true">
          <span>{year(from)}</span>
          <span>{year(to)}</span>
        </div>
        {rows.map((r) => (
          <div key={r.claim.id} className="tl-row" role="listitem">
            <div className="tl-track" aria-hidden="true">
              <span className="tl-bar" style={{ left: pct(r.from), width: `max(6px, calc(${pct(r.to)} - ${pct(r.from)}))` }} />
            </div>
            <p className="micro">
              {r.from === r.to ? year(r.from) : `${year(r.from)} to ${year(r.to)}`}
            </p>
            <ClaimView claim={r.claim} />
          </div>
        ))}
      </div>
      {claims && <Claims claims={claims} />}
    </section>
  );
}

/** Ordered steps, in one or more columns side by side. */
export function Sequence({ block }: { block: Of<"Sequence"> }) {
  const { columns, heading, intro } = block.props;
  return (
    <section className="card stack" id={block.id}>
      {heading && <h3>{heading}</h3>}
      {intro && <p className="muted">{intro}</p>}
      <div className={columns.length > 1 ? "pair" : ""}>
        {columns.map((c) => (
          <div key={c.label} className="stack-s">
            <p className="micro">{c.label}</p>
            <ol className="seq">
              {c.steps.map((s) => (
                <li key={s.id}>
                  <ClaimView claim={s} />
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
