import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import type { TopicPayload } from "../../core/view.ts";
import { SuggestionCard } from "../components/Suggestions.tsx";
import { Placement, Plan, StageLine } from "../components/TopicPlan.tsx";
import { api, ApiError } from "../api.ts";

const STATUS: Record<string, string> = { approved: "Approved", rejected: "Rejected", proposed: "Not yet decided", lapsed: "Address changed: decide again" };

/** A1: she approves or rejects each source. A lesson opens only when every source it uses is approved. */
export function TopicPage() {
  const { topicId = "" } = useParams();
  const [data, setData] = useState<TopicPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [rejecting, setRejecting] = useState<string | null>(null);
  const load = () => api.topic(topicId).then(setData, (e: Error) => setError(e.message));
  useEffect(() => {
    void load();
  }, [topicId]);

  const decide = async (sourceId: string, status: "approved" | "rejected") => {
    if (!data) return;
    try {
      await api.decide(topicId, sourceId, data.seq, status, status === "rejected" ? reasons[sourceId] : undefined);
      setRejecting(null);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) setError((e as Error).message);
    }
    await load();
  };

  if (error)
    return (
      <main className="wrap">
        <p role="alert">{error}</p>
        <Link to="/topics">All topics</Link>
      </main>
    );
  if (!data)
    return (
      <main className="wrap">
        <p className="muted">Loading…</p>
      </main>
    );

  return (
    <main className="wrap">
      <nav className="topbar">
        <Link to="/topics">All topics</Link>
      </nav>
      <header className="stack-s">
        <p className="micro">Topic</p>
        <h1>{data.topic.title}</h1>
        <p className="lead">{data.topic.summary}</p>
        <StageLine stage={data.stage} />
      </header>
      {data.suggestions && (
        <section className="stack" aria-labelledby="h-after">
          <h2 id="h-after">You finished this topic. What next?</h2>
          {data.suggestions.length === 0 ? (
            <p className="muted">
              No ideas right now. <Link to="/add">Add a topic</Link> in your own words.
            </p>
          ) : (
            <div className="grid-3">
              {data.suggestions.map((s) => (
                <SuggestionCard key={s.id} s={s} seq={() => data.seq} onDone={(p) => setData((d) => (d ? { ...d, seq: p.seq } : d))} />
              ))}
            </div>
          )}
        </section>
      )}
      <Placement data={data} onDone={load} onError={setError} />
      <Plan data={data} onDone={load} onError={setError} />
      <section className="stack" aria-labelledby="h-sources">
        <h2 id="h-sources">Approve the sources</h2>
        <p>A lesson opens only after you approve every source it uses. Open each link and decide. If a source's address changes later, it comes back here for you to decide again.</p>
      <ol className="stack plain">
        {data.sources.map((s) => (
          <li key={s.id} className="card stack-s" data-source={s.id}>
            <div className="row spread">
              <h2 className="lead">
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.title}
                </a>
              </h2>
              <span className={`status ${s.status}`}>
                {STATUS[s.status]}
                {s.on && s.status !== "lapsed" ? `, ${shortDay(s.on)}` : ""}
              </span>
            </div>
            <p className="small">
              {s.publisher}
              {s.author ? `. ${s.author}` : ""}
              {s.published ? `. ${s.published}` : ""}. Read {shortDay(s.retrievedOn)}.
            </p>
            <p>
              <span className="micro">Used for</span> {s.usedFor}
            </p>
            {s.limits && (
              <p className="small muted">
                <span className="micro">Limits</span> {s.limits}
              </p>
            )}
            <p className="small muted">{s.url}</p>
            {s.reason && <p className="small">Your reason: {s.reason}</p>}
            {rejecting === s.id ? (
              <div className="stack-s">
                <label className="micro" htmlFor={`why-${s.id}`}>
                  Why not? (optional)
                </label>
                <textarea id={`why-${s.id}`} className="short" value={reasons[s.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [s.id]: e.target.value })} />
                <div className="row">
                  <button type="button" className="btn" onClick={() => decide(s.id, "rejected")}>
                    Reject this source
                  </button>
                  <button type="button" className="btn ghost" onClick={() => setRejecting(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="row">
                {s.status !== "approved" && (
                  <button type="button" className="btn" onClick={() => decide(s.id, "approved")} aria-label={`Approve ${s.title}`}>
                    Approve
                  </button>
                )}
                {s.status !== "rejected" && (
                  <button type="button" className="btn ghost" onClick={() => setRejecting(s.id)} aria-label={`Reject ${s.title}`}>
                    Reject
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      </section>
    </main>
  );
}
