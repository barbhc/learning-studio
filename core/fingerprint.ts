import type { ReviewItem } from "./schemas.ts";

/** FNV-1a, 32 bit, as 8 hex characters. Small and the same in the browser and on the server. */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * What a review item asks and what counts as right. When an edit changes any of these,
 * the item starts again in review and its history stays under the old fingerprint.
 */
export function fingerprint(item: ReviewItem): string {
  return fnv1a(
    JSON.stringify({
      form: item.form,
      prompt: item.prompt,
      cue: item.cue?.text ?? null,
      options: item.options ?? null,
      answer: item.answer,
      ...(item.drill ? { drill: item.drill } : {}), // only when present, so older items keep their fingerprints
    }),
  );
}
