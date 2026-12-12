import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import { titleFromFile, type AddBookPayload, type BookView } from "../../core/add-book.ts";
import { api } from "../api.ts";
import { LeftPage, RightPage } from "../duo/Pages.tsx";

const OUTPUT = { both: "Summary and course", summary: "Summary", course: "Course" } as const;
const STATUS: Record<BookView["status"], string> = {
  added: "Added. Tap Start when you're ready.",
  working: "Claude is working on it.",
  "waiting-on-you": "Waiting on you: sources to approve.",
  finished: "Done.",
  failed: "Stopped with a problem.",
  stopped: "Stopped.",
};

/**
 * Add a book (docs/add-a-book.md, K3 to K7). She drops the files in the inbox folder or names a
 * Libby book, says what she wants, and taps Start. Nothing starts until she does.
 */
export function AddBookPage() {
  const [data, setData] = useState<AddBookPayload | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [from, setFrom] = useState<"files" | "libby">("files");
  const [pick, setPick] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"nonfiction" | "fiction">("nonfiction");
  const [output, setOutput] = useState<"summary" | "course" | "both">("both");
  const [busy, setBusy] = useState(false);

  const load = () => api.booksInbox().then(setData, (e: Error) => setNotice(e.message));
  useEffect(() => {
    void load();
    const t = window.setInterval(() => void load(), 10_000); // progress written by Claude shows up as it goes
    return () => window.clearInterval(t);
  }, []);

  const run = async (f: () => Promise<AddBookPayload>, after?: () => void) => {
    setBusy(true);
    try {
      setData(await f());
      setNotice(null);
      after?.();
    } catch (e) {
      setNotice((e as Error).message);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const toggle = (name: string) => {
    const next = pick.includes(name) ? pick.filter((p) => p !== name) : [...pick, name];
    setPick(next);
    if (!title.trim() && next.length) setTitle(titleFromFile(next[0]!));
  };

  const ready = title.trim() && (from === "libby" || pick.length > 0);
  const add = () =>
    run(
      () => api.addBook({ title: title.trim(), kind, ...(kind === "nonfiction" ? { output } : {}), from, ...(from === "files" ? { pick } : {}) }),
      () => {
        setPick([]);
        setTitle("");
      },
    );

  return (
    <main className="wrap paged">
      <LeftPage>
        <nav className="topbar" aria-label="Add a book">
          <Link to="/">Back to today</Link>
          <Link to="/library">Library</Link>
          <Link to="/topics">Topics</Link>
        </nav>
        <header className="stack-s">
          <h1>Add a book</h1>
          <p className="lead">One Start turns a book into a summary, a course, or for a novel, a guide.</p>
        </header>
        <ol className="card stack-s small numbered">
          <li>Drop the book's files in iCloud Drive, in Learning Studio, inbox: an epub, PDFs, or both. Or use a Libby book.</li>
          <li>Say what it is and what you want, then add it. Nothing starts yet.</li>
          <li>Tap Start. Claude reads the whole book on this Mac, brings in your Kindle highlights, and checks its facts.</li>
          <li>A summary goes to the Books folder in your vault. A course waits for you to approve its sources, then opens here.</li>
        </ol>

        {data && !data.canAdd && (
          <p className="card notice" role="status">
            Books are added and started in the Learning Studio app on your Mac for now.
          </p>
        )}

        {data?.canAdd && (
          <form
            className="card stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready && !busy) void add();
            }}
          >
            <fieldset className="set stack-s">
              <legend className="micro">Where is the book?</legend>
              <label className="check">
                <input type="radio" name="from" checked={from === "files"} onChange={() => setFrom("files")} />
                <span>Files in my inbox</span>
              </label>
              <label className="check">
                <input type="radio" name="from" checked={from === "libby"} onChange={() => setFrom("libby")} />
                <span>A Libby book, read in the browser on this Mac</span>
              </label>
            </fieldset>

            {from === "files" && (
              <fieldset className="set stack-s" data-testid="loose">
                <legend className="micro">The book's files</legend>
                {data.loose.length === 0 ? (
                  <p className="small muted">The inbox has no book files yet. Drop them in {data.where}, then come back.</p>
                ) : (
                  data.loose.map((l) => (
                    <label key={l.name} className="check">
                      <input type="checkbox" checked={pick.includes(l.name)} onChange={() => toggle(l.name)} />
                      <span>
                        {l.name}
                        {l.kind === "folder" && <span className="small muted"> (folder: {l.files.join(", ")})</span>}
                      </span>
                    </label>
                  ))
                )}
                <p className="small muted">Pick several files when they're one book, like a full text and its graphic editions.</p>
              </fieldset>
            )}

            <div className="field">
              <label htmlFor="book-title">Title</label>
              <input id="book-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            <fieldset className="set stack-s">
              <legend className="micro">What kind of book?</legend>
              <label className="check">
                <input type="radio" name="kind" checked={kind === "nonfiction"} onChange={() => setKind("nonfiction")} />
                <span>Non-fiction</span>
              </label>
              <label className="check">
                <input type="radio" name="kind" checked={kind === "fiction"} onChange={() => setKind("fiction")} />
                <span>Fiction: a guide in Literary Companion, spoiler-safe as you read</span>
              </label>
            </fieldset>

            {kind === "nonfiction" && (
              <fieldset className="set stack-s">
                <legend className="micro">What do you want?</legend>
                {(["both", "summary", "course"] as const).map((k) => (
                  <label key={k} className="check">
                    <input type="radio" name="output" checked={output === k} onChange={() => setOutput(k)} />
                    <span>{OUTPUT[k]}</span>
                  </label>
                ))}
              </fieldset>
            )}

            <div className="row">
              <button type="submit" className="btn" disabled={!ready || busy}>
                Add the book
              </button>
            </div>
          </form>
        )}
        {notice && (
          <p className="notice" role="alert">
            {notice}
          </p>
        )}
      </LeftPage>
      <RightPage>
        <section className="stack" aria-labelledby="h-books">
          <h2 id="h-books">Your books</h2>
          {data && data.books.length === 0 && <p className="muted">None added yet.</p>}
          <ul className="stack plain">
            {data?.books.map((b) => (
              <li key={b.request.id} className="card stack-s" data-book={b.request.id}>
                <h3>{b.request.title}</h3>
                <p className="small muted">
                  {b.request.kind === "fiction" ? "Fiction guide" : OUTPUT[b.request.output ?? "both"]} · {b.request.from === "libby" ? "Libby" : `${b.request.files.length} file${b.request.files.length === 1 ? "" : "s"}`} · added{" "}
                  {shortDay(b.request.addedOn)}
                </p>
                {b.request.files.length > 1 && (
                  <div className="field">
                    <label htmlFor={`main-${b.request.id}`} className="small">
                      The full text (the others are companions)
                    </label>
                    <select
                      id={`main-${b.request.id}`}
                      value={b.request.main ?? ""}
                      disabled={b.status === "working" || busy}
                      onChange={(e) => void run(() => api.setBookMain(b.request.id, e.target.value))}
                    >
                      {b.request.files.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <p role="status" data-testid="book-status">
                  {b.status === "working" && b.progress?.step ? `Claude is working on it: ${b.progress.step}` : b.status === "added" || b.status === "failed" || b.status === "stopped" || !b.progress?.step ? STATUS[b.status] : b.progress.step}
                </p>
                {b.progress?.note && <p className="small">{b.progress.note}</p>}
                {b.run?.error && <p className="small notice">{b.run.error}</p>}
                {b.missing.length > 0 && <p className="small muted">Still downloading from iCloud: {b.missing.join(", ")}</p>}
                <div className="row">
                  {b.status === "working" ? (
                    <button type="button" className="btn ghost" disabled={busy} onClick={() => void run(() => api.bookAction(b.request.id, "stop"))}>
                      Stop
                    </button>
                  ) : (
                    b.status !== "finished" && (
                      <button type="button" className="btn" disabled={busy || b.missing.length > 0} onClick={() => void run(() => api.bookAction(b.request.id, "start"))}>
                        {b.run ? "Start again" : "Start"}
                      </button>
                    )
                  )}
                  {b.status === "waiting-on-you" && <Link to="/approvals">Approve its sources</Link>}
                  {b.progress?.topicId && <Link to={`/topics/${b.progress.topicId}`}>The course</Link>}
                  {b.progress?.guideUrl && (
                    <a href={b.progress.guideUrl} target="_blank" rel="noreferrer">
                      The guide
                    </a>
                  )}
                  {b.progress?.summary && <Link to="/library">In your Library</Link>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </RightPage>
    </main>
  );
}
