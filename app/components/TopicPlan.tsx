import { useState } from "react";
import { shortDay } from "../../core/dates.ts";
import type { TopicStage } from "../../core/stage.ts";
import type { LessonSummary, TopicPayload } from "../../core/view.ts";
import { api, ApiError } from "../api.ts";

const TYPES = ["mechanism", "story", "literature", "skill", "chapter"] as const;
const TYPE_NAMES: Record<string, string> = { mechanism: "Mechanism", story: "Story", literature: "Literature", skill: "Skill", chapter: "Book chapter" };
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Where the topic stands, in one line (spec: "Adding a topic"). Never pretends work is happening. */
export function StageLine({ stage }: { stage: TopicStage }) {
  const text: Record<TopicStage["stage"], string> = {
    failed: "",
    plan: "Check the plan below. Nothing is written until you accept it.",
    sources: "Approve the sources below. The first lesson is written from the ones you approve.",
    writing: "Plan and sources approved. The first lesson is next to be written; it joins Today when it is ready.",
    "new-source": "A later lesson needs a source you have not approved yet. It waits until you decide.",
    ready: "Ready. Its lessons come to Today in turn.",
  };
  if (stage.stage === "failed")
    return (
      <p className="notice" role="status">
        The last attempt, on {shortDay(stage.on)}, stopped at {stage.step}
        {stage.error ? `: ${stage.error}` : "."} Nothing is being worked on now.
      </p>
    );
  return (
    <p className={`stage-line ${stage.stage === "ready" ? "ready" : ""}`} data-stage={stage.stage}>
      <span className="micro">Where it stands</span> {text[stage.stage]}
      {stage.stage === "plan" && stage.lapsed ? " The plan changed since you accepted it." : ""}
    </p>
  );
}

