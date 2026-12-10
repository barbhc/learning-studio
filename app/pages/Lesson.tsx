import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { addDays, shortDay } from "../../core/dates.ts";
import { STEPS, type Step } from "../../core/steps.ts";
import type { ItemView, LessonPayload } from "../../core/view.ts";
import { api, ApiError, type Action } from "../api.ts";
import { Ask } from "../components/Ask.tsx";
import { BlockView } from "../components/Blocks.tsx";
import {
  ArgumentMap,
  ChapterNotes,
  MovesContext,
  Primer,
} from "../components/BookBlocks.tsx";
import { MARKS, RecallItem } from "../components/RecallItem.tsx";
import {
  ClaimContext,
  ClaimView,
  collectClaims,
  Claims,
  TAGS_SHOWN,
} from "../components/Claim.tsx";
import { Options } from "../components/Options.tsx";
import { OrderItem } from "../components/OrderItem.tsx";
import { Sources } from "../components/Sources.tsx";
import { SuggestionCard } from "../components/Suggestions.tsx";
import { ExerciseAnswer } from "../components/SkillBlocks.tsx";
import { PathStrip, type Live } from "../components/StoryBlocks.tsx";
import { Warmups } from "../components/Warmups.tsx";
import { useDuoPose } from "../duo/useDuoPose.ts";

type Shown = Exclude<Step, "done">;
const SHOWN = STEPS.filter((s): s is Shown => s !== "done");
const NAMES: Record<Shown, string> = {
  guess: "Guess",
  learn: "Learn",
  explore: "Read closely",
  rebuild: "Rebuild",
  quiz: "Quiz",
  explain: "Explain",
  record: "Save",
};
/** S3: what the explore step works beside, by lesson type. */
const EXPLORE_INTROS: Record<string, string> = {
  mechanism:
    "The system stays pinned above while you try it: change one thing at a time and see what follows.",
  story:
    "The path stays pinned above. Line up the passages, weigh the readings, and pick your own before you see the views.",
  skill:
    "Work each problem step by step. The app marks every step, then shows the model beside your answers.",
  chapter:
    "The argument stays pinned above. Your highlights sit under the move they belong to; then each checked claim, labelled.",
};
/** What each step is called, where a lesson type calls it something else. */
const TYPE_NAMES: Partial<Record<string, Partial<Record<Shown, string>>>> = {
  skill: { explore: "Practice" },
  chapter: {
    guess: "Primer",
    learn: "Notes",
    explore: "Notes",
    rebuild: "Check",
    quiz: "Check",
  },
};
/** What each step asks, where a lesson type asks something else. */
const TYPE_INTROS: Partial<Record<string, Partial<Record<Shown, string>>>> = {
  skill: {
    guess:
      "Try it cold, before any teaching. Being wrong now makes the method stick later.",
    learn:
      "The method, from the sources, with the worked example kept in view.",
    rebuild:
      "No steps shown this time. Do each one in your head, saying the running totals, and type only the answer.",
  },
  chapter: {
    guess:
      "Read this before the chapter. Answer each question with your best guess, then go and read.",
    learn:
      "The chapter's argument, move by move. Your highlights fold under the part they come from, and a note flags any point newer sources have changed.",
    rebuild:
      "Quick multiple choice, without looking back: first what he said, then a few that ask you to think it through. Pick an answer to see why. Answering in your own words is optional, at the bottom, and never holds you up.",
  },
};
/** A Skill lesson anchored on a tile tray is about reading tiles, not working sums. */
const TRAY_INTROS: Partial<Record<Shown, string>> = {
  learn: "The tiles, from the sources, with the tray kept in view.",
  explore:
    "The tray stays above while you practise. Pick an answer; the app marks it and names the tile.",
  rebuild: "The tray is hidden now. Answer each one from memory.",
};
const INTROS: Record<Shown, string> = {
  guess:
    "Commit to a guess on each before any teaching. Being wrong now makes the answer stick later.",
  learn: "First, how this lesson works and what to look for.",
  explore:
    "The text stays in front of you while you work through it. Finish one passage before moving to the next.",
  rebuild: "Without looking back, rebuild what you just read from memory.",
  quiz: "Think it through. Each answer comes with its reasons and sources.",
  explain: "Explain it back in your own words, then check what you covered.",
  record: "What gets saved, and what comes back for review.",
};

