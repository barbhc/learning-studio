import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.ts";
import { LeftPage, RightPage } from "../duo/Pages.tsx";

/** T3: her daily time budget, and the review cap. */
export function SettingsPage() {
  const [seq, setSeq] = useState<number | null>(null);
  const [budget, setBudget] = useState(30);
  const [cap, setCap] = useState(10);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    api.settings().then((r) => {
      setSeq(r.seq);
      setBudget(r.settings.budgetMinutes);
      setCap(r.settings.reviewCap);
    }, (e: Error) => setMsg(e.message));
  }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (seq === null) return;
    try {
      const r = await api.saveSettings(seq, budget, cap);
      setSeq(r.seq);
      setMsg("Saved.");
    } catch (err) {
      setMsg((err as Error).message);
    }
  };
  return (
    <main className="wrap paged">
      <LeftPage>
      <nav className="topbar">
        <Link to="/">Back to today</Link>
      </nav>
      <h1>Settings</h1>
      </LeftPage>
      <RightPage>
      <form className="card stack" onSubmit={save}>
        <div className="field">
          <label htmlFor="budget">Minutes a day</label>
          <input id="budget" type="number" min={5} max={240} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
          <p className="small muted">Today adds up review and one lesson against this. Going over never hides either; it only tells you.</p>
        </div>
        <div className="field">
          <label htmlFor="cap">Review items a day, at most</label>
          <input id="cap" type="number" min={1} max={50} value={cap} onChange={(e) => setCap(Number(e.target.value))} />
          <p className="small muted">Ten is about six minutes. Anything over waits for the next day, oldest first.</p>
        </div>
        <div className="row">
          <button type="submit" className="btn" disabled={seq === null}>
            Save
          </button>
          {msg && (
            <span role="status" className="small">
              {msg}
            </span>
          )}
        </div>
      </form>
      </RightPage>
    </main>
  );
}
