import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import type { SuggestionsPayload } from "../../core/view.ts";
import { api } from "../api.ts";
import { SuggestionCard } from "../components/Suggestions.tsx";
import { LeftPage, RightPage } from "../duo/Pages.tsx";

const TYPE: Record<string, string> = { literature: "Literature", story: "Story", mechanism: "Mechanism", skill: "Skill", chapter: "Book chapter" };
const VERDICT: Record<string, string> = { worked: "worked", mixed: "was mixed", "did-not-work": "did not work" };

/**
 * What next (G1 to G7): at most three suggestions, each with its reason, type, size and stage, and
 * her own list in full beside them. Nothing here starts a lesson or a topic.
 */
export function WhatNext() {
  const [data, setData] = useState<SuggestionsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    api.suggestions().then(
      (d) => {
        seq.current = d.seq;
        setData(d);
      },
      (e: Error) => setError(e.message),
    );
  }, []);
  // the cards keep showing what she chose; the list beside them updates
  const onDone = (p: SuggestionsPayload) => {
    seq.current = p.seq;
    setData((d) => (d ? { ...d, seq: p.seq, own: p.own } : p));
  };

  return (
    <main className="wrap paged">
      <LeftPage>
      <nav className="topbar" aria-label="What next">
        <Link to="/">Back to today</Link>
        <Link to="/topics">Topics</Link>
        <Link to="/add">Add a topic</Link>
      </nav>
      <header className="stack-s">
        <h1>What next</h1>
        <p className="lead">Up to three ideas, each with the reason it is here. Adding one puts it on your list; nothing starts by itself.</p>
      </header>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p className="muted">Loading…</p>}
      {data && (
          <section className="stack" aria-labelledby="h-sugg">
            <h2 id="h-sugg">Suggestions</h2>
            {data.suggestions.length === 0 ? (
              <p className="muted">
                Nothing to suggest right now. Finish a lesson and say how it worked, or ask a question in a lesson, and ideas will follow.
              </p>
            ) : (
              <div className="grid-3">
                {data.suggestions.map((s) => (
                  <SuggestionCard key={s.id} s={s} seq={() => seq.current} onDone={onDone} />
                ))}
              </div>
            )}
            {data.verdicts.length > 0 && (
              <p className="small muted">
                What they lean on:{" "}
                {data.verdicts.map((v, i) => (
                  <span key={v.type}>
                    {i > 0 ? "; " : ""}you said the {TYPE[v.type]} lesson {v.title} {VERDICT[v.verdict]}
                  </span>
                ))}
                .
              </p>
            )}
          </section>
      )}
      </LeftPage>
      <RightPage>
      {data && (
          <section className="stack" aria-labelledby="h-own">
            <h2 id="h-own">Your own list</h2>
            {data.own.length === 0 ? (
              <p className="muted">
                Nothing waiting. <Link to="/add">Add a topic</Link>
              </p>
            ) : (
              <ul className="card stack-s own-list" data-own>
                {data.own.map((e) => (
                  <li key={e.id}>
                    <span>{e.words}</span> <span className="small muted">· {shortDay(e.on)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="small">
              <Link to="/add">Change your list</Link>
            </p>
          </section>
      )}
      </RightPage>
    </main>
  );
}
