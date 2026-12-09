import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { TopicPayload } from "../../core/view.ts";
import { SourceList } from "../components/SourceGroup.tsx";
import { SuggestionCard } from "../components/Suggestions.tsx";
import { Placement, Plan, StageLine } from "../components/TopicPlan.tsx";
import { api, ApiError } from "../api.ts";
import { LeftPage, RightPage } from "../duo/Pages.tsx";

/** A1: she approves or rejects each source. A lesson opens only when every source it uses is approved. */
export function TopicPage() {
  const { topicId = "" } = useParams();
  const [data, setData] = useState<TopicPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api.topic(topicId).then(setData, (e: Error) => setError(e.message));
  useEffect(() => {
    void load();
  }, [topicId]);

  const decide = async (sourceId: string, status: "approved" | "rejected", reason?: string) => {
    if (!data) return;
    try {
      await api.decide(topicId, sourceId, data.seq, status, reason);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) setError((e as Error).message);
    }
    await load();
  };

  const decideMany = async (ids: string[], status: "approved") => {
    if (!data) return;
    try {
      await api.decideMany(topicId, ids, data.seq, status);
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
    <main className="wrap paged">
      <LeftPage>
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
      </LeftPage>
      <RightPage>
      <section className="stack" aria-labelledby="h-sources">
        <h2 id="h-sources">Approve the sources</h2>
        <p>A lesson opens only after you approve every source it uses. Open each link and decide. If a source's address changes later, it comes back here for you to decide again.</p>
      <SourceList sources={data.sources} onDecide={decide} onDecideMany={decideMany} />
      </section>
      </RightPage>
    </main>
  );
}
