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
