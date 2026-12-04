import { normalise } from "./text.ts";

/**
 * Source notes are Markdown. Each passage a lesson relies on sits under a heading line
 * "## <locator>", such as "## 15:1" or "## tools-not-rules". Text before the first
 * heading is a preamble and is not a passage.
 */
export function parseNotes(md: string): Map<string, string> {
  const out = new Map<string, string>();
  let current: string | null = null;
  let buf: string[] = [];
  const flush = () => {
    if (current !== null) out.set(current, buf.join("\n").trim());
  };
  for (const line of md.split(/\r?\n/)) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m && m[1]) {
      flush();
      current = m[1];
      buf = [];
    } else if (current !== null) buf.push(line);
  }
  flush();
  return out;
}

/** Whether words appear in a passage, ignoring case, curly quotes and spacing. */
export function passageHas(passage: string | undefined, words: string): boolean {
  if (!passage) return false;
  return normalise(passage).includes(normalise(words));
}
