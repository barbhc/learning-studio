import { useEffect, useId, useState } from "react";
import { shortDay } from "../../core/dates.ts";
import type { NumberedSource } from "../../core/view.ts";

/** The numbered source list at the foot of every lesson page; the [n] links land here. */
export function Sources({
  sources,
  folded = false,
}: {
  sources: NumberedSource[];
  folded?: boolean;
}) {
  const h = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // a folded list opens when a [n] link points into it
    if (!folded) return;
    const show = () => {
      if (location.hash.startsWith("#src-")) {
        setOpen(true);
        requestAnimationFrame(() =>
          document.getElementById(location.hash.slice(1))?.scrollIntoView(),
        );
      }
    };
    show();
    addEventListener("hashchange", show);
    return () => removeEventListener("hashchange", show);
  }, [folded]);
  if (!sources.length) return null;
  const list = (
    <ol className="src">
      {sources.map((s) => (
        <li key={s.id} id={`src-${s.id}`} value={s.n}>
          {s.publisher}
          {s.author ? `, ${s.author}` : ""}
          {s.published ? `, ${s.published}` : ""}.{" "}
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {s.title}
          </a>
          . <span className="muted">Read {shortDay(s.retrievedOn)}.</span>
          {s.limits && <span className="muted"> Limits: {s.limits}</span>}
        </li>
      ))}
    </ol>
  );
  if (folded)
    return (
      <footer>
        <details
          className="hl-fold"
          open={open}
          onToggle={(e) => setOpen(e.currentTarget.open)}
        >
          <summary>Sources ({sources.length})</summary>
          {list}
        </details>
      </footer>
    );
  return (
    <footer className="stack-s" aria-labelledby={h}>
      <p className="micro" id={h}>
        Sources
      </p>
      {list}
    </footer>
  );
}
