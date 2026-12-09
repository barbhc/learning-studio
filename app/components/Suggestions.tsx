import { useState } from "react";
import { Link } from "react-router-dom";
import type { Suggestion } from "../../core/suggest.ts";
import type { SuggestionsPayload } from "../../core/view.ts";
import { api, ApiError } from "../api.ts";

const TYPE: Record<string, string> = { literature: "Literature", story: "Story", mechanism: "Mechanism", skill: "Skill", chapter: "Book chapter" };

/** G5: the stage, in words that never claim more than has been done. */
export const STAGE: Record<Suggestion["stage"], string> = {
  idea: "Idea only",
  "sources-found": "Sources found",
  approved: "Sources approved",
  ready: "Ready",
};

const DONE: Record<string, string> = {
  add: "Added to your list. It waits there until a plan comes back for you to check.",
  "not-now": "Hidden for two weeks.",
  "not-interested": "You won't see this one again.",
};

/** G1: the reason in one line, its type, its rough size and its stage. */
function Meta({ s }: { s: Suggestion }) {
  const parts = [
    s.type ? `${TYPE[s.type]} lesson` : "Type not chosen yet",
    s.sizeLessons ? `about ${s.sizeLessons} ${s.sizeLessons === 1 ? "lesson" : "lessons"}` : "size not known yet",
    STAGE[s.stage],
  ];
  return (
    <p className="small muted" data-meta>
      {parts.join(" · ")}
    </p>
  );
}

/**
 * One suggestion, with its three actions (G3). Adding puts it on her list, where it goes through
 * Adding a topic like any request of hers (G4). The next lesson on a path opens when it is ready.
 */
export function SuggestionCard({ s, seq, onDone }: { s: Suggestion; seq: () => number; onDone: (p: SuggestionsPayload) => void }) {
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const act = async (action: "add" | "not-now" | "not-interested") => {
    setError(null);
    try {
      const p = await api.suggest(seq(), s.id, action);
      setDone(action);
      onDone(p);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That did not save. Try again.");
    }
  };
  return (
    <article className="card stack-s" data-suggestion={s.kind} aria-labelledby={`sg-${s.id}`}>
      <h3 id={`sg-${s.id}`} className="lead">
        {s.title}
      </h3>
      <p>{s.reason}</p>
      <Meta s={s} />
      {s.kind === "next-on-path" ? (
        s.stage === "ready" && s.topicId && s.lessonId ? (
          <Link className="btn" to={`/lessons/${s.topicId}/${s.lessonId}`}>
            Open the lesson
          </Link>
        ) : (
          <p className="small">It opens here once it is written and you have approved its sources.</p>
        )
      ) : done ? (
        <p className="small" role="status">
          {DONE[done]}
        </p>
      ) : (
        <div className="row" role="group" aria-label="What to do with it">
          {s.stage === "ready" && s.topicId && s.lessonId && (
            <Link className="btn" to={`/lessons/${s.topicId}/${s.lessonId}`}>
              Open the lesson
            </Link>
          )}
          <button type="button" className={s.stage === "ready" ? "btn ghost" : "btn"} onClick={() => void act("add")}>
            Add to Up next
          </button>
          <button type="button" className="btn ghost" onClick={() => void act("not-now")}>
            Not now
          </button>
          <button type="button" className="btn ghost" onClick={() => void act("not-interested")}>
            Not interested
          </button>
        </div>
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}
