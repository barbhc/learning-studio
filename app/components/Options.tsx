/** A row of answer buttons. Once answered, the right one and her pick are marked and the buttons lock. */
export function Options({
  options,
  picked,
  answer,
  onPick,
  serif = false,
  label,
  two = true,
}: {
  options: string[];
  picked: number | undefined;
  answer: number | undefined | null; // undefined: not revealed; null: no marked answer
  onPick: (i: number) => void;
  serif?: boolean;
  label: string;
  two?: boolean;
}) {
  const done = picked !== undefined;
  return (
    <div className={`options ${two ? "two" : ""}`} role="group" aria-label={label}>
      {options.map((o, i) => {
        let cls = "opt";
        if (serif) cls += " serif";
        if (done && typeof answer === "number" && i === answer) cls += " right";
        else if (done && i === picked) cls += answer === null || answer === undefined ? " picked" : " wrong";
        return (
          <button key={i} type="button" className={cls} disabled={done} aria-pressed={done ? i === picked : undefined} onClick={() => onPick(i)}>
            {o}
          </button>
        );
      })}
    </div>
  );
}
