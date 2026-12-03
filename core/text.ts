import { z } from "zod";

/**
 * Every string a lesson, topic or record can hold is one of these kinds.
 * A bare z.string() is not allowed in any schema: tests/unit/schemas.test.ts
 * walks every schema and fails on a string that carries no kind.
 *
 * The kinds that a learner can see in a lesson:
 *   label    names a thing (a title, a part, an option). States nothing. 120 characters at most.
 *   question asks or instructs. States nothing.
 *   claim    the text of a Claim, which always carries a tag and a citation.
 *   quote    words copied from a source. The content check finds them in that source's notes.
 *
 * The kinds that a learner never sees as lesson content:
 *   id, locator, url, day, hash, timezone, words (Barb's own writing, in her record only).
 */
export type TextKind =
  | "label"
  | "question"
  | "claim"
  | "quote"
  | "id"
  | "locator"
  | "url"
  | "day"
  | "hash"
  | "timezone"
  | "words";

export const TEXT_KINDS: readonly TextKind[] = [
  "label",
  "question",
  "claim",
  "quote",
  "id",
  "locator",
  "url",
  "day",
  "hash",
  "timezone",
  "words",
];

export const LABEL_MAX = 120;

const kind = <T extends z.ZodString>(s: T, k: TextKind): T => s.meta({ textKind: k }) as T;

export const id = () => kind(z.string().regex(/^[a-z0-9-]+$/, "ids use a-z, 0-9 and -"), "id");
export const label = () => kind(z.string().min(1).max(LABEL_MAX), "label");
export const question = () => kind(z.string().min(1), "question");
export const claimText = () => kind(z.string().min(1), "claim");
export const quote = () => kind(z.string().min(1), "quote");
export const locator = () => kind(z.string().min(1), "locator");
export const url = () => kind(z.string().url(), "url");
export const day = () => kind(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "days are YYYY-MM-DD"), "day");
export const hash = () => kind(z.string().regex(/^[0-9a-f]{8,64}$/), "hash");
export const timezone = () => kind(z.string().min(1), "timezone");
export const words = () => kind(z.string(), "words");

/** Normalise text before comparing a quote with source notes: case, curly quotes, dashes and spacing. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}
