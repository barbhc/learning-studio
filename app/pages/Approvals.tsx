import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Approvals, PendingTopic } from "../../core/approvals.ts";
import { SourceList } from "../components/SourceGroup.tsx";
import { api, ApiError } from "../api.ts";
import { LeftPage, RightPage, PageIndex } from "../duo/Pages.tsx";
import { useDuoPose } from "../duo/useDuoPose.ts";

const TYPE_NAMES: Record<string, string> = { mechanism: "Mechanism", story: "Story", literature: "Literature", skill: "Skill", chapter: "Book chapter" };

/** A10: the plan of one topic, shown in brief, with the one action that matters here. */
function PlanCard({ t, onAccept }: { t: PendingTopic; onAccept: () => Promise<void> }) {
  const plan = t.plan!;
  const main = plan.path.filter((l) => l.onPath);
  const deep = plan.path.filter((l) => !l.onPath);
  const minutes = main.reduce((n, l) => n + l.minutes, 0);
  return (
    <div className="card stack-s" data-plan={t.id}>
      <div className="row spread">
        <h3 className="lead">The plan</h3>
        <span className="status lapsed">{plan.changed ? "Changed: decide again" : "Not yet accepted"}</span>
      </div>
      <p className="small">
        {main.length} {main.length === 1 ? "lesson" : "lessons"}, about {minutes} minutes in all
        {deep.length ? `, and ${deep.length} deep ${deep.length === 1 ? "dive" : "dives"} off the path` : ""}.
      </p>
      <ol className="stack-s">
        {main.map((l) => (
          <li key={l.lessonId}>
            {l.title}{" "}
            <span className="small muted">
              {TYPE_NAMES[l.type]}, {l.minutes} min
            </span>
          </li>
        ))}
      </ol>
      {deep.length > 0 && (
        <p className="small">
          <span className="micro">Deep dives</span> {deep.map((l) => l.title).join(", ")}
        </p>
      )}
      <div className="row">
        <button type="button" className="btn" onClick={() => void onAccept()} aria-label={`Accept the ${t.title} plan`}>
          Accept this plan
        </button>
        <Link className="btn ghost" to={`/topics/${t.id}`}>
          Ask for a change
        </Link>
      </div>
    </div>
  );
}

/**
 * A10: everything waiting on her approval, across all topics, in one place. Approving here is the
 * same as on each topic page: the same record, the same checks.
 */
export function ApprovalsPage() {
  const pose = useDuoPose();
  const [data, setData] = useState<({ seq: number } & Approvals) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api.approvals().then(setData, (e: Error) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);

  const run = async (f: (seq: number) => Promise<unknown>) => {
    if (!data) return;
    setError(null);
    try {
      await f(data.seq);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) setError((e as Error).message);
    }
    await load();
  };

  return (
    <main className="wrap paged">
      <LeftPage>
      <nav className="topbar">
        <Link to="/">Today</Link>
      </nav>
      <header className="stack-s">
        <p className="micro">Waiting on you</p>
        <h1>Approvals</h1>
        <p className="lead">
          Every plan and source waiting for your decision, from all your topics. A lesson opens once you have accepted its plan and approved every source it uses.
        </p>
      </header>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {pose === "open" && data && (
        <PageIndex
          label="Topics waiting"
          items={data.topics.map((t) => ({ id: `ap-${t.id}`, title: t.title, note: [t.plan ? "plan" : "", t.sources.length ? `${t.sources.length} source${t.sources.length === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ") }))}
        />
      )}
      </LeftPage>
      <RightPage>
      {!data ? (
        <p className="muted">Loading…</p>
      ) : data.count === 0 ? (
        <p className="card" data-empty>
          Nothing is waiting on you. New plans and sources appear here as they are proposed.
        </p>
      ) : (
        data.topics.map((t) => (
          <section key={t.id} className="stack" aria-labelledby={`ap-${t.id}`} data-topic={t.id}>
            <div className="row spread">
              <h2 id={`ap-${t.id}`}>{t.title}</h2>
              <Link to={`/topics/${t.id}`}>Open the topic</Link>
            </div>
            {t.plan && <PlanCard t={t} onAccept={() => run((seq) => api.acceptPlan(seq, t.id, t.plan!.planRev))} />}
            {t.sources.length > 0 && (
              <>
                <p className="small muted">
                  {t.sources.length} {t.sources.length === 1 ? "source" : "sources"} to decide. Sources from the same site are grouped, so one tap approves them all. Open the links before you approve.
                </p>
                <SourceList
                  sources={t.sources}
                  onDecide={(id, status, reason) => run((seq) => api.decide(t.id, id, seq, status, reason))}
                  onDecideMany={(ids, status) => run((seq) => api.decideMany(t.id, ids, seq, status))}
                />
              </>
            )}
          </section>
        ))
      )}
      </RightPage>
    </main>
  );
}
