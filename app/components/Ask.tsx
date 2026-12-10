import { useState } from "react";
import { api, type AskResult } from "../api.ts";

type Turn = { q: string; r: AskResult | { status: "error"; message: string } };

const LINES: Record<string, string> = {
  "not-covered": "This lesson's sources don't cover that. Your question is saved, so it can become a topic later.",
  unavailable: "Ask is unavailable right now. The lesson carries on without it.",
  "not-connected": "Ask is not connected on this Mac. Run npm install, then restart the app.",
};

/**
 * The Ask box (S7). Answers come only from this lesson's material: each part shows the passage it
 * rests on and its numbered source, and a part whose passage is not found in the notes is never shown.
 */
export function Ask({ topicId, lessonId, onSeq }: { topicId: string; lessonId: string; onSeq?: (seq: number) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = q.trim();
    if (!question || busy) return;
    setBusy(true);
    try {
      const r = await api.ask(topicId, lessonId, question);
      if (r.seq !== undefined) onSeq?.(r.seq);
      setTurns((t) => [...t, { q: question, r }]);
      setQ("");
    } catch (err) {
      setTurns((t) => [...t, { q: question, r: { status: "error", message: (err as Error).message } }]);
    } finally {
      setBusy(false);
    }
  };
  if (!open)
    return (
      <button type="button" className="btn ghost ask-open" onClick={() => setOpen(true)}>
        Ask a question
      </button>
    );
  return (
    <aside className="ask" aria-labelledby="ask-h">
      <div className="row spread">
        <h3 id="ask-h">Ask about this lesson</h3>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      <p className="muted small">Claude answers from this lesson's sources only. Each part shows the passage it rests on; check it before you rely on the answer.</p>
      <div className="stack" aria-live="polite">
        {turns.map((t, i) => (
          <div className="stack-s" key={i}>
            <p className="verdict">{t.q}</p>
            {t.r.status === "answered" && t.r.parts ? (
              <div className="stack-s">
                <p className="micro">Claude's answer from this lesson's sources</p>
                {t.r.parts.map((p, j) => (
                  <div className="ask-part" key={j}>
                    <p>{p.text}</p>
                    <blockquote className="small muted">
                      “{p.quote}”{" "}
                      <a className="cite" href={`#src-${p.sourceId}`}>
                        [{p.n ?? p.sourceId}]
                      </a>
                    </blockquote>
                  </div>
                ))}
              </div>
            ) : (
              <p className="notice">{"message" in t.r ? t.r.message : LINES[t.r.status]}</p>
            )}
          </div>
        ))}
        {busy && <p className="muted">Reading the sources…</p>}
      </div>
      <form className="stack-s" onSubmit={submit}>
        <label className="micro" htmlFor="ask-box">
          Your question
        </label>
        <textarea id="ask-box" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="row">
          <button type="submit" className="btn" disabled={busy || !q.trim()}>
            Ask
          </button>
        </div>
      </form>
    </aside>
  );
}