/** A6: at most the active limit are active; activating another means parking it or pausing one. */
export function Placement({ data, onDone, onError }: { data: TopicPayload; onDone: () => void; onError: (m: string) => void }) {
  const [choosing, setChoosing] = useState(false);
  const place = async (placement: "active" | "paused" | "up-next", pause?: string) => {
    try {
      await api.place(data.seq, data.topic.id, placement, pause);
      setChoosing(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && placement === "active") return setChoosing(true);
      onError((e as Error).message);
    }
    onDone();
  };
  const full = data.active.length >= data.activeLimit;
  const NAMES: Record<string, string> = { active: "Active", "up-next": "Up next", paused: "Paused", done: "Finished", declined: "Not interested" };
  return (
    <section className="card stack-s" aria-labelledby="h-place">
      <h2 id="h-place" className="lead">
        Where it sits: {NAMES[data.placement]}
      </h2>
      <p className="small muted">Up to {data.activeLimit} topics are active at once, and Today takes turns between them.</p>
      {choosing || (full && data.placement !== "active" && data.placement !== "done") ? (
        <div className="stack-s">
          <p>
            {data.active.map((a) => a.title).join(" and ")} {data.active.length === 1 ? "is" : "are"} active. Keep this one in Up next, or pause one to make room.
          </p>
          <div className="row">
            {data.placement !== "up-next" && (
              <button type="button" className="btn" onClick={() => place("up-next")}>
                Keep it in Up next
              </button>
            )}
            {data.active.map((a) => (
              <button key={a.id} type="button" className="btn ghost" onClick={() => place("active", a.id)}>
                Pause {a.title} and start this
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="row">
          {data.placement !== "active" && data.placement !== "done" && (
            <button type="button" className="btn" onClick={() => place("active")}>
              Make it active
            </button>
          )}
          {data.placement === "active" && (
            <button type="button" className="btn ghost" onClick={() => place("paused")}>
              Pause it
            </button>
          )}
          {data.placement !== "up-next" && data.placement !== "done" && (
            <button type="button" className="btn ghost" onClick={() => place("up-next")}>
              Put it in Up next
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * L2, A4, A5: the plan as the companion proposed it. Each lesson's type comes with its reason; she
 * can ask to change a type, drop or move a lesson, or add a source of her own. Her asks are kept in
 * her words for the next revision of the plan, which comes back to her.
 */
export function Plan({ data, onDone, onError }: { data: TopicPayload; onDone: () => void; onError: (m: string) => void }) {
  const [own, setOwn] = useState("");
  const [other, setOther] = useState("");
  const pending = data.requests.filter((r) => r.planRev === data.topic.planRev);
  const ask = async (kind: "change-type" | "edit-path" | "add-source" | "other", words: string) => {
    try {
      await api.request(data.seq, data.topic.id, kind, words);
    } catch (e) {
      onError((e as Error).message);
    }
    onDone();
  };
  const accept = async () => {
    try {
      await api.acceptPlan(data.seq, data.topic.id, data.topic.planRev);
    } catch (e) {
      onError((e as Error).message);
    }
    onDone();
  };
  const accepted = data.plan?.accepted && data.plan.planRev === data.topic.planRev;
  return (
    <section className="stack" aria-labelledby="h-plan">
      <h2 id="h-plan">The plan</h2>
      {data.topic.origin && (
        <blockquote className="saying sm">
          {data.topic.origin.words}
          <span className="small muted"> You asked on {shortDay(data.topic.origin.askedOn)}.</span>
        </blockquote>
      )}
      {data.topic.decisions.length > 0 && (
        <div className="card stack-s">
          <p className="micro">Decided once for the whole topic</p>
          <dl className="decisions">
            {data.topic.decisions.map((d) => (
              <div key={d.id}>
                <dt>{d.question}</dt>
                <dd>
                  {d.choice} <span className="small muted">({shortDay(d.decidedOn)})</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <ol className="stack plain plan-path">
        {data.path.map((l, i) => (
          <PlanRow key={l.lessonId} l={l} i={i} last={i === data.path.length - 1} prev={data.path[i - 1]} ask={ask} />
        ))}
      </ol>
      <div className="card stack-s">
        <label htmlFor="own-source" className="micro">
          Add a source of your own
        </label>
        <textarea id="own-source" className="short" value={own} placeholder="Its address, and what you want it used for" onChange={(e) => setOwn(e.target.value)} />
        <label htmlFor="other-ask" className="micro">
          Anything else about the plan
        </label>
        <textarea id="other-ask" className="short" value={other} onChange={(e) => setOther(e.target.value)} />
        <div className="row">
          <button
            type="button"
            className="btn ghost"
            disabled={!own.trim() && !other.trim()}
            onClick={async () => {
              if (own.trim()) await ask("add-source", own.trim());
              if (other.trim()) await ask("other", other.trim());
              setOwn("");
              setOther("");
            }}
          >
            Send with the plan
          </button>
        </div>
      </div>
      {pending.length > 0 && (
        <div className="card stack-s" data-requests>
          <p className="micro">You asked for these changes. The plan comes back to you once they are made.</p>
          <ul className="stack-s">
            {pending.map((r, i) => (
              <li key={i}>
                {r.words} <span className="small muted">({shortDay(r.on)})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="row">
        {accepted ? (
          <span className="status approved">You accepted this plan on {shortDay(data.plan!.on)}.</span>
        ) : (
          <button type="button" className="btn" onClick={accept}>
            Accept this plan
          </button>
        )}
      </div>
    </section>
  );
}

function PlanRow({
  l,
  i,
  last,
  prev,
  ask,
}: {
  l: LessonSummary;
  i: number;
  last: boolean;
  prev: LessonSummary | undefined;
  ask: (kind: "change-type" | "edit-path", words: string) => Promise<void>;
}) {
  const [type, setType] = useState<string>(l.type);
  const started = !!l.step || !!l.finishedOn;
  return (
    <li className="card stack-s" data-plan-lesson={l.lessonId}>
      <div className="row spread">
        <h3>
          <span className="n">{i + 1}</span> {l.title}
        </h3>
        <span className="small muted">
          {l.onPath ? "" : "Deep dive · "}about {l.minutes} min · {l.finishedOn ? "finished" : l.stage === "ready" ? "written" : "not written yet"}
        </span>
      </div>
      <p>
        <span className={`tag`}>{TYPE_NAMES[l.type]}</span> {l.typeReason}
      </p>
      {!started && (
        <div className="row">
          <label className="small" htmlFor={`type-${l.lessonId}`}>
            Type
          </label>
          <select id={`type-${l.lessonId}`} value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.filter((t) => t !== "chapter" || l.type === "chapter").map((t) => (
              <option key={t} value={t}>
                {TYPE_NAMES[t]}
              </option>
            ))}
          </select>
          {type !== l.type && (
            <button type="button" className="btn ghost" onClick={() => ask("change-type", `Make "${l.title}" a ${TYPE_NAMES[type]} lesson, not ${cap(l.type)}.`)}>
              Ask for this type
            </button>
          )}
          {prev && (
            <button type="button" className="btn ghost" onClick={() => ask("edit-path", `Move "${l.title}" before "${prev.title}".`)}>
              Move up
            </button>
          )}
          {!last || i > 0 ? (
            <button type="button" className="btn ghost" onClick={() => ask("edit-path", `Drop "${l.title}" from the path.`)}>
              Drop it
            </button>
          ) : null}
        </div>
      )}
    </li>
  );
}
