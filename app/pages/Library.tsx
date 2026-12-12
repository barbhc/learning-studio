import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import type { LibraryBook, LibraryPayload } from "../../core/view.ts";
import { booksFolderControl } from "../books-folder.ts";
import { api } from "../api.ts";
import { LeftPage, PageIndex, RightPage } from "../duo/Pages.tsx";
import { useDuoPose } from "../duo/useDuoPose.ts";

/** V1: her book summaries from the vault's Books folder, grouped by where she is with each. */
type Shelf = "reading" | "to-read" | "done" | "other";
const SHELVES: { id: Shelf; title: string }[] = [
  { id: "reading", title: "Reading now" },
  { id: "to-read", title: "To read" },
  { id: "done", title: "Finished" },
  { id: "other", title: "Summaries" },
];

export function shelfOf(b: LibraryBook): Shelf {
  if (b.status === "done") return "done";
  if (b.status === "reading" || b.place) return "reading";
  if (b.status === "to-read") return "to-read";
  return "other";
}

function BookCard({ b }: { b: LibraryBook }) {
  const read = b.place?.read?.length ?? 0;
  return (
    <li className="card stack-s book-card">
      <h3>{b.title}</h3>
      <p className="small muted">
        {[b.author, b.summarized ? `summarized ${shortDay(b.summarized)}` : undefined, b.chapters ? `${b.chapters} parts` : undefined].filter(Boolean).join(" · ")}
      </p>
      {b.coreArgument && <p>{b.coreArgument}</p>}
      <div className="row spread">
        <span className="small muted">{read ? `${read} marked read` : b.place ? `Last opened ${shortDay(b.place.opened)}` : "Not opened yet"}</span>
        <Link className="btn" to={`/library/${b.id}`}>
          {b.at ? `Continue at ${b.at}` : b.place ? "Continue" : "Open"}
        </Link>
      </div>
    </li>
  );
}

export function LibraryPage() {
  const pose = useDuoPose();
  const [data, setData] = useState<LibraryPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState<string | null>(null);
  const folder = booksFolderControl();
  const [picking, setPicking] = useState(false);
  const load = async () => {
    await folder?.refresh();
    return api.library().then(setData, (e: Error) => setError(e.message));
  };
  useEffect(() => {
    void load();
  }, []);
  const choose = async () => {
    setPicking(true);
    try {
      if (await folder!.pick()) await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPicking(false);
    }
  };

  const topics = useMemo(() => [...new Set((data?.books ?? []).flatMap((b) => b.topics))].sort(), [data]);
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase();
    return (data?.books ?? []).filter(
      (b) => (!topic || b.topics.includes(topic)) && (!words || `${b.title} ${b.author ?? ""} ${b.coreArgument ?? ""}`.toLowerCase().includes(words)),
    );
  }, [data, q, topic]);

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

  const groups = SHELVES.map((s) => ({ ...s, books: shown.filter((b) => shelfOf(b) === s.id) })).filter((g) => g.books.length);

  return (
    <main className="wrap paged">
      <LeftPage>
        <nav className="topbar" aria-label="Library">
          <Link to="/">Back to today</Link>
          <Link to="/topics">Topics</Link>
          <Link to="/add-book">Add a book</Link>
        </nav>
        <header className="stack-s">
          <p className="micro">Learning Studio · {shortDay(data.today)}</p>
          <h1>Library</h1>
          <p className="lead">Your book summaries, from the Books folder in your Obsidian vault. Read here; they stay in the vault.</p>
        </header>
        {!data.found && !folder && (
          <div className="card notice stack-s" role="status">
            <p>I can't find your Books folder, so there's nothing to show yet.</p>
            <p className="small muted">Looked in {data.where || "no folder on this device"}.</p>
          </div>
        )}
        {!data.found && folder && (
          <div className="card notice stack-s" role="status">
            <p>Choose your vault's Books folder once, and the Library reads it from then on. Nothing in the vault is changed.</p>
            <p className="small muted">In the picker: iCloud Drive, then Obsidian, then Obsidian Vault, then Books. Tap Open.</p>
            <button type="button" className="btn" onClick={() => void choose()} disabled={picking}>
              {picking ? "Opening Files…" : "Choose the Books folder"}
            </button>
          </div>
        )}
        {data.found && data.books.length > 0 && (
          <div className="stack-s">
            <div className="field">
              <label htmlFor="lib-search">Find a book</label>
              <input id="lib-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, author or idea" />
            </div>
            {topics.length > 1 && (
              <div className="row wrap-row" role="group" aria-label="Topics">
                <button type="button" className="chip" aria-pressed={topic === null} onClick={() => setTopic(null)}>
                  All
                </button>
                {topics.map((t) => (
                  <button key={t} type="button" className="chip" aria-pressed={topic === t} onClick={() => setTopic(topic === t ? null : t)}>
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {pose === "open" && <PageIndex label="Shelves" items={groups.map((g) => ({ id: `shelf-${g.id}`, title: g.title, note: `${g.books.length}` }))} />}
      </LeftPage>
      <RightPage>
        {data.found && data.books.length === 0 && <p className="muted">No book summaries in the Books folder yet.</p>}
        {data.found && folder && (
          <p className="small muted">
            Reading {data.where}.{" "}
            <button type="button" className="link-btn small" onClick={() => void choose()} disabled={picking}>
              Choose another folder
            </button>
          </p>
        )}
        {data.books.length > 0 && shown.length === 0 && <p className="muted">No summary matches that.</p>}
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`shelf-${g.id}`} className="stack">
            <h2 id={`shelf-${g.id}`} tabIndex={-1}>
              {g.title}
            </h2>
            <ul className="plain stack">
              {g.books.map((b) => (
                <BookCard key={b.id} b={b} />
              ))}
            </ul>
          </section>
        ))}
      </RightPage>
    </main>
  );
}
