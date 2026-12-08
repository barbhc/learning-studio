import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ReviewCalendar } from "../../core/calendar.ts";
import { shortDay } from "../../core/dates.ts";
import { api } from "../api.ts";
import { LeftPage, RightPage } from "../duo/Pages.tsx";

const spotLink = (f: ReviewCalendar["flagged"][number]) =>
  `/lessons/${f.topicId}/${f.lessonId}?block=${encodeURIComponent(f.spot.block)}${f.spot.item ? `&item=${encodeURIComponent(f.spot.item)}` : ""}`;

/** R9: what comes back on which day for the next 60 days. R10: the items she keeps missing. */
export function CalendarPage() {
  const [data, setData] = useState<ReviewCalendar | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    api.calendar().then(setData, (e: Error) => setError(e.message));
  }, []);
  const busy = data?.days.filter((d) => d.count > 0) ?? [];
  const max = Math.max(1, ...busy.map((d) => d.count));
  const total = busy.reduce((n, d) => n + d.count, 0);
  const shown = all ? (data?.days ?? []) : busy;

  return (
    <main className="wrap paged">
      <LeftPage>
      <nav className="topbar" aria-label="Review calendar">
        <Link to="/">Back to today</Link>
        <Link to="/review">Review</Link>
      </nav>
      <header className="stack-s">
        <h1>Review calendar</h1>
        <p className="lead">What comes back on which day for the next 60 days.</p>
      </header>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p className="muted">Loading…</p>}
      {data && data.flagged.length > 0 && (
        <>
            <section className="stack" aria-labelledby="h-flag">
              <h2 id="h-flag">Missed three times in a row</h2>
              <p className="small muted">These keep slipping. Going back over that part of the lesson usually helps more than another try.</p>
              <ul className="stack-s flagged" data-flagged>
                {data.flagged.map((f) => (
                  <li key={`${f.topicId}/${f.itemId}`} className="card stack-s">
                    <p>{f.prompt}</p>
                    <p className="small muted">
                      {f.lessonTitle} · {f.topicTitle} · missed {f.missStreak} times in a row
                    </p>
                    <Link className="btn ghost" to={spotLink(f)}>
                      Reopen that part of the lesson
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
        </>
      )}
      </LeftPage>
      <RightPage>
      {data && (
        <>
          <section className="stack" aria-labelledby="h-days">
            <h2 id="h-days">By day</h2>
            <p className="small">
              {total === 0
                ? "Nothing comes back in the next 60 days. Finish a lesson and its items start here."
                : `${total} ${total === 1 ? "item comes" : "items come"} back over ${busy.length} ${busy.length === 1 ? "day" : "days"}.`}
              {data.overdue > 0 ? ` ${data.overdue} already waiting ${data.overdue === 1 ? "is" : "are"} counted today.` : ""}
            </p>
            {shown.length > 0 && (
              <ol className="calendar" data-calendar>
                {shown.map((d) => (
                  <li key={d.day} className={d.day === data.today ? "today" : ""} data-day={d.day}>
                    <span className="micro">{d.day === data.today ? "Today" : shortDay(d.day)}</span>
                    <span className="bar" aria-hidden="true">
                      <span style={{ width: `${(d.count / max) * 100}%` }} />
                    </span>
                    <span className="small">
                      {d.count === 0
                        ? "Nothing"
                        : `${d.count} ${d.count === 1 ? "item" : "items"}: ${d.lessons.map((l) => `${l.lessonTitle} (${l.count})`).join(", ")}`}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {total > 0 && (
              <div className="row">
                <button type="button" className="btn ghost" onClick={() => setAll((x) => !x)}>
                  {all ? "Show only days with reviews" : "Show all 60 days"}
                </button>
              </div>
            )}
          </section>
        </>
      )}
      </RightPage>
    </main>
  );
}
