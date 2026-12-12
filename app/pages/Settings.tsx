import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.ts";
import { contentFolderControl } from "../content-folder.ts";
import type { ContentWhere } from "../../server/app.ts";
import { LeftPage, RightPage } from "../duo/Pages.tsx";

/** T3: her daily time budget, and the review cap. */
export function SettingsPage() {
  const [seq, setSeq] = useState<number | null>(null);
  const [budget, setBudget] = useState(30);
  const [cap, setCap] = useState(10);
  const [msg, setMsg] = useState<string | null>(null);
  const [where, setWhere] = useState<ContentWhere | null>(null);
  const [folderMsg, setFolderMsg] = useState<string | null>(null);
  const load = () =>
    api.settings().then((r) => {
      setSeq(r.seq);
      setBudget(r.settings.budgetMinutes);
      setCap(r.settings.reviewCap);
      setWhere(r.content ?? null);
    }, (e: Error) => setMsg(e.message));
  useEffect(() => {
    void load();
  }, []);
  const folder = contentFolderControl();
  const pickFolder = async () => {
    if (!folder) return;
    try {
      const picked = await folder.pick();
      setFolderMsg(picked ? "Read the folder." : null);
      await load();
    } catch (err) {
      setFolderMsg((err as Error).message);
    }
  };
  const readAgain = async () => {
    if (!folder) return;
    await folder.refresh();
    setFolderMsg("Read the folder again.");
    await load();
  };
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
      {where && (
        <section className="card stack" aria-labelledby="content-where">
          <h2 id="content-where">Where lessons come from</h2>
          <p data-testid="content-where">{where.live ? `The live folder: ${where.where}` : `${where.where}`}</p>
          <p className="small muted">
            New books and lessons are copied into iCloud Drive, in Learning Studio, content. They show up here with no update to the app.
            {where.held > 0 ? ` The content check found ${where.held} problem(s); the lessons involved are held back.` : ""}
          </p>
          {where.canPick && folder && (
            <div className="row">
              <button type="button" className="btn" onClick={pickFolder}>
                {where.live ? "Choose another folder" : "Choose the content folder"}
              </button>
              {where.live && (
                <button type="button" className="btn" onClick={readAgain}>
                  Read it again
                </button>
              )}
              {folderMsg && (
                <span role="status" className="small">
                  {folderMsg}
                </span>
              )}
            </div>
          )}
        </section>
      )}
      </RightPage>
    </main>
  );
}
