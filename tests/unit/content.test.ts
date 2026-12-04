import { describe, expect, it } from "vitest";
import { checkContent } from "../../core/check.ts";
import type { Claim } from "../../core/schemas.ts";
import { approvedRecord, bible } from "./helpers.ts";

const run = (mutate: (b: ReturnType<typeof bible>) => void, opts = {}) => {
  const b = bible();
  mutate(b);
  return checkContent(b.set, opts);
};
const desk = (b: ReturnType<typeof bible>) => {
  const d = b.lesson.explore.find((x) => x.block === "ReadingDesk");
  if (d?.block !== "ReadingDesk") throw new Error("no desk");
  return d;
};
const howClaims = (b: ReturnType<typeof bible>): Claim[] => {
  const h = b.lesson.learn.find((x) => x.id === "how");
  if (h?.block !== "Claims") throw new Error("no how");
  return h.props.claims;
};

describe("content check", () => {
  it("S5 Six Proverbs, Read Slowly passes the content check", () => {
    expect(run(() => {})).toEqual([]);
  });

  it("S5 a claim that points at a passage missing from the notes fails", () => {
    const e = run((b) => (howClaims(b)[0]!.cite[0]!.at = "no-such-passage"));
    expect(e.join("\n")).toMatch(/how-1 points at "no-such-passage"/);
  });

  it("S5 a claim citing a source the lesson does not list fails", () => {
    const e = run((b) => (howClaims(b)[0]!.cite[0]!.src = "brit-prov-x"));
    expect(e.join("\n")).toMatch(/not one of the lesson's sources/);
  });

  it("S5 words shown as the text must be found in the source's notes", () => {
    const e = run((b) => (desk(b).props.passages[0]!.lines[0]![0]!.t = "A soft "));
    expect(e.join("\n")).toMatch(/passage p-15-1 line 1: .* is not found in web at 15:1/);
  });

  it("S5 a finish-line answer must be the real line", () => {
    const e = run((b) => (b.lesson.rebuild[0]!.answer = 1));
    expect(e.join("\n")).toMatch(/review item fl-15-1 answer: .* is not found/);
  });

  it("S5 reasoning that does not lead back to a sourced claim fails", () => {
    const e = run((b) => {
      const n = desk(b).props.passages[0]!.weigh.notes;
      n[1]!.basedOn = ["p-15-1-n2"]; // based only on itself
    });
    expect(e.join("\n")).toMatch(/reasoning claim p-15-1-n2 does not lead back to a sourced claim/);
  });

  it("S5 notes changed since they were checked fail until rehashed", () => {
    const e = run((b) => (b.t.notes.get("wilkin")!.hash = "0000000000000000"));
    expect(e.join("\n")).toMatch(/source wilkin: notesHash does not match/);
  });

  it("S5 a source a claim rests on must have been read in full", () => {
    const e = run((b) => (b.topic.sources.find((s) => s.id === "wilkin")!.readInFull = false));
    expect(e.join("\n")).toMatch(/rests on source wilkin, which was not read in full/);
  });

  it("S2 the learn step must explain before the work starts", () => {
    const e = run((b) => (b.lesson.learn = b.lesson.learn.filter((x) => x.block !== "Claims")));
    expect(e.join("\n")).toMatch(/needs a Claims block/);
  });

  it("S3 the anchor of a Literature lesson is its reading desk", () => {
    expect(run((b) => (b.lesson.anchor = "how")).join("\n")).toMatch(/a Claims block cannot be the anchor of a literature lesson/);
    expect(run((b) => (b.lesson.anchor = "nowhere")).join("\n")).toMatch(/anchor nowhere is not a block/);
  });

  it("L1 a lesson's type must match its place on the path", () => {
    const e = run((b) => (b.topic.path[0]!.type = "story"));
    expect(e.join("\n")).toMatch(/is type literature but the path says story/);
  });

  it("S4 every review item's answer is in range and every reason exists", () => {
    expect(run((b) => (b.lesson.quiz[0]!.answer = 9)).join("\n")).toMatch(/answer is out of range/);
    expect(run((b) => (b.lesson.quiz[1]!.reason = [{ see: "ghost" }])).join("\n")).toMatch(/refers to claim ghost/);
    expect(run((b) => (b.lesson.review.use = ["ghost"])).join("\n")).toMatch(/review uses ghost/);
  });

  it("A1 with her record, a ready lesson whose sources she has not approved is reported", () => {
    const b = bible();
    const r = approvedRecord();
    expect(checkContent(b.set, { record: r })).toEqual([]);
    delete r.approvals.bible!.sources.krol;
    expect(checkContent(b.set, { record: r }).join("\n")).toMatch(/waiting on her approval of krol \(proposed\)/);
  });

  it("A1 an authoring branch may change only content/", () => {
    const e = run(() => {}, { changedFiles: ["content/topics/bible/topic.json", "server/app.ts"] });
    expect(e).toEqual(["authoring branch: server/app.ts is outside content/"]);
  });
});
