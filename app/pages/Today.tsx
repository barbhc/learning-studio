import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import type { QueueItem, TodayPlan } from "../../core/queue.ts";
import { api } from "../api.ts";
import { LeftPage, RightPage } from "../duo/Pages.tsx";

const STEP_NAMES: Record<string, string> = { guess: "Guess", learn: "Learn", explore: "Read closely", rebuild: "Rebuild", quiz: "Quiz", explain: "Explain", record: "Save" };
const WEEKDAY = (d: string) => shortDay(d).slice(0, 3);

function Item({ item, onLesson }: { item: QueueItem; onLesson?: (a: "skip" | "swap") => void }) {
  switch (item.kind) {
    case "review":
      return (
        <li className="card queue-item" data-kind="review">
          <div className="stack-s">
            <p className="micro">Review</p>
            <h3>
              {item.count} item{item.count === 1 ? "" : "s"} from your finished lessons
            </h3>
            {item.moreWaiting > 0 && <p className="small muted">{item.moreWaiting} more wait for tomorrow, oldest first.</p>}
          </div>
          <div className="row">
            <span className="mins">about {item.minutes} min</span>
            <Link className="btn" to="/review">
              Start review
            </Link>
          </div>
        </li>
      );
    case "lesson":
      return (
        <li className="card queue-item" data-kind="lesson">
          <div className="stack-s">
            <p className="micro">
              {item.optional ? "A second lesson, if you have time" : "Lesson"} · {item.topicTitle}
            </p>
            <h3>{item.title}</h3>
            {item.doneToday && <p className="small verdict right">Finished today. Its items come back in two days.</p>}
          </div>
          {!item.doneToday && (
            <div className="stack-s">
              <div className="row">
                <span className="mins">about {item.minutes} min</span>
                <Link className={item.optional ? "btn ghost" : "btn"} to={`/lessons/${item.topicId}/${item.lessonId}`}>
                  {item.resumeAt ? `Continue at ${STEP_NAMES[item.resumeAt] ?? item.resumeAt}` : "Start lesson"}
                </Link>
              </div>
              {!item.optional && onLesson && (
                <div className="row">
                  {item.alternative && (
                    <button type="button" className="btn ghost" onClick={() => onLesson("swap")}>
                      Swap for {item.alternative.title}
                    </button>
                  )}
                  <button type="button" className="btn ghost" onClick={() => onLesson("skip")}>
                    Skip for today
                  </button>
                </div>
              )}
            </div>
          )}
        </li>
      );
    case "waiting":
      return (
        <li className="card queue-item" data-kind="waiting">
          <div className="stack-s">
            <p className="micro">Waiting on you · {item.topicTitle}</p>
            <h3>
              Approve {item.count} source{item.count === 1 ? "" : "s"}
            </h3>
            <p className="small muted">A lesson is written and opens once you approve the sources it uses.</p>
          </div>
          <div className="row">
            <span className="mins">about {item.minutes} min</span>
            <Link className="btn ghost" to={`/topics/${item.topicId}`}>
              Review sources
            </Link>
          </div>
        </li>
      );
  }
}

