import { useState } from "react";
import { api } from "../api.ts";

/**
 * The Ask box (S7). In phase 1 the tutor is not connected, so it says so plainly and sends nothing
 * anywhere. Phase 2 connects it to Claude, answering only from this lesson's sources.
 */
export function Ask({ topicId, lessonId }: { topicId: string; lessonId: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    try {
      const r = await api.ask(topicId, lessonId, q.trim());
      setReply(r.status === "not-connected" ? "The tutor is not connected yet; it comes in the next phase. Your question was not sent anywhere." : r.status);
    } catch (err) {
      setReply((err as Error).message);
    }
  };
  if (!open)
    return (
      <button type="button" className="btn ask-fab" onClick={() => setOpen(true)}>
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
      <p className="muted small">Answers will use only this lesson's sources and cite them by number. If they don't cover your question, it will say so.</p>
      {reply && (
        <p className="notice" role="status">
          {reply}
        </p>
      )}
      <form className="stack-s" onSubmit={submit}>
        <label className="micro" htmlFor="ask-box">
          Your question
        </label>
        <textarea id="ask-box" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="row">
          <button type="submit" className="btn">
            Ask
          </button>
        </div>
      </form>
    </aside>
  );
}
