import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { shortDay } from "../../core/dates.ts";
import { placeTitle, squash, type Place, type Section } from "../../core/library.ts";
import type { BookPayload } from "../../core/view.ts";
import { api } from "../api.ts";
import { Blocks } from "../components/Markdown.tsx";
import { LeftPage, RightPage, showOnRight } from "../duo/Pages.tsx";
import { useDuoPose } from "../duo/useDuoPose.ts";

const isChapters = (s: Section) => /chapter/i.test(s.title);
const isInsights = (s: Section) => /candidate insights|key takeaways/i.test(s.title);

/** A Mac window wide enough for the contents to sit beside the text (Barb, 10 December: use the whole screen). */
function useWide(query = "(min-width: 1000px)") {
  const [wide, setWide] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const m = matchMedia(query);
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return wide;
}


/** The text she has selected, if it sits inside one part of the summary. */
function selectedInPart(): { part: string; text: string; rect: DOMRect } | null {
  const sel = typeof getSelection === "function" ? getSelection() : null;
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString().replace(/\s+/g, " ").trim();
  if (text.length < 2) return null;
  const partOf = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>("[data-part]");
  const a = partOf(sel.anchorNode);
  const f = partOf(sel.focusNode);
  if (!a || a !== f) return null;
  return { part: a.dataset.part!, text, rect: sel.getRangeAt(0).getBoundingClientRect() };
}

/** V6: paint her highlights with the CSS Custom Highlight API, so the summary's markup is never changed. */
function paintHighlights(list: { part: string; text: string }[]) {
  const reg = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights;
  const H = (globalThis as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (!reg || !H) return;
  const ranges: Range[] = [];
  for (const h of list) {
    const root = document.querySelector<HTMLElement>(`[data-part="${h.part}"]`);
    if (!root) continue;
    // Every character that is not white space, with the text node and offset it came from.
    const map: { node: Text; at: number }[] = [];
    let flat = "";
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null)
      for (let i = 0; i < n.data.length; i++)
        if (!/\s/.test(n.data[i]!)) {
          flat += n.data[i];
          map.push({ node: n, at: i });
        }
    const start = flat.indexOf(squash(h.text));
    if (start < 0) continue;
    const end = map[start + squash(h.text).length - 1]!;
    const r = document.createRange();
    r.setStart(map[start]!.node, map[start]!.at);
    r.setEnd(end.node, end.at + 1);
    ranges.push(r);
  }
  reg.set("ls-mark", new H(...ranges));
}

/**
 * V3, V4, V6: one summary, to read. "Start here" and the overview are open; each theme and chapter
 * is folded so a long book reads short. Opening a part remembers it as where she stopped, and
 * she can mark a chapter read. Both are kept in her record; the vault is only read.
 */
export function BookSummaryPage() {
  const { bookId = "" } = useParams();
  const pose = useDuoPose();
  const wide = useWide();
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

  const [picked, setPicked] = useState<{ part: string; text: string; rect: DOMRect } | null>(null);
  useEffect(() => {
    const on = () => setPicked(selectedInPart());
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);
  useEffect(() => {
    paintHighlights(place?.highlights ?? []);
  }, [place, open, data]);
  useEffect(() => () => void (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights?.delete("ls-mark"), []);

  const keep = async () => {
    if (!picked) return;
    try {
      const r = await api.highlight(seq.current, bookId, picked.part, picked.text);
      seq.current = r.seq;
      setPlace(r.place);
      getSelection()?.removeAllRanges();
      setPicked(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const drop = async (hid: string) => {
    try {
      const r = await api.unhighlight(seq.current, bookId, hid);
      seq.current = r.seq;
      setPlace(r.place);
    } catch (e) {
      setError((e as Error).message);
    }
  };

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
    <main className="wrap paged book-summary">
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
        <details className="fold book-contents" open={pose === "open" || wide || undefined}>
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
        {picked && (
          <button
            type="button"
            className="btn mark-btn"
            style={{ top: Math.max(8, picked.rect.top - 56), left: Math.min(Math.max(8, picked.rect.left), window.innerWidth - 160) }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void keep()}
          >
            Highlight
          </button>
        )}
        {(place?.highlights?.length ?? 0) > 0 && (
          <details className="fold my-marks" open>
            <summary>Your highlights · {place!.highlights!.length}</summary>
            <ul className="plain stack-s">
              {place!.highlights!.map((h) => (
                <li key={h.id} className="mark-row">
                  <div className="stack-s">
                    <p>{h.text}</p>
                    <button type="button" className="link-btn small" onClick={() => go(h.part)}>
                      {placeTitle(b, h.part) ?? "In the summary"}
                    </button>
                  </div>
                  <button type="button" className="btn ghost" onClick={() => void drop(h.id)} aria-label={`Remove highlight: ${h.text.slice(0, 60)}`}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
        {b.header.length > 0 && (
          <div className="stack-s md">
            <Blocks blocks={b.header} />
          </div>
        )}
        {b.sections.map((s) => {
          const body = (
            <>
              {s.intro.length > 0 && (
                <div className="md stack-s" data-part={s.id}>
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
                      <div className="stack-s" data-part={p.id}>
                        <Blocks blocks={p.blocks} />
                      </div>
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
