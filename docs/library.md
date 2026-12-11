# The Library: book summaries from the vault

Barb asked on 10 December 2026 for a place to read her non-fiction book summaries that isn't
Obsidian. She keeps the vault as the record but dislikes its UI and forgets to look there.
Plan: https://claude.ai/artifact/1qrSYv8NgDADyEvvNFZpyU (approved 10 December).

## How it works

- **Where the summaries come from.** Her book-summarizer skill writes one file per book to the
  vault's `Books` folder (`Author - Title.md`). The Mac server reads that folder on every visit
  (`server/library.ts`), so a new summary shows up without a restart. `LEARNING_STUDIO_BOOKS`
  points it at another folder; the tests use `tests/fixtures/books`.
- **Which notes count.** Frontmatter `type: book-summary` (the upgraded summarizer), or the older
  summarizer's `**Summarized:**` line. Literature and fiction notes in the same folder are left out.
- **Read only.** Nothing in the app writes to the vault. Where she is in each book (the part she
  last opened, the chapters she marked read) is kept in her record under `library`.
- **The page.** `core/library.ts` turns the markdown into blocks; `app/components/Markdown.tsx`
  builds each element itself, so no HTML from a file reaches the page and only web links are made.
  "Start here" and Part 1 are open; themes and chapters are folded.
- **Highlights.** Select text in a summary and press Highlight. The text is checked against that part of the summary and saved in her record; the page paints it with the CSS Custom Highlight API, so the summary's markup is not changed. Copying highlights into the vault note waits on Barb's OK (it would be the first write to the vault).
- **On the iPhone (V7).** The phone has no Mac server to ask, so a small native plugin
  (`ios/App/App/BooksFolderPlugin.swift`, registered in `AppViewController.swift`) reads the folder.
  The first time she opens the Library it offers "Choose the Books folder"; she picks iCloud Drive >
  Obsidian > Obsidian Vault > Books in the Files picker, and the phone keeps a bookmark to it. Each
  visit reads the folder again (`app/phone/books.ts`), so a summary saved on the Mac shows up once
  iCloud has synced it; files iCloud hasn't downloaded yet are requested and show up next time. The
  plugin only lists and reads. Her place and highlights on the phone live in the phone's record.
- **Wide windows.** At 1000px and up the contents sit in a sticky column on the left and the summary uses the rest of the screen (Barb, 10 December).
- **Shelves.** Reading now (status `reading`, or she has opened it), To read (`to-read`: a reading
  guide made before she reads the book), Finished (`done`), Summaries (older notes with no status).

## Requirements

| Id | Requirement |
|---|---|
| V1 | The Library lists every book summary in the vault's Books folder, old and new format, and no other note. |
| V2 | The app never writes to the vault. |
| V3 | A summary is shown from its markdown with no HTML passed through and only http(s) links. |
| V4 | It remembers the part she last opened and the chapters she marked read, in her record, and reopens there. |
| V6 | She can highlight text in a summary to remember it: select, then Highlight. Highlights are kept in her record (not the vault), shown marked in the text and listed at the top, and can be removed. |
| V5 | A missing Books folder is said plainly; a summary that has gone is a 404, not a crash. |
| V7 | On the iPhone she picks the vault's Books folder once in the Files picker; the Library reads it fresh each time it opens, read only, and a failed read keeps the last list. |

## Next (in the plan, not built yet)

1. Today: one idea a day from a summary, a nudge for a half-read one, and the next chapter's primer
   for a book she is reading. Recall questions from Candidate Insights in daily review. Cadence is a setting.
2. "Make this a course" on a summary-only book, starting the usual source approval.
3. A "To read" shelf of books in `~/Projects/books` that have no summary yet.
