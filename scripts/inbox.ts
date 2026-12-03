/**
 * What waits on the authoring job, read from her record without changing it (docs/authoring.md).
 *   npm run inbox
 */
import { topicStage, writtenAhead } from "../core/stage.ts";
import { loadContent } from "../server/content.ts";
import { openStore } from "../server/store.ts";

const r = openStore().read();
const { set } = loadContent();
const out: string[] = [];

const waiting = r.inbox.filter((e) => e.status === "waiting");
out.push(`On her list (${waiting.length}):`);
for (const e of waiting) out.push(`  ${e.id} (${e.on}, ${e.from}): ${e.words}`);

for (const t of set) {
  const st = topicStage(t, r);
  const ap = r.approvals[t.topic.id];
  const asks = (ap?.requests ?? []).filter((q) => q.planRev === t.topic.planRev);
  out.push("", `${t.topic.id} (plan rev ${t.topic.planRev}): ${st.stage}`);
  for (const q of asks) out.push(`  she asked (${q.on}, ${q.kind}): ${q.words}`);
  if (st.stage === "writing" || st.stage === "ready") {
    const ahead = writtenAhead(t, r);
    const next = t.topic.path.find((e) => e.stage !== "ready");
    out.push(`  written ahead of her: ${ahead.length ? ahead.join(", ") : "none"}`);
    if (next && ahead.length < 2) out.push(`  next to write: ${next.lessonId} (${next.type})`);
  }
  if (st.stage === "new-source") out.push(`  ${st.lessonId} waits on ${st.waiting} source(s) she has not decided`);
}
console.log(out.join("\n"));
