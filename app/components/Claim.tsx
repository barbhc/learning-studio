import { createContext, useContext } from "react";
import type { Claim, ClaimOrRef } from "../../core/schemas.ts";
import type { NumberedSource } from "../../core/view.ts";

/** What a claim needs to show its numbered sources: the lesson's sources and every claim by id. */
export type ClaimCtx = { sources: Map<string, NumberedSource>; claims: Map<string, Claim> };
export const ClaimContext = createContext<ClaimCtx>({ sources: new Map(), claims: new Map() });

const TAGS: Record<Claim["kind"], string> = { text: "The text", context: "Context", debated: "Debated", reasoning: "My reasoning" };
/** The tags drawn on the page. The others are the ordinary case and are read out but not shown. */
export const TAGS_SHOWN = new Set<Claim["kind"]>(["debated", "reasoning"]);

/** Every claim in a lesson payload, found by shape. */
export function collectClaims(node: unknown, out = new Map<string, Claim>()): Map<string, Claim> {
  if (Array.isArray(node)) node.forEach((n) => collectClaims(n, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.id === "string" && typeof o.text === "string" && Array.isArray(o.cite) && typeof o.kind === "string" && o.kind in TAGS) out.set(o.id, o as Claim);
    Object.values(o).forEach((v) => collectClaims(v, out));
  }
  return out;
}

/** The sources a claim rests on. Reasoning rests on the sources of the claims it is based on. */
function sourcesOf(c: Claim, claims: Map<string, Claim>, seen = new Set<string>()): string[] {
  if (seen.has(c.id)) return [];
  seen.add(c.id);
  if (c.kind !== "reasoning") return c.cite.map((x) => x.src);
  return (c.basedOn ?? []).flatMap((id) => {
    const b = claims.get(id);
    return b ? sourcesOf(b, claims, seen) : [];
  });
}

/**
 * S5: a statement always carries its tag and its numbered sources. Only the exceptions show the tag
 * on the page (Debated, My reasoning); The text and Context are the ordinary case, so their tag is
 * kept for screen readers but not drawn on every line (Barb, Dec 3 and Dec 7: a pill on every line
 * is clutter). S6: a debated one names whose view it is.
 */
export function ClaimView({ claim, className = "", inline = false, quiet, bare = false }: { claim: ClaimOrRef; className?: string; inline?: boolean; quiet?: string | undefined; bare?: boolean }) {
  const ctx = useContext(ClaimContext);
  const c = "kind" in claim ? claim : ctx.claims.get(claim.see);
  if (!c) return null;
  const ids = [...new Set(sourcesOf(c, ctx.claims))];
  // a quiet source (the book, in a chapter's Notes) is named once above, so lines resting on it alone carry no number
  const hush = quiet !== undefined && c.kind === "text" && ids.length === 1 && ids[0] === quiet;
  const nums = ids
    .map((id) => ctx.sources.get(id))
    .filter((s): s is NumberedSource => !!s)
    .sort((a, b) => a.n - b.n);
  const where = c.kind === "text" && !hush ? c.cite.map((x) => x.at).join("; ") : "";
  const Tag = inline ? "span" : "p";
  return (
    <Tag className={`claim ${inline ? "inline" : ""} ${c.kind === "reasoning" && !bare ? "reasoning" : ""} ${className}`} data-claim={c.id}>
      <span className={`tag ${c.kind}${TAGS_SHOWN.has(c.kind) && !bare ? "" : " sr-only"}`}>{TAGS[c.kind]}</span>
      {c.text}
      {where && <span className="muted small"> ({where})</span>}
      {!hush && (
        <span className="cite">
          {nums.map((s) => (
            <a key={s.id} href={`#src-${s.id}`} aria-label={`Source ${s.n}: ${s.publisher}, ${s.title}`}>
              [{s.n}]
            </a>
          ))}
        </span>
      )}
      {inline && " "}
    </Tag>
  );
}

export function Claims({ claims }: { claims: ClaimOrRef[] }) {
  return (
    <div className="stack-s">
      {claims.map((c, i) => (
        <ClaimView key={"kind" in c ? c.id : `${c.see}-${i}`} claim={c} />
      ))}
    </div>
  );
}
