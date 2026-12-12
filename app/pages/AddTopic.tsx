import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import { api, ApiError, type InboxPayload } from "../api.ts";
import { LeftPage, RightPage } from "../duo/Pages.tsx";

const FROM: Record<string, string> = { today: "From Today", add: "Added here", ask: "Ask could not answer it", suggestion: "From a suggestion" };
const STATUS: Record<string, string> = { waiting: "On your list", planned: "Planned: check it under Topics", declined: "Taken off your list" };

/**
 * Adding a topic, her part (A1 to A6, S10). She says what she wants in her own words; nothing starts
 * here. The plan and sources come back to her on the topic's page to check and approve.
 */
export function AddTopic() {
  const [data, setData] = useState<InboxPayload | null>(null);
  const [words, setWords] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const load = () => api.inbox().then(setData, (e: Error) => setNotice(e.message));
  useEffect(() => {
    void load();
  }, []);
  const run = async (f: (seq: number) => Promise<unknown>) => {
    if (!data) return;
    try {
      await f(data.seq);
      setNotice(null);
    } catch (e) {
      setNotice(e instanceof ApiError && e.status === 409 ? "That changed in another window. The list has been reloaded." : (e as Error).message);
    }
    await load();
  };

  return (
    <main className="wrap paged">
      <LeftPage>
      <nav className="topbar" aria-label="Add a topic">
        <Link to="/">Back to today</Link>
        <Link to="/topics">Topics</Link>
        <Link to="/add-book">Add a book</Link>
      </nav>
      <header className="stack-s">
        <h1>Add a topic</h1>
        <p className="lead">Say what you want to learn, in your own words: a subject, a question, a poem, a skill.</p>
      </header>
      <ol className="card stack-s small numbered">
        <li>You say what you want. It goes on your list, and nothing starts by itself.</li>
        <li>A plan comes back: a draft path of lessons, each with its type and the reason for it.</li>
        <li>Sources come back: each with its publisher, what it will be used for, and whether it was read in full.</li>
        <li>You approve the plan and the sources, ask for changes, add a source of your own, or keep the topic in Up next.</li>
        <li>The first lesson is written from the sources you approved, and joins Today.</li>
      </ol>
      <p className="small muted">To have a plan drafted, ask Claude to work the Learning Studio list. Its plan appears under Topics for you to check.</p>

      <form
        className="card stack-s"
        onSubmit={(e) => {
          e.preventDefault();
          const w = words.trim();
          if (w) void run((seq) => api.capture(seq, w, "add")).then(() => setWords(""));
        }}
      >
        <label htmlFor="add-words" className="micro">
          What do you want to learn?
        </label>
        <textarea id="add-words" value={words} onChange={(e) => setWords(e.target.value)} />
        <div className="row">
          <button type="submit" className="btn" disabled={!words.trim()}>
            Add to my list
          </button>
        </div>
      </form>
      {notice && (
        <p className="notice" role="alert">
          {notice}
        </p>
      )}

      </LeftPage>
      <RightPage>
      {data && (
        <>
          <section className="stack" aria-labelledby="h-list">
            <h2 id="h-list">Your list</h2>
            {data.inbox.length === 0 ? (
              <p className="muted">Nothing on it yet.</p>
            ) : (
              <ul className="stack plain">
                {[...data.inbox].reverse().map((e) => (
                  <li key={e.id} className="card stack-s" data-inbox={e.id}>
                    <p className="saying sm">{e.words}</p>
                    <p className="small muted">
                      {FROM[e.from]} · {shortDay(e.on)} · {STATUS[e.status]}
                    </p>
                    {e.status !== "planned" && (
                      <div className="row">
                        <button type="button" className="btn ghost" onClick={() => run((seq) => api.setInbox(seq, e.id, e.status === "declined" ? "waiting" : "declined"))}>
                          {e.status === "declined" ? "Put it back" : "Take it off my list"}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="stack" aria-labelledby="h-asked">
            <h2 id="h-asked">Questions Ask could not answer</h2>
            <p className="small muted">A lesson's sources did not cover these. Any of them could become a topic of its own.</p>
            {data.unanswered.length === 0 ? (
              <p className="muted">None so far.</p>
            ) : (
              <ul className="stack plain">
                {data.unanswered.map((q) => (
                  <li key={`${q.lessonId}/${q.question}`} className="card stack-s" data-asked>
                    <p className="saying sm">{q.question}</p>
                    <p className="small muted">
                      Asked in {q.lessonTitle} ({q.topicTitle}) · {shortDay(q.on)}
                    </p>
                    <div className="row">
                      <button type="button" className="btn ghost" onClick={() => run((seq) => api.capture(seq, q.question, "ask", q.lessonId))}>
                        Add to my list
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      </RightPage>
    </main>
  );
}
