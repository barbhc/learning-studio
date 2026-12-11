import type { Block, Inline } from "../../core/library.ts";

/**
 * V3: a summary's markdown, built element by element. No HTML from the file reaches the page,
 * and only http and https links are made (core/library.ts drops the rest).
 */
export function Inlines({ c }: { c: Inline[] }) {
  return (
    <>
      {c.map((x, i) => {
        switch (x.t) {
          case "text":
            return <span key={i}>{x.v}</span>;
          case "b":
            return (
              <strong key={i}>
                <Inlines c={x.c} />
              </strong>
            );
          case "i":
            return (
              <em key={i}>
                <Inlines c={x.c} />
              </em>
            );
          case "code":
            return <code key={i}>{x.v}</code>;
          case "link":
            return (
              <a key={i} href={x.href} target="_blank" rel="noreferrer noopener">
                <Inlines c={x.c} />
              </a>
            );
        }
      })}
    </>
  );
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h": {
            const H = (`h${b.level + 1 > 6 ? 6 : b.level + 1}`) as "h4" | "h5" | "h6";
            return (
              <H key={i} id={b.id}>
                <Inlines c={b.c} />
              </H>
            );
          }
          case "p":
            return (
              <p key={i}>
                <Inlines c={b.c} />
              </p>
            );
          case "ul":
          case "ol": {
            const L = b.t;
            return (
              <L key={i} className="md-list">
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Inlines c={it.c} />
                    {it.sub.length > 0 && <Blocks blocks={it.sub} />}
                  </li>
                ))}
              </L>
            );
          }
          case "quote":
            return (
              <blockquote key={i}>
                <Blocks blocks={b.c} />
              </blockquote>
            );
          case "hr":
            return null; // the summarizer's rules between parts; the page's own spacing does that job
        }
      })}
    </>
  );
}
