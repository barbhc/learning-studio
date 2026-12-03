Codex review of docs/technical-spec.md, run 2026-12-03, codex 0.149.1, model gpt-5.6-luna.

# 1) Verdict

The spec has a promising architecture, but it is not ready to implement because several Must requirements are either unenforced or contradicted by the data model and queue logic. The highest risks are source provenance, review mixing/scheduling, and JSON/iCloud recovery under partial writes or conflicts. Reduce the first phase, resolve the storage and content-integrity rules, and make the queue and review semantics executable before coding.

# 2) Findings ranked by severity

## Blocker

### 1. Source attribution is not actually enforced

**Spec sections:** “Content model,” “How the rules are enforced,” “The content check,” S5.

**Problem:** S5 requires every statement to have a tag and numbered source. However, `Claim` permits `reasoning` claims with no `src`, and many potentially factual fields remain plain strings: `summary`, `goals`, `prompt`, block `props: unknown`, titles, path descriptions, and Ask-box output. The spec admits the checker cannot detect facts in plain strings, so the core Must requirement depends on manual review.

**Suggested change:** Define a typed content model in which all learner-visible prose is either:

- a sourced `Claim`,
- an explicitly non-factual UI instruction, or
- a question/prompt whose schema says it is not asserting a fact.

Require `reasoning` claims to cite the source claims they derive from and display those numbered source references. Add a content lint that traverses every learner-visible string, including block props, and fails on unclassified fields.

### 2. Review sessions do not guarantee a mixed-topic/type session

**Spec sections:** “Review scheduling,” “Picking the session,” R3.

**Problem:** `pickSession` first takes the oldest `cap` items and only then shuffles them. If the oldest ten items belong to one topic or lesson, the resulting session cannot contain a mix, violating R3. The neighbour-swap only prevents adjacent items from the same lesson when alternatives already exist.

**Suggested change:** Select a capped set using a deterministic fairness algorithm that preserves oldest-first priority while requiring topic/type diversity whenever eligible items exist. Add tests that construct due items across multiple topics and types and assert the result includes the available diversity.

### 3. The storage recovery design can lose or duplicate learner state

**Spec sections:** “Learner record,” “Safe writes,” “Recovery,” “iCloud.”

**Problem:** The design atomically replaces individual files but does not transactionally update related files. Finishing a lesson may update a topic record, log, backup, placement, and possibly suggestions; a crash between writes can leave a valid but inconsistent state. Recovery assumes the log is usable and replayable, but the log append itself is not described as atomic or durable, and replaying operations after a backup can duplicate effects.

Backups inside the same iCloud folder are not an independent recovery medium. iCloud conflict detection only happens at server start, so conflicts or cloud merges occurring during a session can still overwrite newer data.

**Suggested change:** Use a single authoritative record file for all related learner state, or introduce transaction IDs and a write-ahead journal with checksums, fsync/rename semantics, idempotent replay, and recovery tests for every crash point. Keep rotating backups outside the synced folder or explicitly document that they are not independent backups. Detect file changes before each write and stop on version mismatch, not only at startup.

### 4. Source approvals and lesson generation have an unsafe writer boundary

**Spec sections:** “Architecture,” “Adding a topic,” “History,” open question 7.

**Problem:** The server writes `approvals.json` inside the repository while the authoring job modifies and commits repository content. “One writer per file” does not prevent races across files or processes. The authoring job can read approvals while they are changing, write a lesson based on stale approvals, or commit unrelated working-tree changes. The spec’s statement that the authoring job commits approvals “before anything else” conflicts with the server being the writer.

**Suggested change:** Store approvals and authoring requests in the learner record, then have the authoring job consume an immutable exported request or acquire an explicit repository lock. Alternatively, make the app write only to a durable inbox and let the authoring job be the sole writer to repository content and approvals.

## Major

### 5. Active-topic alternation is not implemented by the queue algorithm

