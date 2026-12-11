import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import type { HomePayload, LessonSummary } from "../../core/view.ts";
import { api } from "../api.ts";
import { LeftPage, RightPage, PageIndex } from "../duo/Pages.tsx";
import { useDuoPose } from "../duo/useDuoPose.ts";

const STEP_NAMES: Record<string, string> = { guess: "Guess", learn: "Learn", explore: "Read closely", rebuild: "Rebuild", quiz: "Quiz", explain: "Explain", record: "Save" };

function LessonRow({ l }: { l: LessonSummary }) {
  const a = l.availability;
  let action: React.ReactNode;
  if (l.finishedOn) action = <span className="status approved">Finished {shortDay(l.finishedOn)}</span>;
  else if (a.ok)
    action = (
      <Link className="btn" to={`/lessons/${l.topicId}/${l.lessonId}`}>
        {l.step ? `Continue at ${STEP_NAMES[l.step] ?? l.step}` : "Start"}
      </Link>
    );
  else if (a.reason === "sources")
    action = (
      <Link className="btn ghost" to={`/topics/${l.topicId}`}>
        Approve {a.waiting.length} source{a.waiting.length === 1 ? "" : "s"} to open
      </Link>
    );
  else if (a.reason === "plan") action = <span className="status">Waiting on the plan</span>;
  else action = <span className="status">Not written yet</span>;
  return (
    <li className="lesson-row card">
      <div className="stack-s">
        <h3>{l.title}</h3>
        <p className="small muted">
          {l.type[0]!.toUpperCase() + l.type.slice(1)} lesson, about {l.minutes} minutes
        </p>
      </div>
      {action}
    </li>
  );
}

const PLACE: Record<string, string> = { active: "Active", "up-next": "Up next", paused: "Paused", done: "Finished", declined: "Not interested" };
const STAGE: Record<string, string> = {
  failed: "the last attempt stopped; see the topic",
  plan: "check the plan",
  sources: "approve the sources",
  writing: "the first lesson is next to be written",
  "new-source": "a new source waits on you",
  ready: "ready",
};

export function Home() {
  const pose = useDuoPose();
  const [data, setData] = useState<HomePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.home().then(setData, (e: Error) => setError(e.message));
  }, []);

  if (error)
    return (
      <main className="wrap">
        <p role="alert">{error}</p>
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
      <nav className="topbar" aria-label="Main">
        <Link to="/">Back to today</Link>
        <Link to="/library">Library</Link>
        <Link to="/next">What next</Link>
        <Link to="/add">Add a topic</Link>
        <Link to="/settings">Settings</Link>
      </nav>
      <header className="stack-s">
        <p className="micro">Learning Studio · {shortDay(data.today)}</p>
        <h1>Your lessons</h1>
      </header>
      {data.notes.length > 0 && (
        <div className="card notice stack-s" role="status">
          {data.notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
          <div className="row">
            <button type="button" className="btn ghost" onClick={async () => setData({ ...data, ...(await api.dismissNotes(data.seq)), notes: [] })}>
              Got it
            </button>
          </div>
        </div>
      )}
      {pose === "open" && <PageIndex label="Your topics" items={data.topics.map((t) => ({ id: `h-${t.id}`, title: t.title, note: STAGE[t.stage.stage] }))} />}
      </LeftPage>
      <RightPage>
      {data.topics.map((t) => (
        <section key={t.id} aria-labelledby={`h-${t.id}`}>
          <div className="row spread">
            <div className="stack-s">
              <h2 id={`h-${t.id}`}>{t.title}</h2>
              <p className="muted">{t.summary}</p>
              <p className="small" data-stage={t.stage.stage}>
                {PLACE[t.placement]} · {STAGE[t.stage.stage]}
              </p>
            </div>
            <Link className="btn ghost" to={`/topics/${t.id}`}>
              {t.sourcesWaiting ? `${t.sourcesWaiting} source${t.sourcesWaiting === 1 ? "" : "s"} to review` : "Plan and sources"}
            </Link>
          </div>
          <ul className="stack plain">
            {t.lessons.map((l) => (
              <LessonRow key={l.lessonId} l={l} />
            ))}
          </ul>
        </section>
      ))}
      </RightPage>
    </main>
  );
}