export function LessonPage() {
  const { topicId = "", lessonId = "" } = useParams();
  const [params] = useSearchParams();
  const spot = { block: params.get("block"), item: params.get("item") };
  const [data, setData] = useState<LessonPayload | null>(null);
  const [error, setError] = useState<{
    message: string;
    closed?: boolean;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<Shown | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const seq = useRef(0);
  const pose = useDuoPose();

  useEffect(() => {
    api.lesson(topicId, lessonId).then(
      (d) => {
        seq.current = d.seq;
        setData(d);
      },
      (e: ApiError) =>
        setError({ message: e.message, closed: e.status === 403 }),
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
            setNotice(
              "Your record changed in another window, so this page was reloaded. Try that again.",
            );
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
    () =>
      data
        ? {
            sources: new Map(data.sources.map((s) => [s.id, s])),
            claims: collectClaims(data.lesson),
          }
        : null,
    [data],
  );

  if (error)
    return (
      <main className="wrap">
        <p role="alert">
          {error.closed
            ? "This lesson is not open yet. Every source it uses needs your approval first."
            : error.message}
        </p>
        <p>
          <Link to={error.closed ? `/topics/${topicId}` : "/"}>
            {error.closed ? "Review the sources" : "Back to today"}
          </Link>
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
  const recallOnly = lesson.rebuild.some((i) => i.form === "recall");
  const name = (s: Shown) =>
    s === "rebuild" && recallOnly && lesson.type !== "chapter"
      ? "Recall"
      : (TYPE_NAMES[lesson.type]?.[s] ?? NAMES[s]);
  const steps = shownSteps(lesson.type);
  const finished = !!progress?.finishedOn;
  const reached = progress
    ? progress.reached === "done"
      ? "record"
      : progress.reached
    : "guess";
  const spotStep = spotStepOf(data, spot.block, reached as Shown);
  const saved: Shown =
    progress && progress.step !== "done"
      ? progress.step
      : finished
        ? "record"
        : "guess";
  const current: Shown = onPage(steps, view ?? spotStep ?? saved);
  const ci = steps.indexOf(current);
  const next = steps[ci + 1];
  const guessesDone = lesson.predict.every(
    (p) => progress?.guesses[p.id] !== undefined,
  );
  const canNext = next && (current !== "guess" || guessesDone);
  const pinnedLeft = pose === "open" && (current === "learn" || current === "explore");

  const go = async (s: Shown) => {
    setNotice(null);
    // a step folded into another one is still passed through, in order, so the record keeps every step
    if (!finished)
      for (
        let k = SHOWN.indexOf(reached as Shown) + 1;
        k < SHOWN.indexOf(s);
        k++
      ) {
        const hidden = SHOWN[k]!;
        if (!steps.includes(hidden)) await act({ kind: "step", step: hidden });
      }
    if (!finished) await act({ kind: "step", step: s });
    setView(s);
    window.scrollTo({ top: 0 });
    // On the open phone each page scrolls by itself: a new step starts at the top of the right page,
    // and the left page brings the lesson's picture into view when the step uses it.
    for (const el of document.querySelectorAll(".duo-page")) el.scrollTop = 0;
    if (pose === "open" && (s === "learn" || s === "explore"))
      requestAnimationFrame(() => {
        const left = document.querySelector<HTMLElement>(".duo-left");
        const pic = left?.querySelector<HTMLElement>("[data-anchor]");
        if (left && pic) left.scrollTop = pic.getBoundingClientRect().top - left.getBoundingClientRect().top - 24;
      });
  };

  const map = [...lesson.learn, ...lesson.explore].find(
    (b) => b.id === lesson.anchor && b.block === "ArgumentMap",
  );
  const moves = new Map(
    map?.block === "ArgumentMap"
      ? map.props.steps.map((st, i) => [st.id, { n: i + 1, name: st.name }])
      : [],
  );

  return (
    <ClaimContext.Provider value={ctx}>
      <MovesContext.Provider value={moves}>
        <main className={`wrap paged lesson${lesson.type === "chapter" ? " reading" : ""}`}>
          {/* Two pages on the open iPhone Duo (app/duo/duo.css). Everywhere else both wrappers are
              display: contents, so the page is laid out exactly as before. */}
          <div className="duo-page duo-left">
          <nav className="topbar" aria-label="Lesson">
            <Link to={`/topics/${topicId}`}>Back to {data.topicTitle}</Link>
            <p className="micro">
              {data.topicTitle} ·{" "}
              {lesson.chapter
                ? `chapter ${lesson.chapter.n}`
                : `${lesson.type} lesson`}{" "}
              · about {lesson.minutes} minutes
            </p>
          </nav>
          <header className="stack-s">
            <h1>{lesson.title}</h1>
            <p className="lead">{lesson.summary}</p>
            {lesson.type !== "chapter" && (
              <TagLegend
                kinds={new Set([...ctx.claims.values()].map((c) => c.kind))}
                type={lesson.type}
              />
            )}
          </header>

          {data.lesson.learn.some(
            (b) => b.block === "PathStrip" && b.id === lesson.anchor,
          ) && (
            <PathStrip
              path={data.path}
              heading={
                (
                  data.lesson.learn.find((b) => b.id === lesson.anchor)
                    ?.props as { heading?: string }
                ).heading
              }
            />
          )}

          <ol className="steps" aria-label="Steps">
            {steps.map((s, i) => (
              <li key={s}>
                <button
                  type="button"
                  className="step-btn"
                  aria-current={s === current ? "step" : undefined}
                  disabled={SHOWN.indexOf(s) > SHOWN.indexOf(reached as Shown)}
                  onClick={() => go(s)}
                >
                  <span className="n">{i + 1}</span>
                  {name(s)}
                </button>
              </li>
            ))}
          </ol>
          {/* Ask sits here, with the steps, so it never covers the reading (Barb, 10 Dec). */}
          <Ask
            topicId={topicId}
            lessonId={lessonId}
            onSeq={(n) => (seq.current = Math.max(seq.current, n))}
          />
          {/* On the open phone the lesson's picture sits on the left page, beside the step it goes with. */}
          {pinnedLeft && <PinnedSystem data={data} act={act} focus={spot.item} step={current} />}
          </div>

          <div className="duo-page duo-right">
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}

          <section aria-labelledby="h-step" className="stack">
            <h2 id="h-step">{name(current)}</h2>
            <p className="muted">
              {(data.lesson.learn.some(
                (b) => b.block === "TileTray" && b.id === lesson.anchor,
              ) &&
                TRAY_INTROS[current]) ||
                (current === "explore" && EXPLORE_INTROS[lesson.type]) ||
                (current === "rebuild" &&
                  recallOnly &&
                  lesson.type !== "chapter" &&
                  "Quick questions on the ideas worth keeping, without looking back. Pick an answer to see why. Writing answers in your own words is optional, below, and never holds you up.") ||
                TYPE_INTROS[lesson.type]?.[current] ||
                INTROS[current]}
            </p>
            {(current === "learn" || current === "explore") && !pinnedLeft && (
              <PinnedSystem
                data={data}
                act={act}
                focus={spot.item}
                step={current}
              />
            )}
            <StepBody
              step={current}
              data={data}
              act={act}
              finished={finished}
              focus={spot.item}
            />
          </section>

          {current === "record" && finished && data.next && (
            <section aria-labelledby="h-next" className="stack-s">
              <h2 id="h-next">What next</h2>
              <SuggestionCard
                s={data.next}
                seq={() => seq.current}
                onDone={(p) => (seq.current = Math.max(seq.current, p.seq))}
              />
              <p className="small">
                <Link to="/next">See more ideas</Link>
              </p>
            </section>
          )}

          {current !== "record" && (
            <div className="step-nav">
              {next ? (
                <button
                  type="button"
                  className="btn"
                  disabled={!canNext}
                  onClick={() => go(next)}
                >
                  Next: {name(next)}
                </button>
              ) : null}
              {current === "guess" && !guessesDone && (
                <span className="muted small">Make every guess first.</span>
              )}
            </div>
          )}

          <Sources sources={data.sources} folded={lesson.type === "chapter"} />
          </div>
        </main>
      </MovesContext.Provider>
    </ClaimContext.Provider>
  );
}

type Act = (a: Action) => Promise<Record<string, unknown> | undefined>;

/** The step that holds a review item's spot (R7), if she has reached it. */
/** A chapter's highlights and fact check are read inside its Notes, so it has no separate explore step. */
function shownSteps(type: string): Shown[] {
  // a chapter reads its highlights and fact check in the Notes, and asks its quiz in Check (Barb, 7 Dec 2026)
  return type === "chapter"
    ? SHOWN.filter((s) => s !== "explore" && s !== "quiz")
    : SHOWN;
}

/** The step on the page that holds a step folded into another one. */
function onPage(steps: Shown[], s: Shown): Shown {
  return steps.includes(s)
    ? s
    : s === "explore"
      ? "learn"
      : s === "quiz"
        ? "rebuild"
        : s;
}

function spotStepOf(
  data: LessonPayload,
  block: string | null,
  reached: Shown,
): Shown | null {
  if (!block) return null;
  const { lesson } = data;
  const step: Shown | null =
    lesson.explore.some((b) => b.id === block) ||
    lesson.borrowed?.some((b) => b.id === block)
      ? "explore"
      : lesson.learn.some((b) => b.id === block)
        ? "learn"
        : lesson.rebuild.some((i) => i.id === block)
          ? "rebuild"
          : lesson.quiz.some((i) => i.id === block)
            ? "quiz"
            : null;
  return step && SHOWN.indexOf(step) <= SHOWN.indexOf(reached) ? step : null;
}

function StepBody({
  step,
  data,
  act,
  finished,
  focus,
}: {
  step: Shown;
  data: LessonPayload;
  act: Act;
  finished: boolean;
  focus?: string | null;
}) {
  const { lesson, progress, revealed } = data;
  const live: Live = {
    work: progress?.work ?? {},
    picks: revealed.picks,
    act,
    focus: focus ?? null,
  };
  const blocks = (list: typeof lesson.learn) =>
    list
      .filter(
        (b) =>
          b.block !== "PathStrip" &&
          !(
            (b.block === "SystemPicture" ||
              b.block === "WorkedExample" ||
              b.block === "TileTray") &&
            b.id === lesson.anchor
          ),
      ) // pinned instead
      .map((b) => (
        <BlockView
          key={b.id}
          block={b}
          sources={data.sources}
          live={live}
          path={data.path}
          desk={{
            work: progress?.work ?? {},
            revealed: revealed.relations,
            act,
            focus,
          }}
        />
      ));
  switch (step) {
    case "guess":
      return (
        <div className="stack">
          {data.warmup && (
            <Warmups
              warmup={data.warmup}
              work={progress?.work ?? {}}
              revealed={revealed.warmups}
              act={act}
            />
          )}
          {lesson.primer && (
            <Primer block={lesson.primer} chapter={lesson.chapter} />
          )}
          {lesson.primer && <h3>Questions to answer before you read</h3>}
          {lesson.predict.map((p) => {
            const picked = progress?.guesses[p.id];
            const answer = revealed.predict[p.id];
            return (
              <div className="card stack" key={p.id}>
                <p className="verdict">{p.prompt}</p>
                <Options
                  label={p.prompt}
                  options={p.options}
                  picked={picked}
                  answer={answer}
                  onPick={(i) =>
                    void act({ kind: "guess", predictId: p.id, choice: i })
                  }
                />
                {picked !== undefined && (
                  <div className="stack-s" aria-live="polite">
                    <p
                      className={`verdict ${picked === answer ? "right" : "wrong"}`}
                    >
                      {picked === answer
                        ? "Good guess."
                        : "Not this time. Keep it in mind as you read."}
                    </p>
                    <div className="feedback">
                      <Claims claims={p.reveal} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {lesson.chapter && (
            <p className="stage-line">
              Now read chapter {lesson.chapter.n}, {lesson.chapter.title}, in
              your Kindle. Highlight as you go. Come back for the Notes when you
              finish it.
            </p>
          )}
        </div>
      );
    case "learn": {
      if (lesson.type === "chapter") {
        const map = lesson.learn.find((b) => b.block === "ArgumentMap");
        if (map?.block === "ArgumentMap") {
          const hl = lesson.explore.find((b) => b.block === "Highlights");
          const fc = lesson.explore.find((b) => b.block === "FactCheck");
          const bookId =
            map.props.thesis.kind === "text"
              ? map.props.thesis.cite[0]?.src
              : undefined;
          return (
            <div className="stack">
              {lesson.learn
                .filter((b) => b.id !== map.id)
                .map((b) =>
                  b.block === "Claims" ? (
                    <section key={b.id} id={b.id} className="opening">
                      <p className="prose">
                        {b.props.heading && (
                          <span className="where">{b.props.heading}. </span>
                        )}
                        {b.props.claims.map((c, k) => (
                          <ClaimView
                            key={"kind" in c ? c.id : k}
                            claim={c}
                            inline
                            quiet={bookId}
                          />
                        ))}
                      </p>
                    </section>
                  ) : (
                    blocks([b])
                  ),
                )}
              <ChapterNotes
                map={map}
                highlights={hl?.block === "Highlights" ? hl : undefined}
                facts={fc?.block === "FactCheck" ? fc : undefined}
                book={data.sources.find((s) => s.id === bookId)}
                focus={focus}
              />
            </div>
          );
        }
      }
      return <div className="stack">{blocks(lesson.learn)}</div>;
    }
    case "explore":
      // L5: a block borrowed from another lesson type comes after the main work, folded shut
      return (
        <div className="stack">
          {blocks(lesson.explore)}
          {lesson.borrowed?.map((b) =>
            b.block === "Claims" && b.props.folded ? (
              blocks([b])
            ) : (
              <details key={b.id} className="card fold" id={`${b.id}-fold`}>
                <summary>
                  {(b.props as { heading?: string }).heading ?? "One more view"}
                </summary>
                {blocks([b])}
              </details>
            ),
          )}
        </div>
      );
    case "rebuild":
      if (lesson.type === "chapter")
        return (
          <Items
            items={[]}
            sets={[
              { label: "Remember", items: lesson.rebuild },
              { label: "Think it through", items: lesson.quiz },
            ]}
            data={data}
            act={act}
            finished={finished}
          />
        );
      return (
        <Items
          items={lesson.rebuild}
          data={data}
          act={act}
          serif={lesson.rebuild.every((i) => i.form === "finish-line")}
          finished={finished}
        />
      );
    case "quiz":
      return (
        <Items items={lesson.quiz} data={data} act={act} finished={finished} />
      );
    case "explain":
      return <Explain data={data} act={act} finished={finished} />;
    case "record":
      return <Record data={data} act={act} />;
  }
}

function Items({
  items: given,
  sets,
  data,
  act,
  serif = false,
  finished,
}: {
  items: ItemView[];
  /** labelled sets asked on one page, such as a chapter's Remember and Think it through */
  sets?: { label: string; items: ItemView[] }[];
  data: LessonPayload;
  act: Act;
  serif?: boolean;
  finished: boolean;
}) {
  const answers = data.progress?.answers ?? {};
  const all = sets ? sets.flatMap((x) => x.items) : given;
  // Barb, 7 Dec 2026: quick multiple choice first; typed recall is an optional extra, folded away
  const deep = all.some((i) => i.form !== "recall")
    ? all.filter((i) => i.form === "recall")
    : [];
  const items = all.filter((i) => !deep.includes(i));
  const done = items.filter((i) => answers[i.id]);
  const right = done.filter((i) => answers[i.id]!.correct);
  const card = (it: ItemView) => {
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
        {it.form === "recall" ? (
          <RecallItem
            id={it.id}
            answer={it.reason}
            marked={
              a && typeof a.choice === "number"
                ? MARKS[a.choice]?.mark
                : undefined
            }
            disabled={finished}
            onMark={(m) =>
              void act({
                kind: "answer",
                itemId: it.id,
                choice: MARKS.findIndex((x) => x.mark === m),
              })
            }
          />
        ) : it.form === "exercise" && it.problem ? (
          <ExerciseAnswer
            id={it.id}
            problem={it.problem}
            picked={typeof a?.choice === "number" ? a.choice : undefined}
            answer={typeof ans === "number" ? ans : undefined}
            disabled={finished}
            onCheck={(n) =>
              void act({ kind: "answer", itemId: it.id, choice: n })
            }
          />
        ) : it.form === "order" ? (
          <OrderItem
            label={it.prompt}
            options={it.options ?? []}
            picked={Array.isArray(a?.choice) ? a.choice : undefined}
            answer={Array.isArray(ans) ? ans : undefined}
            disabled={finished}
            onCheck={(order) =>
              void act({ kind: "answer", itemId: it.id, choice: order })
            }
          />
        ) : (
          <Options
            label={it.prompt}
            options={it.options ?? []}
            picked={picked}
            answer={typeof ans === "number" ? ans : undefined}
            serif={serif}
            two={!serif}
            onPick={(i) =>
              finished
                ? undefined
                : void act({ kind: "answer", itemId: it.id, choice: i })
            }
          />
        )}
        {a && (
          <div className="stack-s" aria-live="polite">
            <p className={`verdict ${a.correct ? "right" : "wrong"}`}>
              {it.form === "recall"
                ? `You marked: ${MARKS[a.choice as number]?.label ?? ""}.`
                : a.correct
                  ? "Yes."
                  : "Not quite."}
            </p>
            <div className="feedback">
              <Claims claims={it.reason} />
            </div>
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="stack">
      {sets
        ? sets.map((x) => {
            const quick = x.items.filter((i) => items.includes(i));
            return (
              quick.length > 0 && (
                <section key={x.label} className="stack" aria-label={x.label}>
                  <h3>{x.label}</h3>
                  {quick.map(card)}
                </section>
              )
            );
          })
        : items.map(card)}
      {done.length === items.length && (
        <p className="lead quick-score" aria-live="polite">
          {right.length} of {items.length} right.
        </p>
      )}
      {deep.length > 0 && (
        <details
          className="deep-fold hl-fold stack"
          open={deep.some((i) => answers[i.id])}
        >
          <summary>
            Optional: check my understanding in my own words ({deep.length}{" "}
            questions)
          </summary>
          <div className="stack">{deep.map(card)}</div>
        </details>
      )}
    </div>
  );
}

function Explain({
  data,
  act,
  finished,
}: {
  data: LessonPayload;
  act: Act;
  finished: boolean;
}) {
  const { lesson, progress } = data;
  const [text, setText] = useState(progress?.explanation ?? "");
  const [ticks, setTicks] = useState<number[]>(progress?.checklist ?? []);
  const [shown, setShown] = useState(progress?.checklist !== undefined);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const save = (t = text, c = ticks) =>
    finished ? undefined : void act({ kind: "explain", text: t, checklist: c });
  return (
    <div className="stack">
      <label htmlFor="explain-box">{lesson.explain.prompt}</label>
      <textarea
        id="explain-box"
        value={text}
        readOnly={finished}
        placeholder="Write it in your own words first."
        onChange={(e) => setText(e.target.value)}
        onBlur={() => save()}
      />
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
        {words < 15 && (
          <span className="muted small">
            Write at least a couple of sentences to unlock.
          </span>
        )}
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
                    const c = e.target.checked
                      ? [...ticks, i].sort()
                      : ticks.filter((x) => x !== i);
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
  const scored = (items: ItemView[]) =>
    `${items.filter((i) => answers[i.id]?.correct).length} of ${items.length}`;
  return (
    <div className="stack">
      <div className="card stack-s">
        <h3>Your guesses at the start</h3>
        {lesson.predict.map((p) => {
          const g = progress?.guesses[p.id];
          const a = data.revealed.predict[p.id];
          return (
            <p key={p.id}>
              {p.prompt} You guessed{" "}
              <strong>{g === undefined ? "nothing" : p.options[g]}</strong>.{" "}
              {a !== undefined &&
                (g === a
                  ? "That was right."
                  : `The answer was: ${p.options[a]}.`)}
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
            {Object.entries(progress?.work ?? {})
              .filter(
                ([k, v]) => k.startsWith("practice-") && typeof v === "string",
              )
              .map(([k, v]) => {
                const [r, t] = String(v).split("/");
                return (
                  <tr key={k}>
                    <td>Step-by-step practice</td>
                    <td>
                      {r} of {t} problems with every step right
                    </td>
                  </tr>
                );
              })}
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
                {progress?.explanation
                  ? `${progress.explanation.trim().split(/\s+/).length} words`
                  : "Not written"}
                {progress?.checklist
                  ? `, ${progress.checklist.length} of ${lesson.explain.checklist.length} key ideas`
                  : ""}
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
      <Verdict progress={progress} act={act} />
      {finished ? (
        <p className="verdict right" role="status">
          Saved on {shortDay(finished)}. {lesson.reviewCount} items come back on{" "}
          {due}. <Link to="/">Back to today</Link>
        </p>
      ) : (
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => void act({ kind: "finish" })}
          >
            Finish and save
          </button>
          <span className="muted small">
            Your answers are already saved as you go. Finishing schedules the
            review.
          </span>
        </div>
      )}
    </div>
  );
}

const TAG_NOTES: Record<string, (type: string) => string> = {
  text: () => "words you can check in the text itself",
  context: (type) =>
    type === "mechanism" || type === "skill" || type === "chapter"
      ? "what the sources say"
      : "scholarship",
  debated: () => "where sources disagree, named",
  reasoning: () => "a step of logic from those, not a new fact",
};
const TAG_NAMES: Record<string, string> = {
  text: "The text",
  context: "Context",
  debated: "Debated",
  reasoning: "My reasoning",
};

/** S5: how sourcing shows, and what each tag this lesson draws means. */
function TagLegend({ kinds, type }: { kinds: Set<string>; type: string }) {
  const used = Object.keys(TAG_NAMES).filter(
    (k) => kinds.has(k) && TAGS_SHOWN.has(k as "debated"),
  );
  const plain =
    type === "chapter"
      ? "comes from the chapter"
      : kinds.has("text") && !kinds.has("context")
        ? "comes from the text"
        : "comes from the sources";
  return (
    <p className="small muted">
      Each statement {plain}, with its numbered sources after it.
      {used.length > 0 && " Only the exceptions are tagged: "}
      {used.map((k, i) => (
        <span key={k}>
          <span className={`tag ${k}`}>{TAG_NAMES[k]}</span>
          {TAG_NOTES[k]!(type)}
          {i < used.length - 2 ? ", " : i === used.length - 2 ? ", and " : "."}
        </span>
      ))}
    </p>
  );
}

/** S3: a Mechanism lesson's system picture, or a Skill lesson's worked example or tile tray, stays above both the teaching and the trying. */
function PinnedSystem({
  data,
  act,
  focus,
  step,
}: {
  data: LessonPayload;
  act: Act;
  focus?: string | null;
  step: Shown;
}) {
  const b = data.lesson.learn.find((x) => x.id === data.lesson.anchor);
  // a chapter's argument is the Notes themselves in learn, and pinned above the highlights and fact check
  if (b?.block === "ArgumentMap")
    return step === "explore" ? <ArgumentMap block={b} pinned /> : null;
  if (
    !b ||
    (b.block !== "SystemPicture" &&
      b.block !== "WorkedExample" &&
      b.block !== "TileTray")
  )
    return null;
  const live: Live = {
    work: data.progress?.work ?? {},
    picks: data.revealed.picks,
    act,
    focus: focus ?? null,
  };
  return <BlockView block={b} sources={data.sources} live={live} />;
}

const VERDICTS = [
  ["worked", "It worked"],
  ["mixed", "Mixed"],
  ["did-not-work", "It did not work"],
] as const;

/** A8: one tap on how the lesson's shape worked for her, with an optional note. It steers what comes next. */
function Verdict({
  progress,
  act,
}: {
  progress: LessonPayload["progress"];
  act: Act;
}) {
  const [note, setNote] = useState(progress?.verdictNote ?? "");
  const v = progress?.verdict;
  return (
    <div className="card stack-s" aria-labelledby="h-verdict">
      <h3 id="h-verdict">How did this kind of lesson work for you?</h3>
      <div className="row" role="group" aria-label="Your verdict">
        {VERDICTS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={`btn ${v === k ? "" : "ghost"}`}
            aria-pressed={v === k}
            onClick={() =>
              void act({
                kind: "verdict",
                verdict: k,
                ...(note.trim() ? { note } : {}),
              })
            }
          >
            {label}
          </button>
        ))}
      </div>
      <label htmlFor="verdict-note" className="small muted">
        A note, if you want (optional)
      </label>
      <textarea
        id="verdict-note"
        className="short"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() =>
          v &&
          note !== (progress?.verdictNote ?? "") &&
          void act({
            kind: "verdict",
            verdict: v,
            ...(note.trim() ? { note } : {}),
          })
        }
      />
      {v && (
        <p className="small muted" role="status">
          Saved. Suggestions lean toward the kinds of lesson that work for you.
        </p>
      )}
    </div>
  );
}
