import { useState } from "react";

/**
 * An "order" item: she picks the steps one by one to build her order, then checks it.
 * `answer` is the right order as option indices, known only once she has answered.
 */
export function OrderItem({
  options,
  label,
  picked,
  answer,
  onCheck,
  disabled = false,
}: {
  options: string[];
  label: string;
  picked: number[] | undefined;
  answer: number[] | undefined;
  onCheck: (order: number[]) => void;
  disabled?: boolean;
}) {
  const [order, setOrder] = useState<number[]>([]);
  if (picked) {
    return (
      <div className="stack-s">
        <p className="micro">Your order</p>
        <ol className="seq">
          {picked.map((o, i) => {
            const ok = answer ? answer[i] === o : undefined;
            return (
              <li key={i} className={ok === undefined ? "" : ok ? "right" : "wrong"}>
                {options[o]}
                {ok === false && <span className="sr-only"> (not in this place)</span>}
              </li>
            );
          })}
        </ol>
        {answer && answer.some((o, i) => picked[i] !== o) && (
          <>
            <p className="micro">The right order</p>
            <ol className="seq">
              {answer.map((o) => (
                <li key={o}>{options[o]}</li>
              ))}
            </ol>
          </>
        )}
      </div>
    );
  }
  const left = options.map((_, i) => i).filter((i) => !order.includes(i));
  return (
    <div className="stack-s">
      <div className="options" role="group" aria-label={`${label}: pick the next step`}>
        {options.map((o, i) => (
          <button key={i} type="button" className="opt" disabled={disabled || order.includes(i)} onClick={() => setOrder([...order, i])}>
            {o}
          </button>
        ))}
      </div>
      <p className="micro">Your order</p>
      {order.length ? (
        <ol className="seq" aria-live="polite">
          {order.map((o) => (
            <li key={o}>{options[o]}</li>
          ))}
        </ol>
      ) : (
        <p className="small muted">Pick the first step above.</p>
      )}
      <div className="row">
        <button type="button" className="btn" disabled={disabled || left.length > 0} onClick={() => onCheck(order)}>
          Check order
        </button>
        <button type="button" className="btn ghost" disabled={!order.length} onClick={() => setOrder([])}>
          Start over
        </button>
      </div>
    </div>
  );
}
