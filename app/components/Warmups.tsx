import { useMemo } from "react";
import type { Revealed, Warmup } from "../../core/view.ts";
import type { Action } from "../api.ts";
import { ClaimContext, Claims } from "./Claim.tsx";
import { Options } from "./Options.tsx";
import { ExerciseAnswer } from "./SkillBlocks.tsx";
import { Sources } from "./Sources.tsx";

/** S9: two questions from the lesson before, to warm up. They do not count toward review. */
export function Warmups({
  warmup,
  work,
  revealed,
  act,
}: {
  warmup: Warmup;
  work: Record<string, string | number>;
  revealed: Revealed["warmups"];
  act: (a: Action) => Promise<Record<string, unknown> | undefined>;
}) {
  const claims = useMemo(() => new Map(Object.values(revealed).flatMap((r) => r.claims.map((c) => [c.id, c] as const))), [revealed]);
  const ctx = useMemo(() => ({ sources: new Map(warmup.sources.map((s) => [s.id, s])), claims }), [warmup.sources, claims]);
  const used = new Set(Object.values(revealed).flatMap((r) => r.claims.flatMap((c) => c.cite.map((x) => x.src))));
  return (
    <ClaimContext.Provider value={ctx}>
      <section className="card stack" aria-labelledby="h-warm" data-warmup>
        <div className="stack-s">
          <p className="micro">Warm-up</p>
          <h3 id="h-warm">Two questions from {warmup.fromTitle}</h3>
        </div>
        {warmup.items.map((it) => {
          const picked = work[`warm-${it.id}`] as number | undefined;
          const r = revealed[it.id];
          const answer = r && typeof r.answer === "number" ? r.answer : undefined;
          return (
            <div key={it.id} className="stack-s">
              <p className="verdict">{it.prompt}</p>
              {it.cue && <p className="saying sm">{it.cue.text}</p>}
              {it.form === "exercise" && it.problem ? (
                <ExerciseAnswer id={`warm-${it.id}`} problem={it.problem} picked={picked} answer={answer} onCheck={(n) => void act({ kind: "warmup", itemId: it.id, choice: n })} />
              ) : (
                <Options
                  label={it.prompt}
                  options={it.options ?? []}
                  picked={picked}
                  answer={answer}
                  serif={it.form === "finish-line"}
                  onPick={(i) => void act({ kind: "warmup", itemId: it.id, choice: i })}
                />
              )}
              {picked !== undefined && r && (
                <div className="stack-s" aria-live="polite">
                  <p className={`verdict ${picked === answer ? "right" : "wrong"}`}>{picked === answer ? "Yes, you remembered." : "Not quite."}</p>
                  <div className="feedback">
                    <Claims claims={r.reason} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <Sources sources={warmup.sources.filter((s) => used.has(s.id))} />
      </section>
    </ClaimContext.Provider>
  );
}