**Spec sections:** “Today,” “Topic placement,” T4.

**Problem:** T4 says new lessons alternate between up to two active topics. The implementation chooses “the topic advanced longest ago.” That is not strict alternation and can repeatedly select one topic, especially if timestamps are equal, one topic is skipped, or one topic has no ready lesson. The spec does not define how skips affect alternation.

**Suggested change:** Store an explicit `nextTopicId` or round-robin cursor. Define behavior for skipped lessons, paused topics, unavailable ready lessons, and manual swaps. Test repeated queue builds across those cases.

### 6. The Ask box validates citation IDs, not factual grounding

**Spec sections:** “Ask box,” “Privacy and safety of the local server.”

**Problem:** An Ask response can cite a valid source ID while making claims unsupported by the supplied notes. `covered: true` plus any citation is accepted. The answer is also not tagged under S5, despite potentially stating facts.

**Suggested change:** Require structured answer segments, each linked to claim IDs and source references, or constrain the answer to quoted/paraphrased passages validated against source notes. If grounding cannot be checked reliably, label every response as untrusted assistance and do not treat it as lesson content or a sourced fact.

### 7. Localhost security has no authentication or request authorization

**Spec sections:** “Privacy and safety of the local server.”

**Problem:** Binding to `127.0.0.1` and checking `Host`/`Origin` protects against some browser CSRF cases but does not protect against another local process, browser extension, malicious local page exploiting a permitted origin, or requests without an `Origin` header. Any local process can read learner data and mutate approvals or records.

**Suggested change:** Bind to a random high port and require a per-launch bearer token stored only in the browser session, with constant-time validation. Add CSRF protection for writes, reject missing/unknown origins where applicable, and keep the server’s read/write API narrowly scoped.

### 8. Date and timezone semantics are underspecified

**Spec sections:** “Learner record—Dates,” “Review scheduling,” “Tests and checks.”

**Problem:** Dates are local calendar days, but the source of truth is “the Mac’s time zone.” Traveling, changing the Mac timezone, daylight-saving transitions, or leaving the app open over midnight can change queue membership unexpectedly. The spec says tests cover clock-change days but not timezone changes or an app crossing midnight. JavaScript date arithmetic can also accidentally use UTC.

**Suggested change:** Store the IANA timezone identifier with settings and each generated schedule decision, perform calendar arithmetic in that timezone, and define behavior when the timezone changes. Recompute `today` at request time, not process startup. Add tests for DST, timezone changes, leap days, midnight rollover, and late answers.

### 9. Lesson revisions can invalidate historical review context

**Spec sections:** “Content model,” “Learner record,” “Review scheduling.”

**Problem:** The record stores a lesson revision for completion, but review entries do not store the content revision or immutable review prompt/reason. A later lesson edit can change the answer, reason, anchor, or key points while an old review item remains active. The statement that item IDs “keep working across edits” is unsafe if the meaning changes.

**Suggested change:** Give every review item an immutable content revision and snapshot its prompt, answer/reason claims, and anchor reference when created. If meaning changes, retire the old item and create a new one; never silently reinterpret historical attempts.

### 10. Several Must requirements are not represented in the data model

**Spec sections:** “Content model,” “Learner record,” “Today,” S8, R7, T5, T8.

**Problem:** The model lacks clear fields for:

- exact lesson location for a review item, beyond a block ID;
- per-date skip records;
- the user’s explicit lesson swap choice;
- a durable record of the “items that will come back” at lesson completion;
- source approval history and rejection rationale;
- the full “days she learned this week” definition.

Some are mentioned in prose but have no schema or persistence design.

**Suggested change:** Add explicit schemas and acceptance tests for every persisted behavior before implementation. In particular, define `LessonLocation`, `skipDates`, `swapHistory` or equivalent, immutable review-item creation records, and the weekly learned-day calculation.

### 11. “Every file carries schemaVersion” is contradicted by the shown schemas

