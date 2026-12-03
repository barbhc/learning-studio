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
npm run ask-probe    # phase 2 preparation: can the Agent SDK answer here, with her sign-in?
npm run hash-notes   # after checking a source's notes against the source
```

## Phase 1 (this branch)

One lesson, checked and saved: *Six Proverbs, Read Slowly*. Requirements L1, S1 to S6, S8, S11, T10, A1.
The Ask box is shown but not connected; phase 2 connects it.
