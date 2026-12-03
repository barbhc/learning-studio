import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { addDays, shortDay } from "../../core/dates.ts";
import { STEPS, type Step } from "../../core/steps.ts";
import type { ItemView, LessonPayload } from "../../core/view.ts";
import { api, ApiError, type Action } from "../api.ts";
import { Ask } from "../components/Ask.tsx";
import { BlockView } from "../components/Blocks.tsx";
import { ClaimContext, collectClaims, Claims } from "../components/Claim.tsx";
import { Options } from "../components/Options.tsx";
import { Sources } from "../components/Sources.tsx";

type Shown = Exclude<Step, "done">;
const SHOWN = STEPS.filter((s): s is Shown => s !== "done");
const NAMES: Record<Shown, string> = { guess: "Guess", learn: "Learn", explore: "Read closely", rebuild: "Rebuild", quiz: "Quiz", explain: "Explain", record: "Save" };
const INTROS: Record<Shown, string> = {
  guess: "Commit to a guess on each before any teaching. Being wrong now makes the answer stick later.",
  learn: "First, how this lesson works and what to look for.",
  explore: "The text stays in front of you while you work through it. Finish one passage before moving to the next.",
  rebuild: "Without looking back, pick the line that finishes each one.",
  quiz: "Think it through. Each answer comes with its reasons and sources.",
  explain: "Explain it back in your own words, then check what you covered.",
  record: "What gets saved, and what comes back for review.",
};

export function LessonPage() {
  const { topicId = "", lessonId = "" } = useParams();
  const [params] = useSearchParams();
  const spot = { block: params.get("block"), item: params.get("item") };
  const [data, setData] = useState<LessonPayload | null>(null);
  const [error, setError] = useState<{ message: string; closed?: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<Shown | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const seq = useRef(0);

  useEffect(() => {
    api.lesson(topicId, lessonId).then(
      (d) => {
        seq.current = d.seq;
        setData(d);
      },
      (e: ApiError) => setError({ message: e.message, closed: e.status === 403 }),
    );
  }, [topicId, lessonId]);

  /** Actions are sent one at a time, so each carries the record's latest seq. */
  const act = useCallback(
    (action: Action): Promise<Record<string, unknown> | undefined> => {
      const run = async () => {
        try {
          const r = await api.act(topicId, lessonId, seq.current, action);
          seq.current = r.seq;
          setData(r);
          return r.result;
        } catch (e) {
          if (e instanceof ApiError && e.status === 409) {
            const fresh = await api.lesson(topicId, lessonId);
            seq.current = fresh.seq;
            setData(fresh);
            setNotice("Your record changed in another window, so this page was reloaded. Try that again.");
          } else setNotice((e as Error).message);
          return undefined;
        }
      };
      const p = queue.current.then(run, run);
      queue.current = p;
      return p;
    },
    [topicId, lessonId],
  );

  /** Coming from a review item (R7): bring its spot into view once the lesson is on the page. */
  const spotted = useRef(false);
  useEffect(() => {
    if (!data || spotted.current || !spot.block) return;
    spotted.current = true;
    document.getElementById(spot.block)?.scrollIntoView({ block: "start" });
  }, [data, spot.block]);

  const ctx = useMemo(
    () => (data ? { sources: new Map(data.sources.map((s) => [s.id, s])), claims: collectClaims(data.lesson) } : null),
    [data],
  );

  if (error)
    return (
      <main className="wrap">
        <p role="alert">{error.closed ? "This lesson is not open yet. Every source it uses needs your approval first." : error.message}</p>
        <p>
          <Link to={error.closed ? `/topics/${topicId}` : "/"}>{error.closed ? "Review the sources" : "Back to today"}</Link>
        </p>
      </main>
    );
  if (!data || !ctx)
    return (
      <main className="wrap">
        <p className="muted">Loading…</p>
      </main>
    );

  const { lesson, progress } = data;
  const finished = !!progress?.finishedOn;
  const reached = progress ? (progress.reached === "done" ? "record" : progress.reached) : "guess";
  const spotStep = spotStepOf(data, spot.block, reached as Shown);
  const current: Shown = view ?? spotStep ?? (progress && progress.step !== "done" ? progress.step : finished ? "record" : "guess");
  const ci = SHOWN.indexOf(current);
  const next = SHOWN[ci + 1];
  const guessesDone = lesson.predict.every((p) => progress?.guesses[p.id] !== undefined);
  const canNext = next && (current !== "guess" || guessesDone);

  const go = async (s: Shown) => {
    setNotice(null);
    if (!finished) await act({ kind: "step", step: s });
    setView(s);
    window.scrollTo({ top: 0 });
  };

  return (
    <ClaimContext.Provider value={ctx}>
      <main className="wrap">
        <nav className="topbar" aria-label="Lesson">
          <Link to={`/topics/${topicId}`}>Back to {data.topicTitle}</Link>
          <p className="micro">
            {data.topicTitle} · {lesson.type} lesson · about {lesson.minutes} minutes
          </p>
        </nav>
        <header className="stack-s">
          <h1>{lesson.title}</h1>
          <p className="lead">{lesson.summary}</p>
          <p className="small muted">
            Every statement shows a tag and numbered sources: <span className="tag text">The text</span>words you can check in the text itself,{" "}
            <span className="tag context">Context</span>scholarship, <span className="tag debated">Debated</span>where sources disagree, named, and{" "}
            <span className="tag reasoning">My reasoning</span>a step of logic from those, not a new fact.
          </p>
        </header>

        <ol className="steps" aria-label="Steps">
          {SHOWN.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                className="step-btn"
                aria-current={s === current ? "step" : undefined}
                disabled={i > SHOWN.indexOf(reached as Shown)}
                onClick={() => go(s)}
              >
                <span className="n">{i + 1}</span>
                {NAMES[s]}
              </button>
            </li>
          ))}
        </ol>

        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}

        <section aria-labelledby="h-step" className="stack">
          <h2 id="h-step">{NAMES[current]}</h2>
          <p className="muted">{INTROS[current]}</p>
          <StepBody step={current} data={data} act={act} finished={finished} focus={spot.item} />
        </section>

        {current !== "record" && (
          <div className="step-nav">
            {next ? (
              <button type="button" className="btn" disabled={!canNext} onClick={() => go(next)}>
                Next: {NAMES[next]}
              </button>
            ) : null}
            {current === "guess" && !guessesDone && <span className="muted small">Make every guess first.</span>}
          </div>
        )}

        <Sources sources={data.sources} />
      </main>
      <Ask topicId={topicId} lessonId={lessonId} onSeq={(n) => (seq.current = Math.max(seq.current, n))} />
    </ClaimContext.Provider>
  );
}

