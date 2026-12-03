import { useState } from "react";
import type { Block } from "../../core/schemas.ts";
import type { WhatIfView } from "../../core/view.ts";
import { ClaimView, Claims } from "./Claim.tsx";
import { INTERACTIVE_DRAWINGS } from "./interactives/index.tsx";
import { Options } from "./Options.tsx";
import type { Live } from "./StoryBlocks.tsx";

type Of<N extends Block["block"]> = Extract<Block, { block: N }>;

/**
 * Mechanism anchor (S3): the system as a chain of named parts, pinned above the work. Picking a
 * part shows what it does.
 */
export function SystemPicture({ block, live }: { block: Of<"SystemPicture">; live?: Live | undefined }) {
  const { parts, heading } = block.props;
  const start = Math.max(0, parts.findIndex((p) => p.id === live?.focus));
  const [cur, setCur] = useState(start);
  const part = parts[cur]!;
  return (
    <section className="system stack-s" id={block.id} data-anchor="system" aria-label={heading ?? "The system"}>
      <p className="micro">{heading ?? "The system"}</p>
      <ol className="chain" aria-label="Parts, in the order the flow meets them">
        {parts.map((p, i) => (
          <li key={p.id}>
            <button type="button" className="stop" aria-pressed={i === cur} onClick={() => setCur(i)}>
              <span className="n">{i + 1}</span>
              {p.name}
            </button>
          </li>
        ))}
      </ol>
      <div className="system-note" aria-live="polite">
        <ClaimView claim={part.claim} />
      </div>
    </section>
  );
}

/** A registered interactive: it draws the state she picks; the claims say what it means. */
export function WorkingModel({ block }: { block: Of<"WorkingModel"> }) {
  const { controls, heading, after, interactive } = block.props;
  const [state, setState] = useState<Record<string, string>>(() => Object.fromEntries(controls.map((c) => [c.id, c.states[Math.floor(c.states.length / 2)]!.id])));
  const Drawing = INTERACTIVE_DRAWINGS[interactive];
  return (
    <section className="card stack" id={block.id}>
      {heading && <h3>{heading}</h3>}
      {Drawing && <Drawing state={state} />}
      {controls.map((c) => {
        const st = c.states.find((x) => x.id === state[c.id])!;
        return (
          <div key={c.id} className="stack-s">
            <p className="verdict">{c.label}</p>
            <div className="stops" role="group" aria-label={c.label}>
              {c.states.map((x) => (
                <button key={x.id} type="button" className="stop" aria-pressed={x.id === st.id} onClick={() => setState({ ...state, [c.id]: x.id })}>
                  {x.label}
                </button>
              ))}
            </div>
            <div className={`feedback tone-${st.tone}`} aria-live="polite">
              <p className={`micro tone-${st.tone}`}>{st.label}</p>
              <Claims claims={st.claims} />
            </div>
          </div>
        );
      })}
      {after && <Claims claims={after} />}
    </section>
  );
}

/** Change one thing, pick the consequence, see the reason. */
export function WhatIf({ block, live }: { block: WhatIfView; live?: Live | undefined }) {
  const key = `whatif-${block.id}`;
  const picked = live?.work[key] as number | undefined;
  const answer = live?.picks[key];
  return (
    <section className="card stack" id={block.id}>
      <p className="micro">What if</p>
      <p className="verdict">{block.props.prompt}</p>
      <Options label={block.props.prompt} options={block.props.options} picked={picked} answer={answer} onPick={(i) => void live?.act({ kind: "pick", key, choice: i })} />
      {picked !== undefined && answer !== undefined && (
        <div className="stack-s" aria-live="polite">
          <p className={`verdict ${picked === answer ? "right" : "wrong"}`}>{picked === answer ? "Yes." : "Not quite."}</p>
          <div className="feedback">
            <Claims claims={block.props.reason} />
          </div>
        </div>
      )}
    </section>
  );
}

/** A few figures set large, each the words of a claim. */
export function Facts({ block }: { block: Of<"Facts"> }) {
  const { facts, heading, note } = block.props;
  return (
    <section className="stack-s" id={block.id}>
      {heading && <h3>{heading}</h3>}
      <ul className="facts plain">
        {facts.map((f) => (
          <li key={f.claim.id} className="card stack-s">
            <p className="big" aria-hidden="true">
              {f.big}
            </p>
            <ClaimView claim={f.claim} />
          </li>
        ))}
      </ul>
      {note && <ClaimView claim={note} />}
    </section>
  );
}
