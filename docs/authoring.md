# Authoring guide: from Barb's list to a lesson

This is the procedure Claude follows when Barb asks it to work the Learning Studio list. It is the
other half of "Adding a topic" in `technical-spec.md`. The app writes her requests and approvals
into her record; this job reads that record, never writes to it, and changes only `content/`.
Content goes to her with no pull request (Barb, 12 December 2026; `docs/content-folder.md`).

## Before anything

1. Start from a clean working tree on `main`, up to date with origin.
2. Run `npm run inbox`. It prints, read-only, what waits on the job:
   - entries on her list that are not yet topics, in her words;
   - changes she asked for on a plan (type, path, her own sources), in her words;
   - topics whose plan and sources she has approved and whose next lesson is not written;
   - lessons waiting on a source she has not decided.
3. Do one thing per commit: plan one topic, propose its sources, or write one lesson.

## 1. Plan a topic (state: Requested to Planned)

- Create `content/topics/<id>/topic.json` with `origin.words` copied exactly from her list entry and
  `origin.askedOn` its date. A topic with an origin opens nothing until she accepts its plan.
- Propose a path of lessons. For each: a title, rough minutes, a type, and `typeReason`, one line
  on why that type fits (L2). Use the types table in `product-requirements.md`. Mark deep dives
  `onPath: false`. Every entry starts `outlined`.
- Record whole-topic questions as `decisions` only once she has answered them (A5). Ask her in the
  project chat first; never record a choice she did not make.
- Set `planRev: 1`. Each later revision of the plan raises it, which sends the plan back to her.

## 2. Propose sources (state: Planned to Sources proposed)

- Open every source in a real browser and read it. Never type a URL from memory or build one by
  editing another (A3). Use the final address after any redirect.
- Write `notes/<id>.md`: a header (publisher, author, date, URL, the day it was read and how much),
  then `## locator` sections holding the passages lessons will cite. Copy short quotations exactly;
  paraphrase the rest. Public-domain text and US government pages may be quoted at length.
- Add the source to `topic.json` with `retrievedOn`, `readInFull`, `usedFor` and, when not read in
  full, `limits` saying what was not read. Run `npm run hash-notes`.
- Show Barb the source list in the project chat before drafting any lesson.

## 3. Write a lesson (state: Approved to Ready)

- Only after `npm run inbox` shows her plan accepted and every source the lesson needs approved.
- Write at most two lessons ahead of her on a topic (A7). `npm run check:content -- --record`
  fails when more than two on-path lessons are written and not yet started.
- Every statement is a claim with a tag and a citation `{src, at}` to a passage in the notes.
  Quotes, verses and debate sides must be found word for word in the notes. Labels and questions
  state nothing. Reasoning claims name the claims they reason from.
- A later lesson that needs a new source: add the source and its notes, and leave the lesson
  waiting. The app shows "a new source waits on you" until she decides (A2).
- Mark the path entry `ready` only when `npm run check` passes.

## 4. Apply her changes to a plan (A4)

- Read her requests in `npm run inbox`. Make each change in `topic.json`, raise `planRev`, and list
  in the commit message which request each change answers. Her plan approval lapses with the new
  revision, so the plan comes back to her.

## 5. Write ideas for What next (G1, G5, G7)

Two kinds of suggestion need judgement, so they are written here, in the topic's `ideas.json`:

- `source-mention`: something an approved source mentions that no lesson covers. Name the source
  and the passage (`because: { sourceId, at }`); the check fails if the passage is not in its notes.
- `same-shape`: a new subject for a lesson type she rated as worked. Name the lesson
  (`because: { lessonId }`), of the same type. The app offers it only while her latest verdict
  for that type is "worked".

The title names a subject and states nothing about it. `stage` is `idea` until sources for the
lesson itself have been found, then `sources-found`; never more. The app writes the reason line
from a template.

## 6. Finish

