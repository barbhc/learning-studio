import type { TopicContent } from "./check.ts";
import { planAccepted, sourceStatus, type SourceStatus } from "./gate.ts";
import type { LearnerRecord } from "./record.ts";
import type { PathEntry, Source } from "./schemas.ts";

/** A plan waiting on her: the path as proposed, and whether she had accepted an earlier revision. */
export type PendingPlan = {
  planRev: number;
  changed: boolean; // she accepted an earlier revision; this one came back to her
  path: Pick<PathEntry, "lessonId" | "title" | "type" | "minutes" | "onPath" | "typeReason">[];
};

/** A source waiting on her, with the written lessons it holds back. */
export type PendingSource = Source & { status: Extract<SourceStatus, "proposed" | "lapsed">; holds: string[] };

export type PendingTopic = { id: string; title: string; plan?: PendingPlan; sources: PendingSource[] };
export type Approvals = { count: number; topics: PendingTopic[] };

/**
 * A10: everything that waits on her approval, across every topic, in one list. A plan waits until
 * she accepts its current revision; a source waits while it is undecided, or after its address
 * changed. Rejected sources are decided, so they are not listed. Topics she turned down are skipped.
 */
export function pendingApprovals(content: TopicContent[], record: LearnerRecord): Approvals {
  const topics: PendingTopic[] = [];
  for (const t of content) {
    if (record.topics[t.topic.id]?.placement === "declined") continue;
    const plan: PendingPlan | undefined = planAccepted(t.topic, record)
      ? undefined
      : {
          planRev: t.topic.planRev,
          changed: !!record.approvals[t.topic.id]?.plan,
          path: t.topic.path.map(({ lessonId, title, type, minutes, onPath, typeReason }) => ({ lessonId, title, type, minutes, onPath, typeReason })),
        };
    const sources: PendingSource[] = [];
    for (const s of t.topic.sources) {
      const status = sourceStatus(record, t.topic.id, s);
      if (status !== "proposed" && status !== "lapsed") continue;
      const holds = t.topic.path
        .filter((e) => e.stage === "ready" && t.lessons.find((l) => l.id === e.lessonId)?.sources.includes(s.id))
        .map((e) => e.title);
      sources.push({ ...s, status, holds });
    }
    if (plan || sources.length) topics.push({ id: t.topic.id, title: t.topic.title, ...(plan ? { plan } : {}), sources });
  }
  // Topics holding back a written lesson come first: approving those opens something today.
  topics.sort((a, b) => Number(b.sources.some((s) => s.holds.length > 0)) - Number(a.sources.some((s) => s.holds.length > 0)));
  return { count: topics.reduce((n, t) => n + (t.plan ? 1 : 0) + t.sources.length, 0), topics };
}

/** Sources from one site or book, decided together (A11). */
export type SourceGroup<S extends Pick<Source, "id" | "url" | "publisher">> = { key: string; name: string; sources: S[] };

/** Address resolvers that front many publishers: their sources are grouped by publisher instead. */
const RESOLVERS = new Set(["doi.org", "dx.doi.org"]);

/**
 * A11 (Barb, 7 December: "I don't want to approve tens of hundreds of individual sources"):
 * sources from the same site (eight Britannica articles) are shown as one group she can approve
 * with one tap. The key is the web address's site, without "www."; a DOI link is grouped by its
 * publisher. Groups keep the order their first source had. Each source is still saved one by one
 * in her record, so a later change to one address brings back only that one.
 */
export function groupSources<S extends Pick<Source, "id" | "url" | "publisher">>(sources: S[]): SourceGroup<S>[] {
  const groups = new Map<string, SourceGroup<S>>();
  for (const s of sources) {
    let host = "";
    try {
      host = new URL(s.url).hostname.replace(/^www\./, "");
    } catch {
      host = s.url;
    }
    const key = RESOLVERS.has(host) ? `${host}/${s.publisher}` : host;
    const g = groups.get(key);
    if (g) g.sources.push(s);
    else groups.set(key, { key, name: s.publisher, sources: [s] });
  }
  for (const g of groups.values()) if (new Set(g.sources.map((s) => s.publisher)).size > 1) g.name = g.key;
  return [...groups.values()];
}
