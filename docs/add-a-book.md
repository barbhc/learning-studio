# Add a book

Barb, 12 December 2026: "I want an easy way to trigger a summary/lesson from a DRM-free epub/PDF
or Libby browser window with my Kindle highlights incorporated (if available) and any external
verification sources." Plan (approved the same day, with her answers):
https://claude.ai/artifact/LhYzwsAczdx1VCNVy1VBMi

## How it works

1. She drops the book's files in `iCloud Drive/Learning Studio/inbox/` (Finder on the Mac, Files on
   the iPhone), or picks Libby.
2. On the Mac, **Add a book** (`/add-book`, linked from Library and Add a topic): pick the files
   (several files can be one book, like Sapiens with its two graphic-history PDFs), the title,
   Fiction or Non-fiction, and for non-fiction Summary, Course or Both (Both is the default).
3. **Start.** Her answers: only the Start button, no schedule. The Mac app runs Claude through the
   Claude Agent SDK and her own Claude account, in this repository, with the `add-book` skill
   (`.claude/skills/add-book/SKILL.md`). Auto mode decides each step. A Libby book also gets Claude
   in Chrome. One book at a time; Stop ends the run.
4. Claude reads the whole book and every companion, folds in her Kindle highlights from Readwise
   in Notion, and checks facts against sources it reads in full. Its progress shows on the page.
5. **Non-fiction summary:** to her vault `Books` folder with the book summarizer, without waiting
   for approval (her answer). **Course:** a Book topic, sources proposed, then it waits on her in
   Approvals; the next Start writes the chapters. Content goes to `main` and the live folder with no
   pull request (`docs/content-folder.md`). **Fiction:** the Version B guide in Literary Companion,
   no course and no fact-checks.

## The book's folder

`inbox/<id>/` holds the book files and three small JSON files. None of it is her learner record.

| File | Written by | Holds |
|---|---|---|
| `request.json` | the app, when she adds the book | title, kind, output, files, the full text (`main`) |
| `run.json` | the app, on Start, Stop and the run's end | working, finished, failed or stopped |
| `progress.json` | Claude, as it works | step, note, waiting on her, the course, summary or guide |
| `log.txt` | the app, from what Claude says | for looking back at a run |

The app never edits, renames or deletes a book file: it only moves the files she picked from the
inbox into the book's folder. A `progress.json` with a field out of shape is ignored whole.

## Not yet

- **Adding and starting on the iPhone.** The phone shows the page and sends her to the Mac. The
  phone can't write to the inbox yet, and Claude runs on the Mac.
- **Claude suggesting Fiction or Non-fiction.** She picks; Claude could suggest from the title.

## Requirements

| Id | Requirement |
|---|---|
| K1 | A book's folder name, title and full text are worked out from its files (epub before PDF, then the largest). |
| K2 | The inbox lists the book files she dropped, loose or in a folder, and ignores other files. |
| K3 | Adding a book moves the picked files into its own folder as one book and writes request.json; a Libby book needs no files; fiction has no output choice. |
| K4 | She can choose which file is the full text; the others are companions. |
| K5 | Start runs Claude on one book at a time, waits for files still downloading from iCloud, and run.json records how it ended; a run left working by a closed app is closed out. |
| K6 | Claude's progress shows on the page; sources to approve read as waiting on her. |
| K7 | The iPhone shows the page but sends her to the Mac to add and start. |
| K8 | The Mac's routes add, start and stop a book, and refuse a book id that is not a folder name. |