1. Run `npm run check` and, on her Mac, `npm run check:content -- --record`. It fails if a lesson
   is ready but waiting on her, or if too many lessons are written ahead. Commit only files under
   `content/`; a change to code still goes through a pull request.
2. Audit the lesson: compare every claim with its passage in the notes, and read every label and
   question for a hidden fact. Put the findings in the commit message and tell Barb in the thread.
3. If a step fails, set `lastAttempt` on the topic (`on`, `step`, `ok: false`, `error`) so the app
   tells her what was attempted and what went wrong, then publish anyway, so the app shows it.
4. Commit and push to `main`, then publish to the live folder: `npm run publish-content` on her Mac,
   or copy the changed files into `iCloud Drive/Learning Studio/content/topics/` with the device
   folder tools. The Mac shows it within seconds, the iPhone when the app next comes to the front.

## 7. A Book topic (B1 to B6)

A book becomes a topic; each chapter (or two short ones) is one `chapter` lesson. The shape is
Barb's Sapiens reading companion: Primer, Notes, My highlights, Fact check, then rebuild, quiz,
explain and review.

- **Read the whole book first.** The book is a source with `readInFull: true` before any chapter is
  written. Its notes use one `## Chapter N, ...` heading per passage (front matter as
  `## Introduction ...`), so the check can tell which chapter a citation is in (B5: no spoilers).
- **Her highlights** are a second source of kind `highlights`: her Readwise export (Notion's
  Readwise Library page for the book), copied word for word into `notes/highlights.md` under the
  chapter each one falls in. Her own notes on a highlight go under `## note ...` headings.
- **Fact check sources** are dated (`published` set): research found with PubMed or the publisher's
  page, read before it is cited. Holds up and Updated need one such source; Disputed needs two named
  views. Every row records `checkedOn`. Don't add Interpretation rows (Barb, 7 Dec 2026: most of a
  book is the author's judgement, so the label tells her nothing); an author's judgement that experts
  contest is Disputed, with both views. The page gives Updated and Disputed a full note and folds
  Holds up into one quiet line per move.
- Set `book.keepCurrent` when Barb marks the book "keep me current" (B6). The re-check itself is a
  later step.
- Lesson layout: `primer` (Primer block) and `predict` are read before the chapter; `learn` holds a
  Claims block and the ArgumentMap anchor (the Notes); `explore` holds Highlights and FactCheck;
  `rebuild` and `quiz` are asked on one page, Check (Barb, 7 Dec 2026, on Outlive): `rebuild` is
  "Remember", quick `choice` items on what the author said; `quiz` is "Think it through", `choice`
  items that apply an idea to a case or weigh it against what newer sources say. Don't ask the same
  fact twice across the two. `rebuild` then holds optional `recall` items: a prompt answered in her
  own words, the answer (claims from the Notes) opened after, and her own mark (got it, partly,
  missed it). Recall items fold under the choices, never count toward the score and never hold up
  Next. A history book can still order the moves. The page reads all three in one pass (Barb, 7 Dec
  2026; redesigned with Apple's HIG the same day): an outline of the parts sits in a sidebar on a
  wide window, and numbered parts are joined by one line. A move can carry a `figure` (a `scale`
  with bands and marks, or `curves`: lines on two labelled axes, for a book chart redrawn as our own
  schematic with a `notice` saying so; labels are HTML so they stay 12px or more on a phone) when a picture carries the argument: use the book's own figures for that
  chapter first, and draw one only from sourced numbers, with its claims listed under it. Explain
  and recall items test one important idea each: an Explain checklist names only what its question
  asks (two or three ideas), never the whole chapter. The page reads all three in one pass (Barb, 7 Dec
  2026): each move's first claim is its main point, shown as the move's bold headline, and the rest
  are plain short bullets under it, one fact per claim (like her podcast summaries); her highlights for it folded under it, and a fact check note
  under it, so give every FactCheck row a `beside` move id. The book is named once at the top, so
  lines resting on the book alone show no number; other sources keep theirs.
