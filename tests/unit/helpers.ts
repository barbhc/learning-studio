import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TopicContent } from "../../core/check.ts";
import { emptyRecord, type LearnerRecord } from "../../core/record.ts";
import { loadContent } from "../../server/content.ts";

/** All the real content, loaded fresh, so a test can change its copy freely. */
export function allContent(): TopicContent[] {
  const { set, errors } = loadContent();
  if (errors.length) throw new Error(errors.join("\n"));
  return set;
}

/**
 * The real content as the phase 3 to 5 tests were written against it: the Bible and wastewater
 * topics. Topics added since (mental math) have their own tests, so they do not move these counts.
 */
export function builtContent(): TopicContent[] {
  return allContent().filter((t) => t.topic.id === "bible" || t.topic.id === "wastewater");
}

/**
 * The real content narrowed to the Proverbs lesson and the sources it cites: the fixture the
 * phase 1 and 2 tests were written against, so new lessons do not move their counts.
 */
export function realContent(): TopicContent[] {
  const t = allContent().find((x) => x.topic.id === "bible")!;
  const lesson = t.lessons.find((l) => l.id === "six-proverbs")!;
  const used = new Set(lesson.sources);
  t.lessons = [lesson];
  t.topic.sources = t.topic.sources.filter((s) => used.has(s.id));
  t.topic.path = t.topic.path.filter((p) => p.lessonId === lesson.id);
  t.notes = new Map([...t.notes].filter(([k]) => used.has(k)));
  t.ideas = [];
  return [t];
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
