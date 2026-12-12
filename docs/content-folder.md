# New books and lessons with no pull request

Barb, 12 December 2026: "I want to make sure that new books don't require a PR to be added, same
with new lessons." Before this, content reached the app only when a pull request was merged, and
the iPhone saw it only after a rebuild in Xcode.

## How it works now

- **The live content folder** is `iCloud Drive/Learning Studio/content/topics/`
  (`~/Library/Mobile Documents/com~apple~CloudDocs/Learning Studio/content/topics` on the Mac),
  next to the record backups. It holds one folder per topic, the same shape as `content/topics/`.
- **The repository's `content/`** stays the history copy and what the tests read. Content changes
  are committed straight to `main`, with no pull request, once `npm run check` passes.
- **`npm run publish-content`** copies the checked repository content into the live folder. It
  refuses when the content check fails, writes only content files, and names any file it removes
  because the repository dropped it. `--topic <id>` copies one topic; `--dry` changes nothing.
- **The Mac** reads the live folder once it exists (else the repository), and reads it again when a
  file in it changes, at most every three seconds. No restart, except once: the Mac app looks for the
  folder when it starts, so restart it after the folder is first made.
- **The iPhone** reads the live folder through `ios/App/App/ContentFolderPlugin.swift`, once Barb
  picks it in Settings (Choose the content folder: iCloud Drive, Learning Studio, content). It is
  read when the app opens and each time it comes back to the front. Until she picks it, or when it
  can't be read, the copy built into the app is used.
- **What still guards her:** the content check runs on every read, on both devices, and a lesson
  that fails it is held back. Plans and sources still open nothing until she approves them in the
  app. Code changes still go through pull requests.

## Requirements

| Id | Requirement |
|---|---|
| C1 | The Mac and the iPhone load content from the same files the same way (`core/content-files.ts`), and read only content files. |
| C2 | The live folder is in iCloud Drive, under Learning Studio, beside the record backups. |
| C3 | The Mac serves a lesson copied into the live folder on the next page, with no restart; a lesson that fails the check is held back. |
| C4 | Settings says where lessons come from, and how many problems the content check found. |
| C5 | The iPhone reads the folder she picked when it opens and comes to the front, and keeps the built-in copy when the folder is missing, empty or unreadable. |
| C6 | `npm run publish-content` copies only checked content, removes what the repository dropped, and is a no-op when nothing changed. |

## Getting new content onto her devices

From a session on her Mac (or one with folder access to `iCloud Drive/Learning Studio`):

1. Write the content as `docs/authoring.md` says, on `main` in a clean checkout.
2. `npm run check` (and `npm run check:content -- --record` on her Mac).
3. Commit and push to `main`.
4. `npm run publish-content` (on the Mac), or, from a cloud session, copy the changed files into the
   live folder with the device folder tools.

The Mac shows it within seconds; the iPhone the next time the app comes to the front.
