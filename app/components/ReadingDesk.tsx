import { useState } from "react";
import type { Revealed } from "../../core/view.ts";
import type { DeskView } from "../../core/view.ts";
import type { Action } from "../api.ts";
import { ClaimView, Claims } from "./Claim.tsx";
import { Options } from "./Options.tsx";

export type DeskProps = {
  block: DeskView;
  work: Record<string, string | number>;
  revealed: Revealed["relations"];
  act: (a: Action) => Promise<Record<string, unknown> | undefined>;
  /** A passage to open on, when she comes from a review item (R7). */
  focus?: string | null;
};

/**
 * The Literature anchor (S3): the passage stays on the page, pinned, while she reads it,
 * looks closely at how its lines answer each other, and weighs what it claims.
 */
export function ReadingDesk({ block, work, revealed, act, focus }: DeskProps) {
  const { passages, relations, textLabel, passageLabel, textSource } = block.props;
  const focused = focus ? passages.findIndex((p) => p.id === focus) : -1;
  const firstOpen = focused >= 0 ? focused : Math.max(0, passages.findIndex((p) => work[`weigh-${p.id}`] === undefined));
  const [cur, setCur] = useState(firstOpen);
  const p = passages[cur]!;
  const looked = work[`looked-${p.id}`] === 1;
  const rel = work[`rel-${p.id}`] as string | undefined;
  const right = revealed[p.id];
  const weigh = work[`weigh-${p.id}`] as number | undefined;
  const relKeys = Object.keys(relations);
  const [own, setOwn] = useState<Record<string, string>>({});
  const ownText = own[p.id] ?? (work[`own-${p.id}`] as string | undefined) ?? "";

  const saveOwn = () => {
    if (ownText !== (work[`own-${p.id}`] ?? "")) void act({ kind: "work", key: `own-${p.id}`, value: ownText });
  };

  return (
    <div className="stack" id={block.id}>
      <div className="stops" role="group" aria-label={`The ${passages.length} passages`}>
        {passages.map((x, i) => (
          <button
            key={x.id}
            type="button"
            className={`stop ${work[`weigh-${x.id}`] !== undefined ? "seen" : ""}`}
            aria-pressed={i === cur}
            onClick={() => {
              saveOwn();
              setCur(i);
            }}
          >
            <span className="n">{i + 1}</span>
            {x.short}
          </button>
        ))}
      </div>
      <div className="desk">
        <div className={`page ${looked ? "marked" : ""}`} data-anchor="desk" aria-live="polite">
          <p className="micro">
            {passageLabel} {p.at}
          </p>
          <blockquote className="saying">
            {p.lines.map((line, i) => (
              <p key={i}>
                {line.map((s, j) =>
                  s.m ? (
                    <span key={j} className={`mk mk-${s.m}`}>
                      {s.t}
                    </span>
                  ) : (
                    <span key={j}>{s.t}</span>
                  ),
                )}
              </p>
            ))}
          </blockquote>
          <p className="small muted">
            {textLabel}{" "}
            <a className="cite" href={`#src-${textSource}`}>
              [source]
            </a>
          </p>
        </div>

        <div className="stack">
          <div className="card stack">
            <h3>1. Read it</h3>
            <p>Say the lines aloud, slowly. Then, before any notes: what is it saying?</p>
            <textarea
              className="short"
              value={ownText}
              placeholder="In your own words (optional)"
              aria-label={`Your own words for ${passageLabel} ${p.at}`}
              onChange={(e) => setOwn({ ...own, [p.id]: e.target.value })}
              onBlur={saveOwn}
            />
            {!looked && (
              <div className="row">
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    saveOwn();
                    await act({ kind: "work", key: `looked-${p.id}`, value: 1 });
                  }}
                >
                  Look closely
                </button>
              </div>
            )}
          </div>

          {looked && (
            <div className="card stack">
              <h3>2. Look closely</h3>
              <p className="muted small">The underlined words in the passage match the notes below.</p>
              {p.looks.map((l) => (
                <ClaimView key={l.claim.id} claim={l.claim} className={`look look-${l.mark}`} />
              ))}
              <p className="verdict">How does the second line relate to the first?</p>
              <Options
                label="How the lines relate"
                options={relKeys.map((k) => relations[k]!.label)}
                picked={rel === undefined ? undefined : relKeys.indexOf(rel)}
                answer={right === undefined ? undefined : relKeys.indexOf(right)}
                onPick={(i) => void act({ kind: "relation", passageId: p.id, choice: relKeys[i]! })}
              />
              {rel !== undefined && right !== undefined && (
                <div className="stack-s" aria-live="polite">
                  <p className={`verdict ${rel === right ? "right" : "wrong"}`}>{rel === right ? "Yes." : `Not quite. ${p.hint}`}</p>
                  <div className="feedback">
                    <ClaimView claim={relations[right]!.note} />
                  </div>
                </div>
              )}
            </div>
          )}

          {rel !== undefined && (
            <div className="card stack">
              <h3>3. Weigh it</h3>
              <p className="verdict">{p.weigh.prompt}</p>
              <p className="muted small">There is no marked answer. Pick your reading, then see what supports it.</p>
              <Options
                label="Your reading"
                options={p.weigh.options}
                picked={weigh}
                answer={null}
                onPick={(i) => void act({ kind: "work", key: `weigh-${p.id}`, value: i })}
              />
              {weigh !== undefined && (
                <div className="stack">
                  <Claims claims={p.weigh.notes} />
                  {cur < passages.length - 1 ? (
                    <div className="row">
                      <button type="button" className="btn ghost" onClick={() => setCur(cur + 1)}>
                        Next passage
                      </button>
                    </div>
                  ) : (
                    <p className="verdict right">That is all {passages.length}. Now try them from memory.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
