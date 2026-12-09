import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FLAG_AFTER } from "../../core/calendar.ts";
import { shortDay } from "../../core/dates.ts";
import type { ReviewAnswerPayload, ReviewCard, ReviewSessionPayload } from "../../core/view.ts";
import { api, ApiError } from "../api.ts";
import { ClaimContext, Claims } from "../components/Claim.tsx";
import { RecallItem } from "../components/RecallItem.tsx";
import { Options } from "../components/Options.tsx";
import { OrderItem } from "../components/OrderItem.tsx";
import { Sources } from "../components/Sources.tsx";
import { ExerciseAnswer } from "../components/SkillBlocks.tsx";
import { LeftPage, RightPage } from "../duo/Pages.tsx";
import { useDuoPose } from "../duo/useDuoPose.ts";

const TYPE: Record<string, string> = { literature: "Literature", story: "Story", mechanism: "Mechanism", skill: "Skill", chapter: "Book chapter" };
const spotLink = (c: ReviewCard) =>
  `/lessons/${c.topicId}/${c.lessonId}?block=${encodeURIComponent(c.item.spot.block)}${c.item.spot.item ? `&item=${encodeURIComponent(c.item.spot.item)}` : ""}`;

/** A review session (R1 to R8, R11): one item at a time, each answer saved at once. */
export function Review() {
  const pose = useDuoPose();
  const [data, setData] = useState<ReviewSessionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [seq, setSeq] = useState(0);
  const [results, setResults] = useState<Record<string, ReviewAnswerPayload>>({});
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    api.session().then(
      (d) => {
        setData(d);
        setSeq(d.seq);
      },
      (e: Error) => setError(e.message),
    );
  }, []);

  if (error)
    return (
      <main className="wrap">
        <p role="alert">{error}</p>
        <Link to="/">Back to today</Link>
      </main>
    );
  if (!data)
    return (
      <main className="wrap">
        <p className="muted">Loading…</p>
      </main>
    );

  const done = Object.keys(results).length;
  const finished = stopped || i >= data.cards.length;

  return (
    <main className="wrap paged">
      <LeftPage>
      <nav className="topbar" aria-label="Review">
        <Link to="/">Back to today</Link>
        <Link to="/review/calendar">Calendar</Link>
        {!finished && data.cards.length > 0 && (
          <button type="button" className="btn ghost" onClick={() => setStopped(true)}>
            Stop for today
          </button>
        )}
      </nav>
      {data.trying && (
        <p className="notice" role="status">
          Trying {shortDay(data.trying)} as today, on a copy of your record.
        </p>
      )}
      <header className="stack-s">
        <p className="micro">Review · {shortDay(data.today)}</p>
        <h1>Review</h1>
        {!finished && data.cards.length > 0 && (
          <p className="progress-line" aria-live="polite">
            Item {i + 1} of {data.cards.length}
          </p>
        )}
      </header>
      {pose === "open" && data.cards.length > 0 && (
        <section className="stack-s" aria-labelledby="h-in-review">
          <h2 id="h-in-review" className="lead">In this review</h2>
          <ol className="plain stack-s review-list">
            {data.cards.map((c, n) => {
              const r = results[`${c.topicId}/${c.item.id}`];
              return (
                <li key={`${c.topicId}/${c.item.id}`} aria-current={n === i && !finished ? "step" : undefined}>
                  <span className="micro">{r ? "Done" : n === i && !finished ? "Now" : "Waiting"}</span>
                  <span className="small">{c.lessonTitle} · {c.topicTitle}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      </LeftPage>
      <RightPage>
      {data.cards.length === 0 ? (
        <p className="card">Nothing is due today. Finished lessons send their items back here after two days.</p>
      ) : finished ? (
        <Summary data={data} results={results} stoppedAt={stopped ? i : undefined} />
      ) : (
        <CardView
          key={`${data.cards[i]!.topicId}/${data.cards[i]!.item.id}`}
          card={data.cards[i]!}
          seq={seq}
          result={results[`${data.cards[i]!.topicId}/${data.cards[i]!.item.id}`]}
          onAnswered={(r) => {
            setSeq(r.seq);
            setResults((x) => ({ ...x, [`${data.cards[i]!.topicId}/${data.cards[i]!.item.id}`]: r }));
          }}
          onSeq={setSeq}
          onNext={() => setI(i + 1)}
          last={i === data.cards.length - 1}
        />
      )}
      {done > 0 && !finished && <p className="small muted">Each answer is saved as you go. Stopping leaves the rest for tomorrow, with nothing lost.</p>}
      </RightPage>
    </main>
  );
}

function CardView({
  card,
  seq,
  result,
  onAnswered,
  onSeq,
  onNext,
  last,
}: {
  card: ReviewCard;
  seq: number;
  result: ReviewAnswerPayload | undefined;
  onAnswered: (r: ReviewAnswerPayload) => void;
  onSeq: (s: number) => void;
  onNext: () => void;
  last: boolean;
}) {
  const [picked, setPicked] = useState<number | undefined>();
  const [order, setOrder] = useState<number[]>([]);
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  const [retired, setRetired] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const claims = useMemo(() => [...card.claims, ...(result?.claims ?? [])], [card.claims, result]);
  const ctx = useMemo(() => ({ sources: new Map(card.sources.map((s) => [s.id, s])), claims: new Map(claims.map((c) => [c.id, c])) }), [card.sources, claims]);
  const it = card.item;
  /** Only the sources this answer rests on, keeping the lesson's numbers. */
  const cited = useMemo(() => {
    const inline = (result?.reason ?? []).flatMap((x) => ("see" in x ? [] : [x]));
    return new Set([...claims, ...inline].flatMap((c) => c.cite.map((x) => x.src)));
  }, [claims, result]);

  const send = async (a: { choice?: number | number[]; mark?: "got" | "partly" | "missed" }) => {
    try {
      onAnswered(await api.answer(seq, card.topicId, it.id, a));
    } catch (e) {
      setNotice(e instanceof ApiError && e.status === 409 ? "Your record changed in another window. Go back to Today and start the review again." : (e as Error).message);
    }
  };

  return (
    <ClaimContext.Provider value={ctx}>
      <article className="card stack" data-item={it.id}>
        <p className="micro">
          {TYPE[card.lessonType]} · {card.topicTitle} · {card.lessonTitle}
        </p>
        {it.cue ? (
          <>
            <p className="small muted">{it.prompt}</p>
            <p className="saying sm">{it.cue.text}</p>
          </>
        ) : (
          <h2 className="lead">{it.prompt}</h2>
        )}

        {it.form === "recall" ? (
          <RecallItem id={it.id} answer={it.reason} marked={result ? result.result : undefined} onMark={(m) => void send({ mark: m })} />
        ) : it.form === "explain" ? (
          <div className="stack">
            <label htmlFor="recall" className="small muted">
              Write it from memory first.
            </label>
            <textarea id="recall" value={text} onChange={(e) => setText(e.target.value)} readOnly={shown} />
            {!shown ? (
              <div className="row">
                <button type="button" className="btn" disabled={!text.trim()} onClick={() => setShown(true)}>
                  Compare with the key points
                </button>
              </div>
            ) : (
              <div className="grid-2">
                <div className="stack-s">
                  <p className="micro">The lesson's key points</p>
                  <Claims claims={(card.keyPoints ?? []).map((see) => ({ see }))} />
                </div>
                <div className="stack-s">
                  <p className="micro">What you wrote when you finished the lesson</p>
                  <p className="feedback">{card.firstExplanation || "You did not write one then."}</p>
                </div>
              </div>
            )}
            {shown && !result && (
              <div className="stack-s">
                <p>How did you do? You mark it; nothing grades your writing.</p>
                <div className="self-marks" role="group" aria-label="Mark yourself">
                  <button type="button" className="btn" onClick={() => send({ mark: "got" })}>
                    Got it
                  </button>
                  <button type="button" className="btn ghost" onClick={() => send({ mark: "partly" })}>
                    Partly
                  </button>
                  <button type="button" className="btn ghost" onClick={() => send({ mark: "missed" })}>
                    Missed it
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : it.form === "exercise" && it.problem ? (
          <ExerciseAnswer
            id={it.id}
            problem={it.problem}
            picked={picked}
            answer={result && typeof result.answer === "number" ? result.answer : undefined}
            onCheck={(n) => {
              if (picked !== undefined) return;
              setPicked(n);
              void send({ choice: n });
            }}
          />
        ) : it.form === "order" ? (
          <OrderItem
            label={it.prompt}
            options={it.options ?? []}
            picked={result ? order : undefined}
            answer={result && Array.isArray(result.answer) ? result.answer : undefined}
            onCheck={(o) => {
              setOrder(o);
              void send({ choice: o });
            }}
          />
        ) : (
          <Options
            label={it.prompt}
            options={it.options ?? []}
            picked={picked}
            answer={result && typeof result.answer === "number" ? result.answer : undefined}
            serif={it.form === "finish-line"}
            two={it.form !== "finish-line"}
            onPick={(n) => {
              if (picked !== undefined) return;
              setPicked(n);
              void send({ choice: n });
            }}
          />
        )}

        {notice && (
          <p className="notice" role="alert">
            {notice}
          </p>
        )}

        {result && (
          <div className="stack" aria-live="polite">
            <p className={`verdict ${result.result === "got" ? "right" : "wrong"}`}>
              {result.result === "got" ? "Yes." : result.result === "partly" ? "Partly." : "Not this time."} It comes back on {shortDay(result.nextDue)}.
            </p>
            <div className="feedback">
              <Claims claims={result.reason} />
            </div>
            {result.missStreak >= FLAG_AFTER && (
              <p className="flag" role="note" data-flag>
                You have missed this {result.missStreak} times in a row. Going back over that part of the lesson may help more than another try.{" "}
                <Link to={spotLink(card)} target="_blank" rel="noopener">
                  Reopen that part of the lesson
                </Link>
              </p>
            )}
            <div className="row">
              <button type="button" className="btn" onClick={onNext}>
                {last ? "Finish" : "Next item"}
              </button>
              <Link className="btn ghost" to={spotLink(card)} target="_blank" rel="noopener">
                Open this in the lesson
              </Link>
              <button
                type="button"
                className="btn ghost"
                disabled={retired}
                onClick={async () => {
                  const r = await api.retire(result.seq, card.topicId, it.id, true);
                  onSeq(r.seq);
                  setRetired(true);
                }}
              >
                {retired ? "Retired: it won't come back" : "Don't show this again"}
              </button>
            </div>
          </div>
        )}
        {result && <Sources sources={card.sources.filter((x) => cited.has(x.id))} />}
      </article>
    </ClaimContext.Provider>
  );
}

function Summary({ data, results, stoppedAt }: { data: ReviewSessionPayload; results: Record<string, ReviewAnswerPayload>; stoppedAt?: number }) {
  const all = Object.values(results);
  const got = all.filter((r) => r.result === "got").length;
  const left = data.cards.length - all.length;
  return (
    <div className="card stack-s" role="status">
      <h2 className="lead">{stoppedAt !== undefined ? "Stopped for today" : "Done for today"}</h2>
      <p>
        {all.length} answered, {got} right.
        {left > 0 ? ` ${left} left for tomorrow, with nothing lost.` : ""}
        {data.moreWaiting > 0 ? ` ${data.moreWaiting} more were already waiting; they come first tomorrow.` : ""}
      </p>
      <p>
        <Link to="/">Back to today</Link>
      </p>
    </div>
  );
}
