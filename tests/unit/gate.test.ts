import { describe, expect, it } from "vitest";
import { lessonAvailability, sourceStatus } from "../../core/gate.ts";
import { emptyRecord } from "../../core/record.ts";
import { approvedRecord, bible } from "./helpers.ts";

describe("approval gate", () => {
  it("A1 a lesson stays closed until every source it cites is approved", () => {
    const { topic, lesson } = bible();
    const none = lessonAvailability(topic, lesson, emptyRecord("2026-12-03", "UTC"));
    expect(none.ok).toBe(false);
    if (!none.ok && none.reason === "sources") expect(none.waiting.map((w) => w.source.id)).toEqual(lesson.sources);
    expect(lessonAvailability(topic, lesson, approvedRecord()).ok).toBe(true);
  });

  it("A1 a rejected source keeps the lesson closed", () => {
    const { topic, lesson } = bible();
    const r = approvedRecord();
    r.approvals.bible!.sources.krol!.status = "rejected";
    const a = lessonAvailability(topic, lesson, r);
    expect(a).toMatchObject({ ok: false, reason: "sources", waiting: [{ status: "rejected" }] });
  });

  it("A1 an approval lapses when the source's address changes", () => {
    const { topic, lesson } = bible();
    const r = approvedRecord();
    const wilkin = topic.sources.find((s) => s.id === "wilkin")!;
    wilkin.url = "https://www.thegospelcoalition.org/article/moved/";
    expect(sourceStatus(r, "bible", wilkin)).toBe("lapsed");
    expect(lessonAvailability(topic, lesson, r).ok).toBe(false);
  });

  it("A1 a lesson not marked ready is never offered", () => {
    const { topic, lesson } = bible();
    topic.path[0]!.stage = "drafted";
    expect(lessonAvailability(topic, lesson, approvedRecord())).toEqual({ ok: false, reason: "not-ready" });
  });

  it("A1 a plan she has not accepted in its current form keeps lessons closed", () => {
    const { topic, lesson } = bible();
    const r = approvedRecord();
    r.approvals.bible!.plan = { accepted: true, on: "2026-12-03", planRev: topic.planRev + 1 };
    expect(lessonAvailability(topic, lesson, r)).toEqual({ ok: false, reason: "plan" });
  });
});
