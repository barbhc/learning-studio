import { useState } from "react";
import { groupSources } from "../../core/approvals.ts";
import { SourceCard, type ShownSource } from "./SourceCard.tsx";

type Decide = (id: string, status: "approved" | "rejected", reason?: string) => Promise<void>;
type DecideMany = (ids: string[], status: "approved") => Promise<void>;

/**
 * A11: a topic's sources, with those from one site or book in one group she can approve in one
 * tap (eight Britannica articles become one decision). A source on its own is shown as before.
 */
export function SourceList({ sources, onDecide, onDecideMany }: { sources: ShownSource[]; onDecide: Decide; onDecideMany: DecideMany }) {
  return (
    <ol className="stack plain">
      {groupSources(sources).map((g) =>
        g.sources.length === 1 ? (
          <SourceCard key={g.key} s={g.sources[0]!} onDecide={(status, reason) => onDecide(g.sources[0]!.id, status, reason)} />
        ) : (
          <Group key={g.key} name={g.name} sources={g.sources} onDecide={onDecide} onDecideMany={onDecideMany} />
        ),
      )}
    </ol>
  );
}

function Group({ name, sources, onDecide, onDecideMany }: { name: string; sources: ShownSource[]; onDecide: Decide; onDecideMany: DecideMany }) {
  const [open, setOpen] = useState(false);
  const waiting = sources.filter((s) => s.status !== "approved");
  const holds = [...new Set(sources.flatMap((s) => s.holds ?? []))];
  return (
    <li className="card stack-s" data-source-group={name}>
      <div className="row spread">
        <h3 className="lead">{name}</h3>
        <span className="micro">
          {sources.length} sources{waiting.length < sources.length ? `, ${sources.length - waiting.length} approved` : ""}
        </span>
      </div>
      <ul className="stack-s group-titles">
        {sources.map((s) => (
          <li key={s.id}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.title}
            </a>
            <span className="small muted"> · {s.readInFull ? "read in full" : "read in part"}</span>
          </li>
        ))}
      </ul>
      {holds.length > 0 && (
        <p className="small" data-holds>
          <span className="micro">Opens</span> {holds.join(", ")}
        </p>
      )}
      <div className="row">
        {waiting.length > 0 && (
          <button type="button" className="btn" onClick={() => void onDecideMany(waiting.map((s) => s.id), "approved")}>
            Approve all {waiting.length}
          </button>
        )}
        <button type="button" className="btn ghost" aria-expanded={open} onClick={() => setOpen((x) => !x)}>
          {open ? "Hide the details" : "See each one"}
        </button>
      </div>
      {open && (
        <ol className="stack plain">
          {sources.map((s) => (
            <SourceCard key={s.id} s={s} onDecide={(status, reason) => onDecide(s.id, status, reason)} />
          ))}
        </ol>
      )}
    </li>
  );
}
