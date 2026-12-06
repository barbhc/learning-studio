import { createContext, useContext, useState } from "react";
import { shortDay } from "../../core/dates.ts";
import type { Block, FactVerdict } from "../../core/schemas.ts";
import { ClaimView, Claims } from "./Claim.tsx";

type Of<N extends Block["block"]> = Extract<Block, { block: N }>;

/** The moves of the chapter's argument, by id, so highlights can be placed beside them (B3). */
export const MovesContext = createContext<Map<string, { n: number; name: string }>>(new Map());

/** B2: what to watch for, the key terms, and a question to carry, read before the chapter. */
export function Primer({ block, chapter }: { block: Of<"Primer">; chapter?: { n: number; title: string } | undefined }) {
  const { watchFor, terms, carry } = block.props;
  return (
    <section className="card stack" id={block.id} aria-labelledby={`${block.id}-h`}>
      <h3 id={`${block.id}-h`}>{chapter ? `Before you read chapter ${chapter.n}: ${chapter.title}` : "Before you read"}</h3>
      <div className="stack-s">
        <p className="micro">What to watch for</p>
        <ul className="plain watch">
          {watchFor.map((w) => (
            <li key={w.claim.id} className="stack-s">
              <p className="verdict">{w.name}</p>
              <ClaimView claim={w.claim} />
            </li>
          ))}
        </ul>
      </div>
      {terms && terms.length > 0 && (
        <div className="stack-s">
          <p className="micro">Key terms</p>
          <dl className="terms">
            {terms.map((t) => (
              <div key={t.claim.id}>
                <dt>{t.term}</dt>
                <dd>
                  <ClaimView claim={t.claim} />
                </dd>
              </div>
            ))}
          </dl>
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
export function ArgumentMap({ block, pinned = false }: { block: Of<"ArgumentMap">; pinned?: boolean }) {
  const { thesis, steps, heading } = block.props;
  const [cur, setCur] = useState(0);
  if (pinned) {
    const step = steps[cur]!;
    return (
      <section className="system stack-s" data-anchor="argument" aria-label={heading ?? "The argument"}>
        <p className="micro">{heading ?? "The argument"}</p>
        <ol className="chain" aria-label="Moves of the argument, in order">
          {steps.map((s, i) => (
            <li key={s.id}>
              <button type="button" className="stop" aria-pressed={i === cur} onClick={() => setCur(i)}>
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
  for (const h of block.props.items) groups.set(h.beside, [...(groups.get(h.beside) ?? []), h]);
  const order = [...groups.keys()].sort((a, b) => (moves.get(a)?.n ?? 99) - (moves.get(b)?.n ?? 99));
  return (
    <section className="card stack" id={block.id} aria-labelledby={`${block.id}-h`}>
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

export const VERDICT_NAMES: Record<FactVerdict, { name: string; means: string }> = {
  "holds-up": { name: "Holds up", means: "still matches the evidence" },
  updated: { name: "Updated", means: "newer work has changed a number or a detail" },
  disputed: { name: "Disputed", means: "experts disagree, or one side is stated as settled" },
  interpretation: { name: "Interpretation", means: "the author's framing or judgement, worth arguing with" },
};

/** B4: each checked claim, its label, what the evidence says now, and when it was checked. */
export function FactCheck({ block }: { block: Of<"FactCheck"> }) {
  const { rows, summary, heading } = block.props;
  const used = (Object.keys(VERDICT_NAMES) as FactVerdict[]).filter((v) => rows.some((r) => r.verdict === v));
  return (
    <section className="card stack" id={block.id} aria-labelledby={`${block.id}-h`}>
      <h3 id={`${block.id}-h`}>{heading ?? "Fact check"}</h3>
      {summary && <ClaimView claim={summary} />}
      <ul className="plain verdict-key small">
        {used.map((v) => (
          <li key={v}>
            <span className={`fc ${v}`}>{VERDICT_NAMES[v].name}</span> {VERDICT_NAMES[v].means}
          </li>
        ))}
      </ul>
      <ol className="plain fact-rows">
        {rows.map((r) => (
          <li key={r.id} id={r.id} className={`fact-row ${r.verdict}`}>
            <p>
              <span className={`fc ${r.verdict}`}>{VERDICT_NAMES[r.verdict].name}</span>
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
