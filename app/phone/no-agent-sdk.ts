/** The phone build has no Claude Agent SDK: the Ask box needs Claude on the Mac. See vite.config.ts. */
export const query = () => {
  throw new Error("The Ask box is not on the phone yet.");
};
