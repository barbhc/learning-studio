import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import type { Place, Section } from "../../core/library.ts";
import type { BookPayload } from "../../core/view.ts";
import { api } from "../api.ts";
import { Blocks } from "../components/Markdown.tsx";
import { LeftPage, RightPage, showOnRight } from "../duo/Pages.tsx";
import { useDuoPose } from "../duo/useDuoPose.ts";

const isChapters = (s: Section) => /chapter/i.test(s.title);
const isInsights = (s: Section) => /candidate insights|key takeaways/i.test(s.title);

/**
 * V3, V4: one summary, to read. "Start here" and the overview are open; each theme and chapter
 * is folded so a long book reads short. Opening a part remembers it as where she stopped, and
 * she can mark a chapter read. Both are kept in her record; the vault is only read.
 */
export function BookSummaryPage() {
  const { bookId = "" } = useParams();
  const pose = useDuoPose();
  const [data, setData] = useState<BookPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const seq = useRef(0);
  const [place, setPlace] = useState<Place | undefined>();

  useEffect(() => {
    api.book(bookId).then((d) => {
      seq.current = d.seq;
      setData(d);
      setPlace(d.place);
      if (d.place?.section) setOpen(new Set([d.place.section]));
    }, (e: Error) => setError(e.message));
  }, [bookId]);

  // Back where she stopped, once the page is drawn.
  useEffect(() => {
    const at = data?.place?.section;
    if (!at) return;
    requestAnimationFrame(() => {
      const el = document.getElementById(at);
      if (!el) return;
      if (pose === "open") showOnRight(at);
      else el.scrollIntoView({ block: "start" });
    });
  }, [data, pose]);

  const save = async (at: { section?: string; read?: { part: string; done: boolean } }) => {
    try {
      const r = await api.bookPlace(seq.current, bookId, at);
      seq.current = r.seq;
      setPlace(r.place);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const toggle = (id: string, isOpen: boolean) => {
    setOpen((s) => {
      const n = new Set(s);
      if (isOpen) n.add(id);
      else n.delete(id);
      return n;
    });
    if (isOpen && place?.section !== id) void save({ section: id });
  };

  const go = (id: string) => {
    toggle(id, true);
    requestAnimationFrame(() => {
      if (pose === "open") showOnRight(id);
      else document.getElementById(id)?.scrollIntoView({ block: "start" });
    });
  };

  if (error && !data)
    return (
      <main className="wrap">
        <p role="alert">{error}</p>
        <p>
          <Link to="/library">Back to the Library</Link>
        </p>
      </main>
    );
  if (!data)
    return (
      <main className="wrap">
        <p className="muted">Loading…</p>
      </main>
    );

  const b = data.book;
  const read = new Set(place?.read ?? []);
  const firstOpen = b.sections[0]?.id;

  return (
    <main className="wrap paged reading book-summary">
      <LeftPage>
        <nav className="topbar" aria-label="Book">
          <Link to="/library">Back to the Library</Link>
        </nav>
        <header className="stack-s">
          <p className="micro">{[b.author, b.summarized ? `Summarized ${shortDay(b.summarized)}` : undefined].filter(Boolean).join(" · ")}</p>
          <h1>{b.title}</h1>
          {b.coreArgument && <p className="lead">{b.coreArgument}</p>}
        </header>
        {error && <p role="alert">{error}</p>}
        <details className="fold book-contents" open={pose === "open" || undefined}>
          <summary>Contents · {b.sections.length} parts</summary>
        <nav className="stack-s" aria-label="Contents">
          <ul className="plain stack-s">
            {b.sections.map((s) => (
              <li key={s.id}>
                <button type="button" className="opt" onClick={() => go(s.id)}>
                  {s.title}
                </button>
                {s.parts.length > 0 && (
                  <ul className="plain stack-s sub">
                    {s.parts.map((p) => (
                      <li key={p.id}>
                        <button type="button" className="opt" onClick={() => go(p.id)} aria-current={place?.section === p.id ? "location" : undefined}>
                          <span>{p.title}</span>
                          {read.has(p.id) && <span className="small muted"> · read</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
        </details>
      </LeftPage>
      <RightPage>
        {b.header.length > 0 && (
          <div className="stack-s md">
            <Blocks blocks={b.header} />
          </div>
        )}
        {b.sections.map((s) => {
          const body = (
            <>
              {s.intro.length > 0 && (
                <div className="md stack-s">
                  <Blocks blocks={s.intro} />
                </div>
              )}
              {s.parts.map((p) => {
                const isOpen = open.has(p.id) || (s.id === firstOpen && !open.has(`closed:${p.id}`));
                return (
                  <details
                    key={p.id}
                    id={p.id}
                    className="fold part"
                    open={isOpen}
                    onToggle={(e) => {
                      const now = (e.currentTarget as HTMLDetailsElement).open;
                      if (now !== isOpen) toggle(p.id, now);
                    }}
                  >
                    <summary>{p.title}</summary>
                    <div className="md stack-s">
                      <Blocks blocks={p.blocks} />
                      {isChapters(s) && (
                        <div className="row">
                          <button type="button" className="btn ghost" aria-pressed={read.has(p.id)} onClick={() => void save({ read: { part: p.id, done: !read.has(p.id) } })}>
                            {read.has(p.id) ? "Read ✓ (undo)" : "I've read this chapter"}
                          </button>
                        </div>
                      )}
                    </div>
                  </details>
                );
              })}
            </>
          );
          return (
            <section key={s.id} aria-labelledby={`${s.id}-h`} className="stack">
              {isInsights(s) ? (
                <details id={s.id} className="fold" open={open.has(s.id)} onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open !== open.has(s.id) && toggle(s.id, (e.currentTarget as HTMLDetailsElement).open)}>
                  <summary>
                    <h2 id={`${s.id}-h`}>{s.title}</h2>
                  </summary>
                  {body}
                </details>
              ) : (
                <>
                  <h2 id={`${s.id}-h`}>
                    <span id={s.id} tabIndex={-1} />
                    {s.title}
                  </h2>
                  {body}
                </>
              )}
            </section>
          );
        })}
      </RightPage>
    </main>
  );
}
