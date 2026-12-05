import { useState } from "react";
import { shortDay } from "../../core/dates.ts";
import type { Source } from "../../core/schemas.ts";

const STATUS: Record<string, string> = { approved: "Approved", rejected: "Rejected", proposed: "Not yet decided", lapsed: "Address changed: decide again" };

export type ShownSource = Source & { status: string; on?: string; reason?: string; holds?: string[] };

/** A1: one source as she decides on it, on its topic page and on the Approvals page (A10). */
export function SourceCard({ s, onDecide }: { s: ShownSource; onDecide: (status: "approved" | "rejected", reason?: string) => Promise<void> }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const decide = async (status: "approved" | "rejected") => {
    await onDecide(status, status === "rejected" ? reason : undefined);
    setRejecting(false);
  };
  return (
    <li className="card stack-s" data-source={s.id}>
      <div className="row spread">
        <h3 className="lead">
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {s.title}
          </a>
        </h3>
        <span className={`status ${s.status}`}>
          {STATUS[s.status]}
          {s.on && s.status !== "lapsed" ? `, ${shortDay(s.on)}` : ""}
        </span>
      </div>
      <p className="small">
        {s.publisher}
        {s.author ? `. ${s.author}` : ""}
        {s.published ? `. ${s.published}` : ""}. Read {shortDay(s.retrievedOn)}
        {s.readInFull ? ", in full." : ", in part."}
      </p>
      <p>
        <span className="micro">Used for</span> {s.usedFor}
      </p>
      {s.limits && (
        <p className="small muted">
          <span className="micro">Limits</span> {s.limits}
        </p>
      )}
      {s.holds && s.holds.length > 0 && (
        <p className="small" data-holds>
          <span className="micro">Opens</span> {s.holds.join(", ")}
        </p>
      )}
      <p className="small muted">{s.url}</p>
      {s.reason && <p className="small">Your reason: {s.reason}</p>}
      {rejecting ? (
        <div className="stack-s">
          <label className="micro" htmlFor={`why-${s.id}`}>
            Why not? (optional)
          </label>
          <textarea id={`why-${s.id}`} className="short" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="row">
            <button type="button" className="btn" onClick={() => decide("rejected")}>
              Reject this source
            </button>
            <button type="button" className="btn ghost" onClick={() => setRejecting(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="row">
          {s.status !== "approved" && (
            <button type="button" className="btn" onClick={() => decide("approved")} aria-label={`Approve ${s.title}`}>
              Approve
            </button>
          )}
          {s.status !== "rejected" && (
            <button type="button" className="btn ghost" onClick={() => setRejecting(true)} aria-label={`Reject ${s.title}`}>
              Reject
            </button>
          )}
        </div>
      )}
    </li>
  );
}
