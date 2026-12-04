import { useId } from "react";
import { shortDay } from "../../core/dates.ts";
import type { NumberedSource } from "../../core/view.ts";

/** The numbered source list at the foot of every lesson page; the [n] links land here. */
export function Sources({ sources }: { sources: NumberedSource[] }) {
  const h = useId();
  if (!sources.length) return null;
  return (
    <footer className="stack-s" aria-labelledby={h}>
      <p className="micro" id={h}>
        Sources
      </p>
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
    </footer>
  );
}
