import { useState } from "react";
import type { ClaimOrRef } from "../../core/schemas.ts";
import { Claims } from "./Claim.tsx";

export type Mark = "got" | "partly" | "missed";
export const MARKS: { mark: Mark; label: string }[] = [
  { mark: "got", label: "Got it" },
  { mark: "partly", label: "Partly" },
  { mark: "missed", label: "Missed it" },
];

/**
 * A recall item: she answers from memory (in her head or in the box), opens the answer, and marks
 * herself. Nothing grades her words. A book chapter's Rebuild uses it for the ideas worth keeping.
 */
export function RecallItem({ id, answer, marked, disabled = false, onMark }: { id: string; answer: ClaimOrRef[]; marked?: Mark | undefined; disabled?: boolean; onMark: (m: Mark) => void }) {
  const [text, setText] = useState("");
  const [shown, setShown] = useState(marked !== undefined);
  return (
    <div className="stack-s">
      <label htmlFor={`recall-${id}`} className="small muted">
        Answer from memory first, here or in your head.
      </label>
      <textarea id={`recall-${id}`} className="recall-box" value={text} onChange={(e) => setText(e.target.value)} readOnly={shown} rows={2} />
      {!shown ? (
        <div className="row">
          <button type="button" className="btn" onClick={() => setShown(true)}>
            Show the answer
          </button>
        </div>
      ) : (
        <>
          {marked === undefined && (
            <div className="feedback">
              <Claims claims={answer} />
            </div>
          )}
          {marked === undefined && !disabled && (
            <div className="self-marks" role="group" aria-label="Mark yourself">
              {MARKS.map((m, i) => (
                <button key={m.mark} type="button" className={`btn ${i ? "ghost" : ""}`} onClick={() => onMark(m.mark)}>
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