type Act = (a: Action) => Promise<Record<string, unknown> | undefined>;

/** The step that holds a review item's spot (R7), if she has reached it. */
function spotStepOf(data: LessonPayload, block: string | null, reached: Shown): Shown | null {
  if (!block) return null;
  const { lesson } = data;
  const step: Shown | null = lesson.explore.some((b) => b.id === block)
    ? "explore"
    : lesson.learn.some((b) => b.id === block) || lesson.borrowed?.some((b) => b.id === block)
      ? "learn"
      : lesson.rebuild.some((i) => i.id === block)
        ? "rebuild"
        : lesson.quiz.some((i) => i.id === block)
          ? "quiz"
          : null;
  return step && SHOWN.indexOf(step) <= SHOWN.indexOf(reached) ? step : null;
}

function StepBody({ step, data, act, finished, focus }: { step: Shown; data: LessonPayload; act: Act; finished: boolean; focus?: string | null }) {
  const { lesson, progress, revealed } = data;
  switch (step) {
    case "guess":
      return (
        <div className="stack">
          {lesson.predict.map((p) => {
            const picked = progress?.guesses[p.id];
            const answer = revealed.predict[p.id];
            return (
              <div className="card stack" key={p.id}>
                <p className="verdict">{p.prompt}</p>
                <Options label={p.prompt} options={p.options} picked={picked} answer={answer} onPick={(i) => void act({ kind: "guess", predictId: p.id, choice: i })} />
                {picked !== undefined && (
                  <div className="stack-s" aria-live="polite">
                    <p className={`verdict ${picked === answer ? "right" : "wrong"}`}>{picked === answer ? "Good guess." : "Not this time. Keep it in mind as you read."}</p>
                    <div className="feedback">
                      <Claims claims={p.reveal} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    case "learn":
      return (
        <div className="stack">
          {lesson.learn.map((b) => (
            <BlockView key={b.id} block={b} sources={data.sources} />
          ))}
          {lesson.borrowed?.map((b) => (
            <BlockView key={b.id} block={b} sources={data.sources} />
          ))}
        </div>
      );
    case "explore":
      return (
        <div className="stack">
          {lesson.explore.map((b) => (
            <BlockView key={b.id} block={b} sources={data.sources} desk={{ work: progress?.work ?? {}, revealed: revealed.relations, act, focus }} />
          ))}
        </div>
      );
    case "rebuild":
      return <Items items={lesson.rebuild} data={data} act={act} serif finished={finished} />;
    case "quiz":
      return <Items items={lesson.quiz} data={data} act={act} finished={finished} />;
    case "explain":
      return <Explain data={data} act={act} finished={finished} />;
    case "record":
      return <Record data={data} act={act} />;
  }
}


function Items({ items, data, act, serif = false, finished }: { items: ItemView[]; data: LessonPayload; act: Act; serif?: boolean; finished: boolean }) {
  const answers = data.progress?.answers ?? {};
  const done = items.filter((i) => answers[i.id]);
  const right = done.filter((i) => answers[i.id]!.correct);
  return (
    <div className="stack">
      {items.map((it) => {
        const a = answers[it.id];
        const picked = typeof a?.choice === "number" ? a.choice : undefined;
        const ans = data.revealed.items[it.id];
        return (
          <div className="card stack" key={it.id} data-item={it.id}>
            {it.cue ? (
              <>
                <p className="small muted">{it.prompt}</p>
                <p className="saying sm">{it.cue.text}</p>
              </>
            ) : (
              <p className="verdict">{it.prompt}</p>
            )}
            <Options
              label={it.prompt}
              options={it.options ?? []}
              picked={picked}
              answer={typeof ans === "number" ? ans : undefined}
              serif={serif}
              two={!serif}
              onPick={(i) => (finished ? undefined : void act({ kind: "answer", itemId: it.id, choice: i }))}
            />
            {a && (
              <div className="stack-s" aria-live="polite">
                <p className={`verdict ${a.correct ? "right" : "wrong"}`}>{a.correct ? "Yes." : "Not quite."}</p>
                <div className="feedback">
                  <Claims claims={it.reason} />
                </div>
              </div>
            )}
          </div>
        );
      })}
      {done.length === items.length && (
        <p className="lead" aria-live="polite">
          {right.length} of {items.length} right.
        </p>
      )}
    </div>
  );
}

function Explain({ data, act, finished }: { data: LessonPayload; act: Act; finished: boolean }) {
  const { lesson, progress } = data;
  const [text, setText] = useState(progress?.explanation ?? "");
  const [ticks, setTicks] = useState<number[]>(progress?.checklist ?? []);
  const [shown, setShown] = useState(progress?.checklist !== undefined);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const save = (t = text, c = ticks) => (finished ? undefined : void act({ kind: "explain", text: t, checklist: c }));
  return (
    <div className="stack">
      <label htmlFor="explain-box">{lesson.explain.prompt}</label>
      <textarea id="explain-box" value={text} readOnly={finished} placeholder="Write it in your own words first." onChange={(e) => setText(e.target.value)} onBlur={() => save()} />
      <div className="row">
        <button
          type="button"
          className="btn"
          disabled={words < 15}
          onClick={() => {
            setShown(true);
            save(text, ticks);
          }}
        >
          Compare with the key ideas
        </button>
        {words < 15 && <span className="muted small">Write at least a couple of sentences to unlock.</span>}
      </div>
      {shown && (
        <div className="card stack">
          <p>Did your answer include each idea?</p>
          <div>
            {lesson.explain.checklist.map((k, i) => (
              <label className="check" key={k}>
                <input
                  type="checkbox"
                  checked={ticks.includes(i)}
                  disabled={finished}
                  onChange={(e) => {
                    const c = e.target.checked ? [...ticks, i].sort() : ticks.filter((x) => x !== i);
                    setTicks(c);
                    save(text, c);
                  }}
                />
                <span>{k}</span>
              </label>
            ))}
          </div>
          <p className="verdict" aria-live="polite">
            {ticks.length} of {lesson.explain.checklist.length} key ideas
          </p>
          <p className="small muted">The key ideas, with their sources:</p>
          <Claims claims={lesson.explain.keyPoints.map((see) => ({ see }))} />
        </div>
      )}
    </div>
  );
}

function Record({ data, act }: { data: LessonPayload; act: Act }) {
  const { lesson, progress, today } = data;
  const finished = progress?.finishedOn;
  const due = shortDay(addDays(finished ?? today, 2));
  const answers = progress?.answers ?? {};
  const scored = (items: ItemView[]) => `${items.filter((i) => answers[i.id]?.correct).length} of ${items.length}`;
  return (
    <div className="stack">
      <div className="card stack-s">
        <h3>Your guesses at the start</h3>
        {lesson.predict.map((p) => {
          const g = progress?.guesses[p.id];
          const a = data.revealed.predict[p.id];
          return (
            <p key={p.id}>
              {p.prompt} You guessed <strong>{g === undefined ? "nothing" : p.options[g]}</strong>.{" "}
              {a !== undefined && (g === a ? "That was right." : `The answer was: ${p.options[a]}.`)}
            </p>
          );
        })}
      </div>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Part</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Rebuild from memory</td>
              <td>{scored(lesson.rebuild)} right</td>
            </tr>
            <tr>
              <td>Quiz</td>
              <td>{scored(lesson.quiz)} right</td>
            </tr>
            <tr>
              <td>Your explanation</td>
              <td>
                {progress?.explanation ? `${progress.explanation.trim().split(/\s+/).length} words` : "Not written"}
                {progress?.checklist ? `, ${progress.checklist.length} of ${lesson.explain.checklist.length} key ideas` : ""}
              </td>
            </tr>
            <tr>
              <td>Comes back in review</td>
              <td>
                {lesson.reviewCount} items, first on {due}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {lesson.watch && lesson.watch.length > 0 && (
        <div className="stack-s">
          <h3>If you want the wider picture</h3>
          {lesson.watch.map((w) => (
            <BlockView key={w.id} block={w} sources={data.sources} />
          ))}
        </div>
      )}
      {finished ? (
        <p className="verdict right" role="status">
          Saved on {shortDay(finished)}. {lesson.reviewCount} items come back on {due}. <Link to="/">Back to today</Link>
        </p>
      ) : (
        <div className="row">
          <button type="button" className="btn" onClick={() => void act({ kind: "finish" })}>
            Finish and save
          </button>
          <span className="muted small">Your answers are already saved as you go. Finishing schedules the review.</span>
        </div>
      )}
    </div>
  );
}