**Spec sections:** “Learner record,” “Versions,” “Content model.”

**Problem:** `TopicRecord` shows `schemaVersion`, but `Source`, `Topic`, `Lesson`, `Approvals`, `Suggestion`, and log entries do not. Migrations “run on load” but there is no stated versioning policy for content, approvals, or logs.

**Suggested change:** Put an explicit version and migration policy on every persisted file type, including content and approvals. Define whether migrated files are rewritten immediately, how failed migrations are recovered, and how old lesson revisions remain readable.

### 12. Build phases are not ordered around the riskiest proof points

**Spec sections:** “Build phases.”

**Problem:** Phase 1 includes the record store, iCloud behavior, and Ask-box sign-in before the daily queue and review semantics exist. It cannot meaningfully prove S8’s review return behavior or the interaction between saved lesson state and scheduling. Conversely, topic approval and authoring are deferred until Phase 4 even though source approval is a foundational Must and is central to the content model.

**Suggested change:** Reorder around vertical slices:

1. deterministic content schemas/checker and one fixture lesson;
2. local record storage with crash/conflict tests;
3. lesson completion creating immutable review items;
4. scheduling and Today queue;
5. source approval and authoring workflow;
6. additional lesson shapes and polish.

Each phase should have executable acceptance tests tied to specific requirement IDs, not only a screen Barb can open.

### 13. The first build includes too much infrastructure for one learner

**Spec sections:** “Stack and repository layout,” “The content check,” “Tests and checks,” “Build phases.”

**Problem:** Hono, React Router, Tailwind, a custom component registry, iCloud conflict recovery, JSON logs, backups, migrations, Claude Agent SDK plus API fallback, design checks, GitHub CI, property tests, and three lesson types create a large surface before the core learning loop is validated.

**Suggested change:** Use one local server, one page shell, plain CSS tokens, one lesson type fixture, one record file, a minimal content checker, and a fake Ask client for the first vertical slice. Add infrastructure only when a concrete requirement or observed failure needs it.

## Minor

### 14. Debate validation is stricter than the product requirement

**Spec sections:** “The content check,” S6.

**Problem:** The checker requires debate sides to cite different sources. S6 requires both sides to be shown by name when sources disagree, but disagreement can exist between interpretations of the same source or within a source tradition.

**Suggested change:** Validate that each side has a named basis and independently sourced claims where available; do not require different source IDs unless the lesson explicitly marks the disagreement as source-to-source.

### 15. Review “oldest first” is weakened by selecting before shuffling

**Spec sections:** “Picking the session,” R4 and T6.

**Problem:** The first cap are oldest-first, but the resulting session order is shuffled. That is acceptable for selection but should be stated clearly; otherwise “oldest first” could be read as presentation order.

**Suggested change:** Define oldest-first as the selection priority, then explicitly define shuffle as presentation order. Add a test for both properties.

### 16. The “one anchor stays in view” rule is not testable as written

**Spec sections:** “Lesson rendering,” S3.

**Problem:** “Pinned above the work,” “collapsing to a strip,” and “pinned top on a phone” are implementation descriptions, not an acceptance criterion. A layout can technically pin an anchor while making it unusable or hiding it behind browser zoom and keyboard behavior.

**Suggested change:** Define viewport-level acceptance tests: the anchor remains visible while each interactive step is used, has an accessible name, and does not obscure the active control at supported widths.

### 17. Source freshness and URL permanence are missing

**Spec sections:** “Content model,” A3, “Source notes.”

**Problem:** `checkedOn` proves only that a source was checked once. URLs can later disappear, redirect, change content, or become inaccessible offline. The lesson depends on notes, but there is no source snapshot hash or provenance record.

**Suggested change:** Store the final URL, redirect chain, retrieval timestamp, content hash, and locator for every relied-on passage. Treat changed or unavailable sources as a flagged maintenance state, not silent continued approval.

### 18. The authoring job’s commit behavior is too broad

