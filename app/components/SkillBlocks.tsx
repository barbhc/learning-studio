import { useRef, useState } from "react";
import { answerLabel, inWords, problemOf, readNumber, work, type Problem, type Worked } from "../../core/drills.ts";
import type { Block } from "../../core/schemas.ts";
import { ClaimView } from "./Claim.tsx";
import { Options } from "./Options.tsx";
import type { Live } from "./StoryBlocks.tsx";
import { Tile, TileRow } from "./Tile.tsx";

type Of<N extends Block["block"]> = Extract<Block, { block: N }>;

/**
 * The tape: a problem worked as a ladder of smaller problems, one line per step. The dots under a
 * line count the digits she has to hold at that point, which shrink as she goes.
 */
export function Tape({ worked, label, upTo }: { worked: Worked; label: string; upTo?: number }) {
  const rows = upTo === undefined ? worked.tape : worked.tape.slice(0, upTo);
  return (
    <div className="tape" aria-label={label}>
      <p className="micro">{label}</p>
      <ol className="tape-rows">
        {rows.map((r, i) => (
          <li key={i} className={`tape-row${r.final ? " final" : ""}`}>
            <div>
              <span className="tape-sum">
                {r.final ? "= " : ""}
                {r.line}
              </span>
              {r.held ? (
                <span className="held" role="img" aria-label={`${r.held} digits to hold`}>
                  {Array.from({ length: r.held }, (_, j) => (
                    <i key={j} />
                  ))}
                </span>
              ) : null}
            </div>
            {r.note && <span className="tape-note">{r.note}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Skill anchor (S3): the worked example from the source, and how to say it. */
export function WorkedExample({ block }: { block: Of<"WorkedExample"> }) {
  const { heading, drill, a, b, say } = block.props;
  const worked = work({ drill, a, b });
  return (
    <section className="card stack-s worked" id={block.id} data-anchor="worked">
      {worked.tiles ? (
        <div className="stack-s">
          <p className="micro">{heading ?? "Worked example"}</p>
          <p className="problem words">{worked.head}</p>
          <TileRow tiles={worked.tiles} named />
        </div>
      ) : inWords(worked.head) ? (
        <div className="stack-s">
          <p className="micro">{heading ?? "Worked example"}</p>
          <p className="problem words">{worked.head}</p>
          <Tape worked={worked} label="Each line is a smaller problem" />
        </div>
      ) : (
        <Tape worked={worked} label={heading ?? "Worked example: each line is a smaller problem"} />
      )}
      <ClaimView claim={say} className="say" />
    </section>
  );
}

/**
 * Tile anchor (S3): every tile laid out by group, with one cited sentence per row. It stays in
 * view while she learns and practises.
 */
export function TileTray({ block }: { block: Of<"TileTray"> }) {
  const { heading, rows } = block.props;
  return (
    <section className="card stack-s tray" id={block.id} data-anchor="tray" aria-label={heading ?? "The tiles"}>
      <p className="micro">{heading ?? "The tiles"}</p>
      {rows.map((r) => (
        <div key={r.claim.id} className="tray-row">
          <h4 className="tray-name">{r.name}</h4>
          <ul className="tray-tiles" aria-label={r.name}>
            {r.tiles.map((t) => (
              <li key={t}>
                <Tile t={t} size="s" />
              </li>
            ))}
          </ul>
          <ClaimView claim={r.claim} className="small" />
        </div>
      ))}
    </section>
  );
}

const freshSeed = () => `${Date.now()}-${Math.random()}`;

/** A number box with its mark. Enter moves on to the next box, or checks after the last one. */
function NumberBox({
  id,
  label,
  value,
  mark,
  onChange,
  onEnter,
  disabled,
  inputRef,
}: {
  id: string;
  label: string;
  value: string;
  mark?: "ok" | "no" | undefined;
  onChange: (v: string) => void;
  onEnter: () => void;
  disabled?: boolean;
  inputRef?: (el: HTMLInputElement | null) => void;
}) {
  return (
    <div className="num-step">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        ref={inputRef}
        className={`numin ${mark ?? ""}`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        disabled={disabled}
        aria-invalid={mark === "no" ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          }
        }}
      />
      <span className={`mark ${mark ?? ""}`} aria-hidden="true">
        {mark === "ok" ? "✓" : mark === "no" ? "✗" : ""}
      </span>
    </div>
  );
}

/**
 * Practice with app-graded steps (L4). She picks a kind of problem, types each step, and the app
 * marks every step and then shows the model tape beside her answers. Problems are fresh each time.
 */
export function Practice({ block, live }: { block: Of<"Practice">; live?: Live | undefined }) {
  const { levels, heading } = block.props;
  const key = `practice-${block.id}`;
  const [lv, setLv] = useState(0);
  const [problem, setProblem] = useState<Problem>(() => problemOf(levels[0]!.drill, freshSeed()));
  const [vals, setVals] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const saved = typeof live?.work[key] === "string" ? (live.work[key] as string).split("/").map(Number) : [0, 0];
  const [tally, setTally] = useState({ right: saved[0] || 0, tried: saved[1] || 0 });
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const worked = work(problem);
  const words = worked.answerText !== undefined; // a tile or table question, not a sum
  const level = levels[lv]!;

  const next = (to = lv) => {
    setLv(to);
    setProblem(problemOf(levels[to]!.drill, freshSeed()));
    setVals([]);
    setChecked(false);
  };
  const marks = worked.steps.map((s, i) => (checked ? (readNumber(vals[i] ?? "") === s.ans ? "ok" : "no") : undefined));
  const allRight = marks.every((m) => m === "ok");
  const check = (v = vals) => {
    if (checked) return;
    setChecked(true);
    const ok = worked.steps.every((s, i) => readNumber(v[i] ?? "") === s.ans);
    const t = { right: tally.right + (ok ? 1 : 0), tried: tally.tried + 1 };
    setTally(t);
    void live?.act({ kind: "work", key, value: `${t.right}/${t.tried}` });
  };

  return (
    <section className="card stack" id={block.id} data-practice>
      {heading && <h3>{heading}</h3>}
      <div className="stops" role="group" aria-label="Kind of problem">
        {levels.map((l, i) => (
          <button key={l.drill} type="button" className="stop" aria-pressed={i === lv} onClick={() => next(i)}>
            {l.name}
          </button>
        ))}
      </div>
      <p className="small muted">{level.note}</p>
      <div className="practice">
        <div className="stack-s">
          <p className={`problem${words ? " words" : ""}`} aria-live="polite">
            {worked.head}
          </p>
          {worked.tiles && <TileRow tiles={worked.tiles} named={checked} size={worked.tiles.length > 1 ? "m" : "l"} />}
          {worked.steps.map((s, i) =>
            s.options ? (
              // a pick: choosing an option is her answer, and the last pick checks at once
              <Options
                key={`${problem.a}-${problem.b}-${i}`}
                label={s.q}
                options={s.options}
                picked={vals[i] === undefined ? undefined : Number(vals[i])}
                answer={checked ? s.ans : undefined}
                two={false}
                onPick={(o) => {
                  const v = Object.assign([...vals], { [i]: String(o) });
                  setVals(v);
                  if (i + 1 === worked.steps.length) check(v);
                }}
              />
            ) : (
            <NumberBox
              key={`${problem.a}-${problem.b}-${i}`}
              id={`${block.id}-st${i}`}
              label={s.q}
              value={vals[i] ?? ""}
              mark={marks[i]}
              disabled={checked}
              inputRef={(el) => (boxes.current[i] = el)}
              onChange={(v) => setVals((old) => Object.assign([...old], { [i]: v }))}
              onEnter={() => (i + 1 < worked.steps.length ? boxes.current[i + 1]?.focus() : check())}
            />
            ),
          )}
          <div className="row">
            {!checked ? (
              !worked.steps.every((s) => s.options) && (
                <button type="button" className="btn" onClick={() => check()}>
                  Check
                </button>
              )
            ) : (
              <button type="button" className="btn" onClick={() => next()}>
                Another one
              </button>
            )}
            <span className="progress-line" aria-live="polite">
              {tally.tried ? `${tally.right} of ${tally.tried} right` : ""}
            </span>
          </div>
          {checked && (
            <p className={`verdict ${allRight ? "right" : "wrong"}`} aria-live="polite">
              {words
                ? allRight
                  ? `Right: ${worked.answerText}. Try another.`
                  : `The answer: ${worked.answerText}. Try another.`
                : allRight
                  ? "Every step right. Say the running totals aloud and try another."
                  : `Compare each line with the model. The answer is ${worked.answer}.`}
            </p>
          )}
        </div>
        {!words && <Tape worked={worked} label={checked ? "The model, beside your answers" : "The model appears here after you check"} upTo={checked ? undefined : 1} />}
      </div>
    </section>
  );
}

/**
 * An exercise item (L4): a fresh problem, answer only, typed. Used in rebuild, quiz, warm-ups and
 * review. The server marks it; once marked, the model tape shows how it goes.
 */
export function ExerciseAnswer({
  id,
  problem,
  picked,
  answer,
  disabled,
  onCheck,
}: {
  id: string;
  problem: Problem;
  picked: number | undefined;
  answer: number | undefined;
  disabled?: boolean;
  onCheck: (n: number) => void;
}) {
  const [val, setVal] = useState(picked === undefined ? "" : String(picked));
  const [bad, setBad] = useState(false);
  const worked = work(problem);
  const done = picked !== undefined;
  const mark = done && answer !== undefined ? (picked === answer ? "ok" : "no") : undefined;
  const pick = worked.steps.length === 1 ? worked.steps[0]!.options : undefined;
  if (worked.answerText !== undefined) {
    // a tile or table question: any tiles, then a pick or a typed number; once marked, the answer in words
    const named = done && answer !== undefined;
    return (
      <div className="stack-s">
        <p className="problem words">{worked.head}</p>
        {worked.tiles && <TileRow tiles={worked.tiles} named={named} />}
        {pick ? (
          <Options label={worked.head} options={pick} picked={picked} answer={answer} two={false} onPick={(i) => (done || disabled ? undefined : onCheck(i))} />
        ) : (
          <TypedAnswer id={id} label={answerLabel(worked)} picked={picked} mark={mark} disabled={disabled} onCheck={onCheck} />
        )}
        {named && <p className="small">The answer: {worked.answerText}.</p>}
      </div>
    );
  }
  const send = () => {
    const n = readNumber(val);
    if (n === null || n < 0) return setBad(true);
    setBad(false);
    onCheck(n);
  };
  const asked = inWords(worked.head);
  return (
    <div className="stack-s">
      {asked && <p className="problem words">{worked.head}</p>}
      <div className="num-step">
        <label htmlFor={`ex-${id}`} className={asked ? undefined : "problem"}>
          {asked ? answerLabel(worked) : `${worked.head} =`}
        </label>
        <input
          id={`ex-${id}`}
          className={`numin ${mark ?? ""}`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={val}
          disabled={done || disabled}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (!done) send();
            }
          }}
        />
        <span className={`mark ${mark ?? ""}`} aria-hidden="true">
          {mark === "ok" ? "✓" : mark === "no" ? "✗" : ""}
        </span>
      </div>
      {!done && (
        <div className="row">
          <button type="button" className="btn" disabled={disabled || !val.trim()} onClick={send}>
            Check
          </button>
          {bad && <span className="small verdict wrong">Type a whole number.</span>}
        </div>
      )}
      {done && answer !== undefined && (
        <details className="fold">
          <summary>{picked === answer ? "See the model tape" : `It is ${answer}. See how it goes`}</summary>
          <Tape worked={worked} label="The model" />
        </details>
      )}
    </div>
  );
}

/** A typed whole number with a Check button, for a tile question that asks for a count. */
function TypedAnswer({
  id,
  label,
  picked,
  mark,
  disabled,
  onCheck,
}: {
  id: string;
  label: string;
  picked: number | undefined;
  mark: "ok" | "no" | undefined;
  disabled?: boolean | undefined;
  onCheck: (n: number) => void;
}) {
  const [val, setVal] = useState(picked === undefined ? "" : String(picked));
  const [bad, setBad] = useState(false);
  const done = picked !== undefined;
  const send = () => {
    const n = readNumber(val);
    if (n === null || n < 0) return setBad(true);
    setBad(false);
    onCheck(n);
  };
  return (
    <>
      <NumberBox id={`ex-${id}`} label={label} value={val} mark={mark} disabled={done || disabled} onChange={setVal} onEnter={() => (done ? undefined : send())} />
      {!done && (
        <div className="row">
          <button type="button" className="btn" disabled={disabled || !val.trim()} onClick={send}>
            Check
          </button>
          {bad && <span className="small verdict wrong">Type a whole number.</span>}
        </div>
      )}
    </>
  );
}
