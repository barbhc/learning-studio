# Learning Studio: product requirements

Approved 2 December 2026.

## Summary

Learning Studio is a personal learning companion for one learner, Barb. Each day it offers a short queue of reviews and one new lesson, teaches each lesson in the shape that suits its subject, brings learned material back before it fades, and proposes what to learn next.

This document covers product requirements only. The technical spec comes after Barb approves it. Mockups of the main screens are linked at the end.

Three things here are new and need Barb's judgement:

1. **Lesson type belongs to the lesson, not the topic.** The Bible path already mixes story lessons (Genesis) with close-reading lessons (Proverbs). The companion picks the shape per lesson.
2. **The day is built around a time budget, not a to-do list.** Reviews come first and are capped, then one new lesson. Missed days do not pile up.
3. **Suggestions are pointers, never content.** A suggestion can become a lesson only after its sources are found and approved.

Requirements are numbered so Barb can comment on them one by one. Each is marked **Must** (in the first build), **Should** (soon after) or **Later**.

## What the prototypes taught us

Nine prototypes produced six rules. The verdicts below are Barb's own, from 1 and 2 December.

| Prototype | Type | Barb's verdict | What it taught |
| --- | --- | --- | --- |
| [Sewers, Slope and Pumps](https://claude.ai/artifact/MQFZdUKpN6f9xfQmfXgsuq) | Mechanism | Loved guessing first and the visuals. Wanted the explanation before the interactive parts, less clicking, more depth, and a way to ask questions. | Explain first, then let her play. Give her a place to ask. |
| [The Journey of a Flush](https://claude.ai/artifact/H2u9AaExcxkvJKaiVUShzE) | Mechanism | Boring. A plain list of stages with no real pictures. | A list of facts is not a lesson. Open a topic with a broad overview, then go deep. |
| Three overview options: [Under the City](https://claude.ai/artifact/WurpSoBfyBiWFWggUcZWgK), [The Hidden River](https://claude.ai/artifact/RJoM4Diz6AkowuzydWKEw2), [Wastewater Lab](https://claude.ai/artifact/M2ugjXifBVzuvd8HrHwpvZ) | Mechanism | No pick yet. | Open. See question 7 at the end. |
| [Abram Leaves Home](https://claude.ai/artifact/Ut815XosEdNkWPqS88igaz) | Story | Asked for the best-known stories across both Testaments. | A long subject needs a path she can see, with deep dives off it. |
| [Creation and Eden](https://claude.ai/artifact/RzptcEycJ4H9iWfU3FSzVH) | Story | Use the full window. Use a font like the Claude app. No verdict on the teaching yet. | Full width and a reading serif everywhere. |
| [How to Read a Proverb](https://claude.ai/artifact/UipcSBRWWQzafYgjDDop7Z) | Literature, taught as history | Fragmented. Did not understand common proverbs any better. | Facts about a text do not teach the text. |
| [Six Proverbs, Read Slowly](https://claude.ai/artifact/6Z8Hv4rjMijGPa8FUiMqdE) | Literature | Much more engaging and educational. | Keep the text in front of her and repeat a few moves on it. |

The six rules that follow from this:

1. **Shape follows subject.** The same material taught in the wrong shape failed (Proverbs as history) and in the right shape worked.
2. **One thing stays on screen.** Each working lesson has an anchor: the system diagram, the path, or the text.
3. **Explain before interact.** She guesses first, then gets a clear explanation, then explores.
4. **Few moves, repeated.** Three moves done six times beat twelve different widgets.
5. **Every fact has a source she approved.** Sources are shown before a lesson is written.
6. **She can always ask.** Answers come only from the lesson's sources.

## Topic types

The companion teaches in four shapes. Three are tested; Skill is a proposal until it has a prototype.

|  | Mechanism | Story | Literature | Skill |
| --- | --- | --- | --- | --- |
| Example | San Francisco wastewater | Bible story path, Genesis | Proverbs, The Raven | Lead with your point (writing) |
| Status | Tested, mixed verdicts | Tested, no teaching verdict yet | Tested, worked | Not prototyped |
| Her question | How does it work, and why is it built this way? | What happened, to whom, where, and what do people make of it? | What does it say, how does it say it, and do I agree? | Can I do it? |
| What stays on screen | A labelled picture of the whole system | Her place on the path, with map and timeline | The text itself | Her attempt beside a model |
| Core moves | Overview, run a working model, trace cause and effect | Read the source in beats, meet the cast, place it on map and timeline, hear both sides of a debate | Read it, look closely, weigh it. Repeat for each passage | See a worked example, try, compare, try again |
| Rebuild from memory | Put the stages in order, label the parts | Put the events in order | Finish the line | Do it again on fresh material |
| What review asks | Order, name the part, what happens if | Who, where, what came next | Finish the line, say it in your own words, how do the lines relate | One new short exercise |
| Sources | Operator and agency documents, engineering explainers, one video | The primary text, an encyclopaedia, named scholars on each side, one video | The text, a reference work for terms, named interpreters | A named teacher's method, published examples |
| Failure to avoid | A list of stages | Facts with no thread between them | Facts around the text in place of the text | Reading about it in place of doing it |

Requirements:

- **L1 (Must).** Every lesson has exactly one type. A topic may mix types: the Bible path holds Story lessons and Literature lessons.
- **L2 (Must).** The companion proposes a type when it outlines a lesson and says why in one line. Barb can change it before the lesson is written.
- **L3 (Must).** The first build ships Mechanism, Story and Literature.
- **L4 (Should).** Skill ships after one prototype of "Lead with your point" earns a good verdict.
- **L5 (Should).** A lesson may borrow one block from another type, placed after the main work and folded shut. Example: where the Proverbs come from, at the end of the close reading.
- **L6 (Later).** When a topic fits none of the four, the companion says so and proposes a prototype of a new shape. It does not force the topic into the nearest one.

## Book topics (added 6 December 2026)

Barb chose Learning Studio as the one hub for books as well as topics. A book becomes a topic, and
each chapter a lesson in the shape of her Sapiens reading companion: Primer, Notes, My highlights,
Fact check, then the usual rebuild, quiz, explain and review. The pilot is Outlive (Peter Attia, 2023).

| | Chapter |
| --- | --- |
| Her question | What does this chapter argue, does it hold up, and what did I make of it? |
| What stays on screen | The chapter's argument as numbered moves |
| Steps | Primer (before reading: what to watch for, key terms, a question to carry, guesses), Notes (the argument), Highlights and fact check, Rebuild, Quiz, Explain, Save |
| Rebuild from memory | Put the moves of the argument in order |
| What review asks | Order the moves, why does the author say this, explain it |
| Sources | The book, read in full; her own highlights export; dated research for the fact check |
| Failure to avoid | A summary that replaces reading the chapter |

- **B1 (Must).** A Book topic names its book, which is one of its sources and is read in full before any chapter is written. Each chapter lesson names its chapter and anchors on the chapter's argument map.
- **B2 (Must).** A chapter lesson opens with a primer read before the chapter: what to watch for, key terms, a question to carry, and guesses. It then asks her to go and read the chapter.
- **B3 (Must).** Her highlights are quoted word for word from her export and placed beside the move of the argument they belong to.
- **B4 (Must).** The fact check labels each checked claim of the book Holds up, Updated, Disputed or Interpretation. Every label but Interpretation cites evidence from a dated source other than the book; Disputed shows at least two named views.
- **B5 (Must).** No spoilers: nothing in a chapter lesson cites the book past that chapter.
- **B6 (Should).** A book can be marked "keep me current"; every fact check row records the day it was checked, so a re-check every few months can find what is stale (the re-check itself is a later step).

## What every lesson shares

All four shapes run the same seven steps, in this order: guess, learn, explore, rebuild from memory, quiz, explain it back, record.

- **S1 (Must).** A lesson opens with a guess before any teaching, and shows the guess again at the end.
- **S2 (Must).** A clear explanation comes before anything interactive.
- **S3 (Must).** Each lesson has one anchor that stays in view while she works. The type decides what it is.
- **S4 (Must).** Each lesson ends with a rebuild from memory (for a book chapter, one Check step: quick multiple choice on what the author said, then on thinking it through, with optional answers in her own words that she marks herself and that never hold her up), a short quiz with reasons for each answer, and an explanation in her own words.
- **S5 (Must).** Every statement carries a tag and a numbered source. Tags are: The text, Context, Debated, My reasoning. Nothing is stated without one. On the page, every statement shows its numbered sources, but only Debated and My reasoning show their tag; The text and Context are the ordinary case, said once at the top of the lesson and kept for screen readers (Barb, 7 Dec 2026: a tag on every line is distracting).
- **S6 (Must).** Where sources disagree, both sides are shown by name, and no side is marked correct.
- **S7 (Must).** The Ask box is on every lesson. It answers only from that lesson's sources and says so when they do not cover the question.
- **S8 (Must).** Finishing a lesson saves a record: her guess, her answers, her explanation, and the items that will come back in review.
- **S9 (Should).** From the second lesson of a topic on, a lesson opens with two warm-up questions from the one before.
- **S10 (Should).** A question the Ask box could not answer is saved as a possible future topic. See Suggestions.
- **S11 (Must).** Pages use the full window, a reading serif, and Barb's design rules: contrast, type sizes, touch targets, light and dark.

## Today: the daily queue

Today is the home screen. It answers one question: what should I do now, and how long will it take?

- **T1 (Must).** Today shows an ordered queue with a time estimate for each item and for the whole day.
- **T2 (Must).** The queue is built in this order: review first, then one new lesson, then anything waiting on Barb, such as a source list to approve.
- **T3 (Must).** Barb sets a daily time budget. The proposed default is 30 minutes: about 6 for review and about 20 for one lesson.
- **T4 (Must).** Up to two topics are active at once. The new lesson alternates between them unless Barb picks.
- **T5 (Must).** She can swap the lesson for the other active topic, skip it for today, or do a second lesson when she has time.
- **T6 (Must).** Missed days do not pile up. Lessons simply wait. Overdue reviews are capped at the daily limit and served oldest first.
- **T7 (Must).** A lesson appears in the queue only when its sources are approved and it is written. Until then it shows as waiting on her.
- **T8 (Must).** She can type a topic or question on Today at any moment. It goes to her list and is not started automatically.
- **T9 (Should).** Today shows the days she learned this week and when the next reviews fall. It shows no streak and no points.
- **T10 (Should).** A lesson can be paused and resumed at the same step, on the same or a later day.
- **T11 (Later).** A daily reminder at a time she chooses. Not in the first build.

An Up next list sits behind the two active topics. When a topic finishes, the first item in Up next becomes active, and Barb can reorder the list at any time.

## Review

Review brings back what each lesson saved, on a schedule Barb approved on 1 December: 2 days after the lesson, then 7, 21 and 60 days, then every 60. A missed item returns in 2 days.

- **R1 (Must).** Review items come only from finished lessons. Each item was written with the lesson and cites the same source.
- **R2 (Must).** Each lesson type has its own item forms, listed in the Topic types table. Explain-it-again is available to every type.
- **R3 (Must).** A session mixes items from different topics and types in one shuffled run.
- **R4 (Must).** A session is capped at 10 items, about 6 minutes. Extra items wait until tomorrow, oldest first.
- **R5 (Must).** After each answer she sees whether it was right, the reason, the source, and the date it returns.
- **R6 (Must).** For explain-it-again she writes from memory, then sees the lesson's sourced key points beside her first answer, and marks herself: got it, partly, or missed it. The companion does not grade her prose.
- **R7 (Must).** Each item links back to its exact spot in the lesson.
- **R8 (Must).** She can stop a session at any item. The rest move to the next day without penalty.
- **R9 (Should).** A review calendar shows what returns on which day for the next 60 days.
- **R10 (Should).** An item missed three times in a row is flagged, with an offer to reopen that part of the lesson.
- **R11 (Should).** She can retire an item she no longer wants to see.
- **R12 (Later).** A monthly look-back: what she learned, what stuck, what did not.

One honest limit: the mixed review session has never been prototyped. The mockup is the first picture of it.

## Suggestions

The companion proposes what to learn next, and every proposal says where it came from. A suggestion is a pointer to a possible topic. It states no facts and teaches nothing until its sources are approved.

Suggestions come from five places:

| Where it comes from | Example |
| --- | --- |
| The next step on a path she is on | After Creation and Eden: Noah and the Flood |
| A question she asked that the lesson's sources could not answer | Saved from the Ask box |
| Something a lesson's sources mention but the lesson did not cover | A deep dive off the path, such as Genesis 12 |
| The same shape on a new subject, after a shape earned a good verdict | Close reading worked for Proverbs, so: The Raven |
| Her own list | Anything she typed on Today |

- **G1 (Must).** Every suggestion shows its reason in one line, its type, and its rough size in lessons.
- **G2 (Must).** At most three suggestions are shown at a time. Her own list is shown in full and never counts against the three.
- **G3 (Must).** Each suggestion has three actions: add to Up next, not now, not interested. Not interested is remembered.
- **G4 (Must).** Nothing starts by itself. A suggestion she accepts goes through Adding a topic like any other.
- **G5 (Must).** A suggestion does not claim that sources exist until the companion has found them, and says which stage it is at: idea only, sources found, or sources approved.
- **G6 (Should).** Suggestions appear in three places: at the end of a lesson (one), at the end of a topic (up to three), and on the What next screen.
- **G7 (Should).** Suggestions lean toward shapes and subjects she rated well, and say so when that is the reason.
- **G8 (Later).** Links across topics, such as a flood story in two traditions. Only when both lessons exist and a source makes the link.

## Adding a topic

A topic goes from an idea to her queue in five steps, and two of them are hers.

1. **She says what she wants**, in her own words: a subject, a question, a poem, a skill.
2. **The companion proposes a plan**: the lesson type with a one-line reason, and a draft path of lessons with rough times.
3. **The companion proposes sources**: each with its publisher, what it will be used for, and whether it has been read in full.
4. **She approves**, edits, adds a source of her own, or parks the topic in Up next.
5. **The first lesson is written** from the approved sources and joins her queue.

- **A1 (Must).** No lesson is written before its sources are approved.
- **A2 (Must).** Approval is given once per path. A later lesson that needs a new source is held and flagged until she approves that source.
- **A3 (Must).** Every source shown has been opened and checked to exist. No link is ever guessed.
- **A4 (Must).** She can change the proposed type, drop or reorder lessons in the path, and add her own sources.
- **A5 (Must).** Decisions that shape a whole topic are asked once and shown on the topic page. For the Bible path these were translation, book order and framing.
- **A6 (Must).** Adding a third topic while two are active either parks it in Up next or pauses one active topic. She chooses.
- **A7 (Should).** Lessons are written one or two ahead, not all at once, so the path can change as she gives verdicts. She can choose to open a topic's lessons as soon as they are written instead; she chose this for the Bible story path on 8 December 2026.
- **A8 (Should).** After each lesson she gives a one-tap verdict: worked, mixed, or did not work, with an optional note. This is what steers shapes and suggestions.
- **A10 (Must).** Everything waiting on her approval, plans and sources from every topic, is in one place she reaches from Today, which shows how many wait. She can accept a plan or approve or reject a source there, and each source says which written lessons it would open. Added 4 December 2026 at her request.
- **A9 (Later).** A finished topic can be exported as notes to the Learning folder of her Obsidian vault. Thinking OS is never changed.

## Mockups

Six screens are drawn in [Learning Studio: screen mockups](https://claude.ai/artifact/5BvEve9vSwk8xX8W1zW2Vn). They hold sample data, and the links between screens work in Play.

| Screen | Shows | Requirements |
| --- | --- | --- |
| 1. Today | The day's queue, budget, week, Up next | T1 to T10 |
| 2. Review session | One item answered, the session mix, the other item forms | R1 to R8 |
| 3. Lesson shapes by type | The four shapes side by side | L1 to L4, S1 to S4 |
| 4. Add a topic | Plan and sources for The Raven, waiting for approval | A1 to A6 |
| 5. Topic page | The Bible story path, deep dives, decisions, record | A5, A7, S8 |
| 6. What next | Three suggestions with reasons, and her own list | G1 to G6 |

## Out of scope for the first build

- Other learners, accounts or sharing.
- A phone app. Pages work at phone width, and the laptop browser comes first.
- Points, streaks, badges or leaderboards.
- Any lesson, answer or suggestion that states a fact without an approved source.
- Topics that start by themselves.
- Reminders, voice, and export to Obsidian. These are marked Later.
- Any change to Thinking OS, at any stage.

## How we will know it works

These are proposed measures for the four weeks after the first build. Barb should change any that do not match what she wants from it.

- She opens Today on at least 4 days a week.
- She finishes the queue on most of those days within her budget.
- At the 21-day review she gets at least 3 of 4 items right.
- Most lessons get a verdict of worked, and no shape gets two did-not-work verdicts running without being changed.
- She marks got it on explain-it-again for topics she has finished.

## Questions for Barb

Each has a recommendation. A short reply such as "1 yes, 2 three topics" is enough.

1. **Daily budget.** Is 30 minutes the right default? Recommended: yes, and adjustable.
2. **Topics at once.** Two active topics? Recommended: two, so each one moves every other day.
3. **Streaks.** None at all? Recommended: none. Show the days learned and nothing to lose.
4. **Explain-it-again.** Mark yourself against sourced key points, or have the companion comment on your answer? Recommended: mark yourself, because a comment on your prose would be the companion's opinion, not a sourced fact.
5. **Source approval.** Once per path, with new sources flagged? Recommended: yes. Per lesson is safer and slower.
6. **Skill lessons.** Prototype "Lead with your point" before the technical spec, or after? Recommended: write the spec for the three tested shapes and prototype Skill alongside.
7. **Wastewater overview.** Which of the three options should set the Mechanism shape: Under the City, The Hidden River or Wastewater Lab? No recommendation; this needs your eye.
8. **Where you use it.** Still the laptop browser first? A daily review is the part most likely to happen on a phone. Recommended: laptop first, with review made comfortable on a phone.
9. **Reminders.** Leave out of the first build? Recommended: yes.
