# Learning Studio

A personal, local-first learning companion. Every statement in a lesson carries a tag and a numbered
source that Barb approved; nothing is made up. The design is in `docs/product-requirements.md` and
`docs/technical-spec.md`.

## Run it on the Mac

Node 22 or later.

```sh
npm install
npm start            # builds the page, then serves it at http://127.0.0.1:4321
```

Her record is one file, `~/Library/Application Support/Learning Studio/record.json`, with a copy
from before the last change, 14 daily backups, and a daily copy to iCloud Drive
(`iCloud Drive/Learning Studio/backups/`) when iCloud Drive is on. Set `LEARNING_STUDIO_DATA` to
use another folder. The app reads `content/` and never writes to the repository.

## Checks

```sh
npm run check        # types, the content check, the design rules, requirement coverage
npm test             # unit tests, including the record's crash tests
npm run e2e          # browser tests against the built app
npm run ask-probe    # can the Agent SDK answer here, with her sign-in?
npm run hash-notes   # after checking a source's notes against the source
```

## Trying a later day

To see what review looks like a few days on, start the app as if it were another day. It works on a
copy of the record in `<data>/trying/`, so her real record is not touched:

```sh
LEARNING_STUDIO_TODAY=2026-12-07 npm start
```

## Ask

The Ask box uses the Claude Agent SDK with her own Claude sign-in, if the SDK is installed. It sends
only the lesson's claims and source notes, with no tools, and keeps an answer part only when its
quote is found word for word in one of the lesson's sources. Set `LEARNING_STUDIO_ASK=off` to turn it
off. The startup line says which one is in use.

## What is built

- **Phase 1:** one lesson, checked and saved: *Six Proverbs, Read Slowly*. L1, S1 to S6, S8, S11, T10, A1.
- **Phase 2:** Today (the queue, the budget, the week, quick capture), review sessions, settings, and
  Ask. R1 to R8, R11, T1 to T3, T6 to T9, S7.
- **Phase 3:** three lesson shapes over two topics. *Creation and Eden* (Story: the path strip,
  beat reader, cast, two debates, a sorter against the Enuma elish, a dating timeline) and
  *Sewers, Slope and Pumps* (Mechanism: the pinned system picture, a slope-and-depth model,
  what-ifs, order questions). Two topics take turns; Today can swap, skip or add a second lesson;
  a lesson after a finished one opens with two warm-ups. L3, L5, S9, T4, T5. The new sources wait
  for her approval in the app. The SFPUC 2021 Sewer System Management Plan and the headworks
  fact sheet (both PDFs) could not be read, so nothing rests on them.

The end-to-end tests for phases 1 and 2 run against a copy of the content narrowed to the
Proverbs lesson (`LEARNING_STUDIO_CONTENT`); the phase 3 tests use all of it.
- **Phase 4:** adding a topic. *Add a topic* puts her words on her list and starts nothing; a
  question Ask could not answer can join the list too. Each topic page shows where it stands, where
  it sits (active, Up next, paused, with the choice when two are already active), the plan with
  each lesson's type and reason, the topic's decisions, and her asks for changes. A topic she asked
  for opens nothing until she accepts its plan, and a revised plan comes back to her. A one-tap
  verdict ends each lesson. `npm run inbox` and `docs/authoring.md` (with the `author-lesson`
  skill) are the authoring job's side. L2, A2 to A8, S10.
- **Phase 5:** What next. `/next` shows up to three suggestions (something she asked that Ask
  could not answer, a deep dive, the same shape on a new subject, something a source mentions),
  each with a one-line reason built from a template, its type, rough size and stage, and her own
  list in full. Each can go on her list, wait two weeks, or go for good; nothing starts by itself.
  A finished lesson offers one (the next on its path), a finished topic offers three. Ideas that
  need judgement live in a topic's `ideas.json` and must name the lesson or source passage they
  came from. The review calendar (`/review/calendar`) shows the next 60 days, and an item missed
  three times in a row is flagged with a link back to its spot. G1 to G7, R9, R10. Not built: a
  start button for the authoring job (it still runs from Claude), images and pinned answers in
  Ask, and the Review phone polish.
