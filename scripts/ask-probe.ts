/**
 * Ask probe (spec: "The Ask box"): checks, before phase 2 is built, that the Agent SDK can answer on
 * this Mac with Barb's own Claude sign-in, with no tools, and that its answer comes back as parts
 * whose quotes are found in the lesson's source notes. Nothing is saved to her record.
 *   npm run ask-probe -- "Is Proverbs 22:6 a promise?"
 */
import { passageHas } from "../core/notes.ts";
import { loadContent } from "../server/content.ts";

const question = process.argv.slice(2).join(" ").trim() || "Is Proverbs 22:6 a promise?";
const { set } = loadContent();
const t = set.find((x) => x.topic.id === "bible");
const lesson = t?.lessons.find((l) => l.id === "six-proverbs");
if (!t || !lesson) {
  console.error("Six Proverbs, Read Slowly was not found in content/.");
  process.exit(1);
}

let sdk: typeof import("@anthropic-ai/claude-agent-sdk");
try {
  sdk = await import("@anthropic-ai/claude-agent-sdk");
} catch {
  console.error("The Agent SDK is not installed. Run npm install (it is an optional dependency).");
  process.exit(1);
}

const notes = lesson.sources
  .map((sid) => {
    const n = t.notes.get(sid);
    return n ? [...n.passages].map(([at, text]) => `[${sid} @ ${at}]\n${text}`).join("\n\n") : "";
  })
  .join("\n\n");

const schema = {
  type: "object",
  properties: {
    covered: { type: "boolean" },
    parts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          kind: { type: "string", enum: ["text", "context", "debated", "reasoning"] },
          src: { type: "string" },
          at: { type: "string" },
          quote: { type: "string", description: "A few words copied exactly from the note at src @ at" },
        },
        required: ["text", "kind", "src", "at", "quote"],
      },
    },
  },
  required: ["covered", "parts"],
};

const prompt = `You are the tutor inside a lesson called "${lesson.title}". Answer the learner's question using ONLY the source notes below.
Each part of your answer rests on one note: give its source id (src), its locator (at), and a short quote copied exactly from that note.
If the notes do not cover the question, set covered to false and return no parts. Where sources disagree, give each side by name.

SOURCE NOTES
${notes}

QUESTION
${question}`;

const started = Date.now();
let result: { covered: boolean; parts: { text: string; kind: string; src: string; at: string; quote: string }[] } | undefined;
try {
  for await (const m of sdk.query({
    prompt,
    options: { tools: [], maxTurns: 3, settingSources: [], persistSession: false, outputFormat: { type: "json_schema", schema } },
  })) {
    if (m.type === "result") {
      if (m.subtype !== "success") throw new Error(`the SDK stopped with ${m.subtype}`);
      result = m.structured_output as typeof result;
    }
  }
} catch (e) {
  console.error(`The call failed: ${(e as Error).message}`);
  console.error("If this says you are not signed in, run claude once in Terminal and sign in, then try again.");
  process.exit(1);
}
if (!result) {
  console.error("No structured answer came back.");
  process.exit(1);
}

console.log(`Answered in ${((Date.now() - started) / 1000).toFixed(1)}s. Covered: ${result.covered}.`);
let bad = 0;
for (const p of result.parts) {
  const passage = t.notes.get(p.src)?.passages.get(p.at);
  const ok = lesson.sources.includes(p.src) && passageHas(passage, p.quote);
  if (!ok) bad++;
  console.log(`${ok ? "ok " : "BAD"} [${p.kind}] ${p.text}\n      ${p.src} @ ${p.at}: "${p.quote}"`);
}
console.log(bad ? `${bad} part(s) would be dropped: their quote is not in the notes.` : "Every part's quote was found in the notes.");
process.exit(bad && !result.parts.length ? 1 : 0);