/** Today (T1, T2): an ordered queue with minutes for each item and for the day. */
export function Today() {
  const [data, setData] = useState<{ seq: number; notes: string[]; trying?: string; plan: TodayPlan; approvals: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capture, setCapture] = useState("");
  const [captured, setCaptured] = useState<string | null>(null);
  const load = () => api.today().then(setData, (e: Error) => setError(e.message));
  useEffect(() => {
    void load();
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
  const { plan } = data;

  const changeLesson = async (a: "skip" | "swap" | "undo") => {
    try {
      await api.todayLesson(data.seq, a);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const words = capture.trim();
    if (!words) return;
    try {
      await api.capture(data.seq, words);
      setCaptured(words);
      setCapture("");
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <main className="wrap paged today">
      <LeftPage>
      <nav className="topbar" aria-label="Main">
        <p className="micro">Learning Studio</p>
        <div className="row">
          <Link to="/topics">Topics</Link>
          <Link to="/library">Library</Link>
          <Link to="/approvals">{data.approvals ? `Approvals (${data.approvals})` : "Approvals"}</Link>
          <Link to="/next">What next</Link>
          <Link to="/add">Add a topic</Link>
          <Link to="/settings">Settings</Link>
        </div>
      </nav>
      {data.trying && (
        <p className="notice" role="status">
          Trying {shortDay(data.trying)} as today, on a copy of your record. Nothing here changes your real record.
        </p>
      )}
      <header className="stack-s">
        <p className="micro">{shortDay(plan.date)}</p>
        <h1>Today</h1>
        <p className="lead">
          About {plan.totalMinutes} minutes of a {plan.budgetMinutes}-minute day.
          {plan.overBudget ? " That is over your budget; do what fits and the rest waits." : ""}
        </p>
      </header>
      {data.approvals > 0 && (
        <div className="card notice row spread" data-approvals>
          <p>
            {data.approvals} {data.approvals === 1 ? "plan or source waits" : "plans and sources wait"} on your approval, across your topics.
          </p>
          <Link className="btn" to="/approvals">
            Review them
          </Link>
        </div>
      )}
      {data.notes.length > 0 && (
        <div className="card notice stack-s" role="status">
          {data.notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
          <div className="row">
            <button type="button" className="btn ghost" onClick={async () => (await api.dismissNotes(data.seq), await load())}>
              Got it
            </button>
          </div>
        </div>
      )}
        <section aria-labelledby="h-queue" className="stack queue-part">
          <h2 id="h-queue">In order</h2>
          {plan.items.length ? (
            <ol className="queue">
              {plan.items.map((it, i) => (
                <Item key={i} item={it} onLesson={changeLesson} />
              ))}
            </ol>
          ) : (
            <p className="card">Nothing is due and no lesson is ready. New lessons appear here once they are written and you have approved their sources.</p>
          )}
          {plan.nothingDue && plan.items.length > 0 && <p className="muted">Nothing to learn or review today beyond what is waiting on you.</p>}
          {plan.lessonChanged && (
            <div className="row">
              <span className="muted small">You changed today's lesson.</span>
              <button type="button" className="btn ghost" onClick={() => changeLesson("undo")}>
                Undo
              </button>
            </div>
          )}
        </section>
      </LeftPage>
      <RightPage>
        <aside className="stack week-part" aria-label="Your week">
          <section className="card stack-s" aria-labelledby="h-week">
            <h2 id="h-week" className="lead">
              This week
            </h2>
            <ul className="week">
              {plan.week.map((d) => (
                <li key={d.date}>
                  <span className={`day ${d.learned ? "learned" : ""}`} aria-hidden="true" />
                  <span>{WEEKDAY(d.date)}</span>
                  <span className="sr-only">{d.learned ? "learned" : "no learning"}</span>
                </li>
              ))}
            </ul>
            <p className="small muted">
              You learned on {plan.week.filter((d) => d.learned).length} of the last 7 days.
            </p>
          </section>
          <section className="card stack-s" aria-labelledby="h-next">
            <h2 id="h-next" className="lead">
              Next reviews
            </h2>
            {plan.upcoming.length ? (
              <ul className="plain stack-s">
                {plan.upcoming.map((u) => (
                  <li key={u.date} className="row spread">
                    <span>{shortDay(u.date)}</span>
                    <span className="mins">
                      {u.count} item{u.count === 1 ? "" : "s"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">
                {plan.items.some((i) => i.kind === "review") ? "Nothing scheduled after today yet." : "None scheduled yet. Finishing a lesson puts its items here."}
              </p>
            )}
          </section>
          <form className="card stack-s" onSubmit={save} aria-labelledby="h-capture">
            <h2 id="h-capture" className="lead">
              Something to learn?
            </h2>
            <label className="small muted" htmlFor="capture">
              Type a topic or a question. It goes to your list and nothing starts on its own.
            </label>
            <input id="capture" type="text" value={capture} onChange={(e) => setCapture(e.target.value)} />
            <div className="row">
              <button type="submit" className="btn ghost" disabled={!capture.trim()}>
                Add to my list
              </button>
              {plan.inboxWaiting > 0 && <Link className="small" to="/add">{plan.inboxWaiting} on your list</Link>}
            </div>
            {captured && (
              <p className="small" role="status">
                Added: “{captured}”
              </p>
            )}
          </form>
        </aside>
      </RightPage>
    </main>
  );
}
