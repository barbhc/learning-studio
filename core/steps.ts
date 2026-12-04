/** The steps of a lesson, in order. Kept free of zod so the page can import it without the schema library. */
export const STEPS = ["guess", "learn", "explore", "rebuild", "quiz", "explain", "record", "done"] as const;
export type Step = (typeof STEPS)[number];
