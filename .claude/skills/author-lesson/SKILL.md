---
name: author-lesson
description: Work Barb's Learning Studio list - plan a requested topic, propose and note its sources, apply her plan changes, or write the next lesson from approved sources. Use when asked to work the Learning Studio list or inbox, plan a topic, or write a lesson.
---

Follow `docs/authoring.md` step by step. The rules that bound this job:

- Start from a clean tree on a new `content/...` branch. Change files under `content/` only.
- Run `npm run inbox` first. Read her record; never write to it.
- No made-up content. Every statement is a tagged claim citing a passage in a notes file. Quotes are
  found word for word in the notes. Never invent or guess a URL; open every source in a real browser.
- Show Barb the source list before drafting a lesson. Write a lesson only when her plan is accepted
  and every source it uses is approved. Stay at most two lessons ahead of her on a topic.
- Finish with `npm run check:content -- --record --branch main` and `npm run check`, audit the
  lesson, then open a pull request with the audit and the requests it answers.
