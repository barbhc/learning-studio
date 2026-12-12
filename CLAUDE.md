# Learning Studio

- Spec: `docs/technical-spec.md`; requirements: `docs/product-requirements.md`. Build one phase at a time and stop for Barb's review.
- **No made-up content.** Every lesson statement is a Claim with a tag and a citation to a passage in `content/topics/<topic>/notes/<source>.md`. Quotes must be found in the notes. `npm run check:content` enforces this. Never invent a URL. Show Barb the source list before drafting a lesson; lessons open only after she approves every source in the app.
- The app never writes to the repository. Her record is written only by `server/store.ts` on the Mac and `app/phone/store.ts` on the iPhone.
- Book topics (B1 to B6): read the book in full before any chapter; chapter lessons never cite the book past their own chapter; see `docs/authoring.md` section 7.
- **Content needs no pull request** (Barb, 12 Dec 2026; `docs/content-folder.md`): content-only commits go straight to `main` once `npm run check` passes, then `npm run publish-content` copies them to the live folder in iCloud Drive that the Mac and iPhone read. Code still goes through PRs.
- **Add a book** (`docs/add-a-book.md`): Start on the Mac runs Claude with `.claude/skills/add-book/SKILL.md` on one book folder in `iCloud Drive/Learning Studio/inbox/`. The app writes only request.json and run.json there and never touches a book file.
- Library: `docs/library.md`. It reads her vault's Books folder and never writes to the vault; her place in each book lives in her record.
- Test names start with the requirement id they cover (`it("S8 ...")`); `scripts/check-coverage.ts` lists each phase's ids.

## Design
- **Tokens:** `app/styles/tokens.css` is the only source of colours, fonts, sizes and radii. Docs and mockups point here and never copy values.
- **Rules:** Barb's design-rules skill (contrast 4.5:1 in both themes, 12px floor, 44px targets, no literal white surfaces), full width; text in the system sans (San Francisco on Apple devices, Barb 7 Dec 2026), IBM Plex Mono for labels, Source Serif 4 only for mahjong tile faces.
- **Check:** `npm run check` runs `python3 scripts/check_design.py --root . --baseline .design-rules-baseline.json` and the token checks; contrast pairs are pinned in `tests/unit/tokens.test.ts`.

## iPhone app
- `docs/phone-app.md`. `npm run build:phone` bundles the routes and content into `dist-phone/`; `npm run ios` opens Xcode. Capacitor 8, like her other apps.
- Duo rules live only in `app/duo/duo.css`, every selector behind `html[data-duo` (tested). Follow her Duo playbook in `~/Projects/Skills`; never boot her own "iPhone Duo" simulator, clone it.
- Never move or change her Mac record without asking her first.
