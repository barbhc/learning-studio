import type { ReactNode } from "react";

/**
 * The open iPhone Duo's two pages (Barb, 7 December: every screen uses both). On every other
 * device both wrappers are display: contents, so their children sit in the page exactly as if
 * the wrappers were not there. The layout lives in app/duo/duo.css.
 */
export function LeftPage({ children }: { children: ReactNode }) {
  return <div className="duo-page duo-left">{children}</div>;
}

export function RightPage({ children }: { children: ReactNode }) {
  return <div className="duo-page duo-right">{children}</div>;
}

/** Bring a part of the right page into view, by hand: scrollIntoView would scroll the left page too. */
export function showOnRight(id: string) {
  const right = document.querySelector<HTMLElement>(".duo-right");
  const el = document.getElementById(id);
  if (!right || !el) return;
  right.scrollTop += el.getBoundingClientRect().top - right.getBoundingClientRect().top - 16;
  el.focus({ preventScroll: true });
}

/** On the open phone, a list of what the right page holds; tapping one brings it into view. */
export function PageIndex({ label, items }: { label: string; items: { id: string; title: string; note?: string }[] }) {
  if (!items.length) return null;
  return (
    <nav className="duo-index stack-s" aria-label={label}>
      <p className="micro">{label}</p>
      <ul className="plain stack-s">
        {items.map((x) => (
          <li key={x.id}>
            <button type="button" className="opt" onClick={() => showOnRight(x.id)}>
              <span>{x.title}</span>
              {x.note && <span className="small muted"> · {x.note}</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
