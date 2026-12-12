---
name: add-book
description: Work one book Barb added with Add a book in Learning Studio - read it in full from its inbox folder or Libby, fold in her Kindle highlights, fact-check it, then make the summary, course or fiction guide she asked for. Use when Start sends you a book folder, or when asked to work a book in the Learning Studio inbox.
---

You were started by the Start button in Learning Studio on Barb's Mac, or asked to work one book by
hand. The book's folder is in `iCloud Drive/Learning Studio/inbox/<id>/`. Read
`docs/add-a-book.md` for the whole design. Work alone: nobody is watching this run, so never stop to
ask a question. When you need Barb, say so in `progress.json` and end the run.

## Ground rules

- **Never** edit, rename, move or delete a book file. In the book's folder you write only
  `progress.json`. The app writes `request.json` and `run.json`; leave them alone.
- **Never** write her learner record. Her approvals are read from it (`npm run inbox`), never set.
- **No made-up content.** Every lesson statement cites a passage in a notes file; read every source
  in full before citing it; never type a URL from memory (CLAUDE.md, `docs/authoring.md`).
- **Her vault:** write only to its `Books` folder (summaries), as the book-summarizer skill does.
- **Content** goes to `main` with no pull request, then to the live folder (`docs/content-folder.md`).
  Never touch code. If the app's own checkout is not on a clean `main`, work in a worktree:
  `git worktree add ../learning-studio-books main` (once; `npm ci` there once), and pull first.

## progress.json

Write it at every step, replacing the whole file, so the Add a book page shows where you are:

```json
{ "step": "Reading chapter 7 of 20", "note": "optional, one or two sentences for Barb",
  "waitingOnYou": false, "topicId": "sapiens", "summary": "Harari - Sapiens.md",
  "guideUrl": "https://...", "updatedAt": "2026-12-12T19:30:00Z" }
```

Keep `step` short and in plain words. Set `waitingOnYou: true` only when the next move is hers
(sources to approve in the app). A later Start reads `progress.json` first and picks up from there.

## 1. Read request.json and check what's there

`title`, `kind` (`nonfiction` or `fiction`), `output` (`summary`, `course` or `both`; non-fiction
only), `from` (`files` or `libby`), `files`, and `main` (the full text). Every other file is a
**companion** (for example a graphic edition). If `progress.json` shows earlier work, continue it.

## 2. Read the whole book

- **epub:** unzip to a temporary folder (`$TMPDIR`, never the inbox) and read the spine in order.
- **PDF with text:** `pdftotext -layout`. **Picture-heavy PDF** (a graphic novel; little text per
  page): render pages to images (`pdftoppm -r 100`) and read them as images, describing each scene in
  words in your notes.
- **Libby:** use Claude in Chrome on libbyapp.com, where she is signed in. The book text is in a
  cross-origin frame, so read it by screenshots: Right arrow, wait a second, screenshot, until the
  end. If the loan is gone or Libby asks her to sign in, set `waitingOnYou: false`, say so in
  `note`, and end the run.
- Read the main text and every companion **in full** before writing anything. Map each companion's
  parts to the main text's chapters ("Graphic History Vol. 1 = chapters 1 to 4").
- Update `step` as you go ("Reading chapter 7 of 20").

## 3. Her Kindle highlights

Look for the book in Readwise in Notion, as the book-summarizer skill does. If found, copy them word
for word, by chapter. If not, note "no highlights yet" and go on; a later Start can fold them in.

## 4a. Non-fiction summary (output `summary` or `both`)

Follow the **book-summarizer** skill: the full book plus her highlights, one home per fact, saved to
her vault `Books` folder as `Author - Title.md` with the frontmatter fields `status`,
`chapters read` and `summary-only` (true when `output` is `summary`). Companions add what they show
that the main text doesn't, named as such. Fact-check notes are marked in the summary. A summary
does **not** wait for source approval (Barb, 12 Dec 2026). Set `summary` in `progress.json`.

## 4b. Non-fiction course (output `course` or `both`)

Follow `docs/authoring.md`, section 7 (a Book topic), on `main`:

1. Topic folder, `topic.json` with `origin.words` = `Add a book: <title>` and `origin.askedOn` =
   `addedOn`. The book is a source with `readInFull: true`; each companion is its own source with
   its own notes, its chapter map in the notes header; her highlights are a `highlights` source.
2. Fact-check sources: PubMed or publisher pages, each read in full, as for Outlive and Protocols.
3. `npm run hash-notes`, `npm run check`, commit (`content/` only) and push to `main`, then
   `npm run publish-content -- --topic <id>`.
4. Set `topicId`, `waitingOnYou: true`, `step: "Sources ready for you to approve"`, and end the run.
   She approves the book, its companions and the fact-check sources together, in Approvals.
5. On the next Start, once `npm run inbox` shows them approved: write the chapter lessons (a lesson
   cites a companion only up to its own chapter; where a companion tells it differently, say so and
   name both), check, commit, push, publish, and end with `step: "Course ready"`.

## 4c. Fiction (kind `fiction`)

No course and no fact-check. Make the Version B fiction guide in Literary Companion (family album,
story timelines, chapter by chapter; agreed with Barb 7 Dec 2026), spoiler-safe by chapter, by
following the literary-guide repository's own instructions (`~/Projects/literary-guide`, its
CLAUDE.md). Set `guideUrl` to the guide's page and end with `step: "Guide ready"`.

## 5. Finish

End with `step` saying what was made, and `note` with anything she should know (a companion that
couldn't be read, a paywalled paper replaced by an official release, highlights missing). Leave the
temporary folder's extracted text out of the inbox.