**Spec sections:** “The authoring job,” “History.”

**Problem:** Asking Claude to “run the next step for each” and “commit” can commit unrelated working-tree changes, including learner or developer changes. It also makes a Git commit part of runtime correctness.

**Suggested change:** Require a clean worktree, a dedicated branch or worktree, an explicit changed-file allowlist, and human-visible diff review before merging. Treat Git as history, not as the primary integrity mechanism.

# 3) Answers to the open technical questions

### 1. Adding a topic is not instant

Accept the delayed workflow for the first build, but make the state machine explicit: requested, planning, sources proposed, awaiting approval, authoring, ready, and failed. The app should show the last attempt, timestamp, and actionable error rather than only a generic waiting state.

### 2. Record as JSON files, event log, or SQLite

Use one authoritative JSON record file plus an append-only journal and versioned backups for the first build. Separate per-topic files create cross-file transaction problems; SQLite would be more robust, but it adds packaging and migration complexity that is unnecessary if the single-file record is implemented carefully.

### 3. Ask-box sign-in through her Claude subscription

Do not make subscription-based Agent SDK access a phase-1 dependency. Implement `TutorClient` with a fake client and an explicit user-configured provider; prove the real authentication path separately before enabling it. The app must remain fully usable when authentication is unavailable.

### 4. iCloud Drive for the record

Do not make iCloud Drive the only live store. Keep the authoritative record in a local application-data directory and provide an explicit export/sync copy to iCloud, or use a robust conflict-aware single-file design with independent local backups. If iCloud remains live storage, define conflict detection before every write and recovery behavior for cloud placeholders and offline files.

### 5. One-off interactives

Defer them until a completed lesson verdict demonstrates that static explanation and a reusable block are insufficient. The first build should include only the generic anchor and interaction primitives needed to validate the learning loop.

### 6. Facts in plain-string fields

Treat this as a blocker for content readiness, not a Later lint. Replace `unknown` block props and unrestricted learner-visible strings with typed schemas, and make the checker fail on unclassified factual prose. Manual diff review can remain a second safeguard.

### 7. The server writes into the repository’s working tree

Move approvals out of the repository or make the authoring process the sole repository writer. The safest first-build rule is: the app writes learner-state requests; the authoring job produces a reviewed content change; no long-running server process edits a Git worktree.

### 8. Phone use

Keep phone access out of the first build. Make the local server laptop-only and ensure responsive layout tests cover the review screen at narrow width, but do not expose the server to the home network until authentication and threat modeling are complete.

### 9. Content and code in one repository

Keep them together for the first few lessons because co-versioned schemas and content are useful. Add a separate content repository only when repository size, authoring permissions, or release cadence creates a concrete problem.

### 10. Mechanism overview has no verdict yet

Do not treat the missing verdict as irrelevant. Pick one overview prototype before implementing the Mechanism-specific blocks, or build the first lesson around the already-tested “Sewers, Slope and Pumps” shape and defer the overview choice as content work. The generic architecture need not wait, but the Mechanism acceptance test should.

# 4) What I would cut from the first phase

I would cut or defer:

- the real Claude sign-in; use a fake Ask client and a clearly separated integration spike;
- iCloud Drive as the active record store; use a local record with export or a temporary controlled data directory;
- the append-only log, multi-file backups, and migration framework until the record schema stabilizes;
- Tailwind and the design checker; use the existing token CSS directly;
- React Router if Phase 1 has only one lesson route;
- Git commits from the authoring workflow;
- interactive registry infrastructure and all one-off interactives;
- verdict-driven suggestions and the full authoring job;
- the full three-shape conversion;
- `warmup`, verdicts, and lesson-to-lesson path behavior until the base lesson completion loop works.

The smallest useful Phase 1 would be one Literature lesson, typed claims with enforced citations, local persistence, pause/resume, completion records, a fake Ask box, and deterministic tests for the saved review items.