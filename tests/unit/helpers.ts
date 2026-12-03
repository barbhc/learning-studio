import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TopicContent } from "../../core/check.ts";
import { emptyRecord, type LearnerRecord } from "../../core/record.ts";
import { loadContent } from "../../server/content.ts";

/** The real content, loaded fresh, so a test can change its copy freely. */
export function realContent(): TopicContent[] {
  const { set, errors } = loadContent();
  if (errors.length) throw new Error(errors.join("\n"));
  return set;
}

export function bible(set = realContent()) {
  const t = set.find((x) => x.topic.id === "bible")!;
  return { set, t, topic: t.topic, lesson: t.lessons.find((l) => l.id === "six-proverbs")! };
}

export const tempDir = (name = "ls-test-") => mkdtempSync(join(tmpdir(), name));

/** A record with every source of the Bible topic approved at its current address. */
export function approvedRecord(day = "2026-12-03"): LearnerRecord {
  const r = emptyRecord(day, "America/Los_Angeles");
  const { topic } = bible();
  r.approvals.bible = {
    sources: Object.fromEntries(topic.sources.map((s) => [s.id, { status: "approved", on: day, url: s.url, history: [{ status: "approved", on: day }] }])),
    requests: [],
  };
  return r;
}
