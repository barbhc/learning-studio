---
name: author-lesson
description: Work Barb's Learning Studio list - plan a requested topic, propose and note its sources, apply her plan changes, or write the next lesson from approved sources. Use when asked to work the Learning Studio list or inbox, plan a topic, or write a lesson.
---

Follow `docs/authoring.md` step by step. The rules that bound this job:

- Start from a clean, up-to-date `main`. Change files under `content/` only. No pull request for content (Barb, 12 Dec 2026).
- Run `npm run inbox` first. Read her record; never write to it.
- No made-up content. Every statement is a tagged claim citing a passage in a notes file. Quotes are
  found word for word in the notes. Never invent or guess a URL; open every source in a real browser.
- Show Barb the source list before drafting a lesson. Write a lesson only when her plan is accepted
  and every source it uses is approved. Stay at most two lessons ahead of her on a topic.
- Finish with `npm run check` (and `npm run check:content -- --record` on her Mac), audit the lesson,
  commit to `main` with the audit and the requests it answers, push, then publish to the live
  folder (`npm run publish-content`, or copy the files into iCloud Drive/Learning Studio/content/topics
  with the device folder tools). See `docs/content-folder.md`.
