import { lessonAvailability } from "./gate.ts";
import { isDrill, problemOf, work } from "./drills.ts";
import { INTERACTIVES } from "./interactives.ts";
import { passageHas } from "./notes.ts";
import { writtenAhead } from "./stage.ts";
import { normalise } from "./text.ts";
import type { LearnerRecord } from "./record.ts";
import {
  ANCHOR_BLOCKS,
  FORMS_BY_TYPE,
  allBlocks,
  reviewItemsOf,
  allItems,
  type Block,
  type Claim,
  type ClaimOrRef,
  type Idea,
  type Lesson,
  type Quote,
  type ReviewItem,
  type Topic,
} from "./schemas.ts";

export type NotesFile = { hash: string; passages: Map<string, string> };

export type TopicContent = {
  topic: Topic;
  lessons: Lesson[];
  notes: Map<string, NotesFile>; // by source id
  ideas?: Idea[]; // suggestions the authoring job wrote for this topic
};

export type CheckOptions = {
  record?: LearnerRecord; // run with her record: approvals are checked too
  changedFiles?: string[]; // run on an authoring branch: only content/ may change
};

/** Every claim written in a lesson (not the {see} references), with where it sits. */
export function claimsOf(lesson: Lesson): Claim[] {
  const out: Claim[] = [];
  const add = (c: ClaimOrRef) => {
    if ("kind" in c) out.push(c);
  };
  lesson.predict.forEach((p) => p.reveal.forEach(add));
  for (const b of allBlocks(lesson)) {
    if (b.block === "Claims") b.props.claims.forEach(add);
    if (b.block === "ReadingDesk") {
      Object.values(b.props.relations).forEach((r) => add(r.note));
      for (const p of b.props.passages) {
        p.looks.forEach((l) => add(l.claim));
        p.weigh.notes.forEach(add);
      }
    }
    blockClaims(b).forEach(add);
  }
  for (const it of allItems(lesson).values()) it.reason.forEach(add);
  return out;
}

/** The claims held by the phase 3 blocks. */
export function blockClaims(b: Block): Claim[] {
  switch (b.block) {
    case "BeatReader":
      return b.props.beats.map((x) => x.summary);
    case "Cast":
      return b.props.people.map((x) => x.claim);
    case "Compare":
      return b.props.claims;
    case "Debate":
      return b.props.notes;
    case "Sorter":
      return [...b.props.items.flatMap((x) => x.notes), ...(b.props.note ? [b.props.note] : [])];
    case "Timeline":
      return [...b.props.rows.map((r) => r.claim), ...(b.props.claims ?? [])];
    case "Sequence":
      return b.props.columns.flatMap((c) => c.steps);
    case "SystemPicture":
      return b.props.parts.map((x) => x.claim);
    case "WorkingModel":
      return [...b.props.controls.flatMap((c) => c.states.flatMap((st) => st.claims)), ...(b.props.after ?? [])];
    case "WhatIf":
      return b.props.reason;
    case "Facts":
      return [...b.props.facts.map((f) => f.claim), ...(b.props.note ? [b.props.note] : [])];
    case "WorkedExample":
      return [b.props.say];
    case "TileTray":
      return b.props.rows.map((r) => r.claim);
    case "Primer":
      return [...b.props.watchFor.map((w) => w.claim), ...(b.props.terms ?? []).map((t) => t.claim)];
    case "ArgumentMap":
      return [b.props.thesis, ...b.props.steps.flatMap((x) => [...x.claims, ...(x.figure?.claims ?? [])])];
    case "FactCheck":
      return [...(b.props.summary ? [b.props.summary] : []), ...b.props.rows.flatMap((r) => [r.claim, ...r.now])];
    default:
      return [];
  }
}

/** The things inside a block that a review item can point at (R7). */
export function spotsIn(b: Block): string[] {
  switch (b.block) {
    case "ReadingDesk":
      return b.props.passages.map((p) => p.id);
    case "BeatReader":
      return b.props.beats.map((x) => x.id);
    case "Sorter":
      return b.props.items.map((x) => x.id);
    case "SystemPicture":
      return b.props.parts.map((x) => x.id);
    case "ArgumentMap":
      return b.props.steps.map((x) => x.id);
    case "FactCheck":
      return b.props.rows.map((x) => x.id);
    case "Highlights":
      return b.props.items.map((x) => x.id);
    default:
      return [];
  }
}

/**
 * The content check. Returns a list of failures, empty when the content is sound.
 * Schema validation happens before this, when the files are loaded.
 */
export function checkContent(set: TopicContent[], opts: CheckOptions = {}): string[] {
  const errors: string[] = [];
  const lessonIds = new Set<string>();

  for (const { topic, lessons, notes, ideas } of set) {
    const T = `topic ${topic.id}`;
    // ideas name what they came from, and that must exist (G1, G5)
    for (const i of ideas ?? []) {
      const I = `${T}: idea ${i.id}`;
      if (i.kind === "source-mention") {
        if (!i.because.sourceId || !topic.sources.some((s) => s.id === i.because.sourceId)) errors.push(`${I} must name one of the topic's sources`);
        else if (!i.because.at || !notes.get(i.because.sourceId)?.passages.has(i.because.at)) errors.push(`${I} must point at a passage in ${i.because.sourceId}'s notes`);
      } else {
        const l = lessons.find((x) => x.id === i.because.lessonId);
        if (!l) errors.push(`${I} must name a lesson of this topic`);
        else if (l.type !== i.type) errors.push(`${I} is a ${i.type} idea, but ${l.id} is a ${l.type} lesson`);
      }
    }
    const sourceIds = new Set(topic.sources.map((s) => s.id));
    if (sourceIds.size !== topic.sources.length) errors.push(`${T}: a source id is used twice`);

    for (const s of topic.sources) {
      const n = notes.get(s.id);
      if (!n) errors.push(`${T}: source ${s.id} has no notes file (${s.notesFile})`);
      else if (n.hash !== s.notesHash) errors.push(`${T}: source ${s.id}: notesHash does not match its notes file; run npm run hash-notes after checking the notes`);
    }

    // B1: a Book topic names its book among its sources, read in full; chapter lessons live only in Book topics
    if (topic.book) {
      const b = topic.sources.find((s) => s.id === topic.book!.source);
      if (!b) errors.push(`${T}: the book ${topic.book.source} is not one of the topic's sources`);
      else if (!b.readInFull) errors.push(`${T}: the book ${b.id} must be read in full before any chapter is written`);
    }
    for (const p of topic.path) if (p.type === "chapter" && !topic.book) errors.push(`${T}: path lesson ${p.lessonId} is a chapter, but the topic is not a Book topic`);

    for (const p of topic.path) {
      const l = lessons.find((x) => x.id === p.lessonId);
      if ((p.stage === "drafted" || p.stage === "ready") && !l) errors.push(`${T}: path lesson ${p.lessonId} is ${p.stage} but has no lesson file`);
      if (l && l.type !== p.type) errors.push(`${T}: lesson ${l.id} is type ${l.type} but the path says ${p.type}`);
    }

    // review entries are keyed by item id within a topic, so an id is used once per topic
    const topicItems = new Map<string, string>();
    for (const lesson of lessons)
      for (const it of reviewItemsOf(lesson)) {
        const other = topicItems.get(it.id);
        if (other && other !== lesson.id) errors.push(`${T}: review item id ${it.id} is used by lessons ${other} and ${lesson.id}`);
        topicItems.set(it.id, lesson.id);
      }

    for (const lesson of lessons) {
      const L = `lesson ${lesson.id}`;
      if (lessonIds.has(lesson.id)) errors.push(`${L}: the id is used by another lesson`);
      lessonIds.add(lesson.id);
      if (lesson.topicId !== topic.id) errors.push(`${L}: topicId is ${lesson.topicId} but it sits in topic ${topic.id}`);
      if (!topic.path.some((p) => p.lessonId === lesson.id)) errors.push(`${L}: not on the topic's path`);
      errors.push(...checkLesson(lesson, topic, notes));
    }

    if (opts.record) {
      for (const lesson of lessons) {
        const p = topic.path.find((x) => x.lessonId === lesson.id);
        if (p?.stage !== "ready") continue;
        const a = lessonAvailability(topic, lesson, opts.record);
        if (!a.ok && a.reason === "sources")
          errors.push(`lesson ${lesson.id}: ready, but waiting on her approval of ${a.waiting.map((w) => `${w.source.id} (${w.status})`).join(", ")}`);
        if (!a.ok && a.reason === "plan") errors.push(`lesson ${lesson.id}: ready, but the plan she approved is not the current one`);
      }
      // A7: lessons are written one or two ahead of her, not all at once, unless she chose to open them all
      const ahead = writtenAhead({ topic, lessons, notes }, opts.record);
      if (ahead.length > 2 && !topic.openAll) errors.push(`topic ${topic.id}: ${ahead.length} lessons are written ahead of her (${ahead.join(", ")}); keep it to two`);
    }
  }

  for (const f of opts.changedFiles ?? []) {
    if (!f.startsWith("content/")) errors.push(`authoring branch: ${f} is outside content/`);
  }
  return errors;
}

function checkLesson(lesson: Lesson, topic: Topic, notes: Map<string, NotesFile>): string[] {
  const errors: string[] = [];
  const L = `lesson ${lesson.id}`;
  const topicSources = new Map(topic.sources.map((s) => [s.id, s]));
  const lessonSources = new Set(lesson.sources);

  const claims = claimsOf(lesson);
  // A source that a claim or a quote rests on must have been read in full. A source used only
  // as a link (a video to watch, say) need not be, and its limits say so.
  const restsOn = new Set<string>(claims.flatMap((c) => c.cite.map((ct) => ct.src)));
  for (const b of allBlocks(lesson)) {
    if (b.block === "ReadingDesk" || b.block === "BeatReader") restsOn.add(b.props.textSource);
    if (b.block === "Compare" || b.block === "Debate") [b.props.a, b.props.b].forEach((x) => restsOn.add(x.quote.src));
  }
  for (const sid of lesson.sources) {
    const s = topicSources.get(sid);
    if (!s) {
      errors.push(`${L}: cites source ${sid}, which its topic does not have`);
      continue;
    }
    if (restsOn.has(sid) && !s.readInFull) errors.push(`${L}: rests on source ${sid}, which was not read in full`);
    if (!restsOn.has(sid) && !s.readInFull && !s.limits) errors.push(`${L}: source ${sid} was not read in full and its limits do not say why`);
  }

  // ids
  const claimIds = new Map<string, Claim>();
  for (const c of claims) {
    if (claimIds.has(c.id)) errors.push(`${L}: claim id ${c.id} is used twice`);
    claimIds.set(c.id, c);
  }
  const blocks = allBlocks(lesson);
  const blockIds = new Map(blocks.map((b) => [b.id, b]));
  if (blockIds.size !== blocks.length) errors.push(`${L}: a block id is used twice`);
  const items = [...lesson.rebuild, ...lesson.quiz, ...lesson.review.extra];
  const itemIds = new Set<string>();
  for (const it of items) {
    if (itemIds.has(it.id)) errors.push(`${L}: review item id ${it.id} is used twice`);
    itemIds.add(it.id);
  }
  const predictIds = new Set(lesson.predict.map((p) => p.id));
  if (predictIds.size !== lesson.predict.length) errors.push(`${L}: a predict id is used twice`);

  // citations: a source of this lesson, and a passage in that source's notes
  const checkCite = (c: Claim) => {
    for (const ct of c.cite) {
      if (!lessonSources.has(ct.src)) {
        errors.push(`${L}: claim ${c.id} cites ${ct.src}, which is not one of the lesson's sources`);
        continue;
      }
      const n = notes.get(ct.src);
      for (const at of ct.at.split(/\s*;\s*/)) {
        if (n && !n.passages.has(at)) errors.push(`${L}: claim ${c.id} points at "${at}", which is not a passage in ${ct.src}'s notes`);
      }
    }
  };
  claims.forEach(checkCite);

  // reasoning leads back to sourced claims
  const leadsToSource = (cid: string, seen: Set<string>): boolean => {
    if (seen.has(cid)) return false;
    seen.add(cid);
    const c = claimIds.get(cid);
    if (!c) return false;
    if (c.kind !== "reasoning") return c.cite.length > 0;
    return (c.basedOn ?? []).every((b) => leadsToSource(b, seen));
  };
  for (const c of claims) {
    if (c.kind !== "reasoning") continue;
    for (const b of c.basedOn ?? []) if (!claimIds.has(b)) errors.push(`${L}: reasoning claim ${c.id} is based on ${b}, which does not exist`);
    if (!leadsToSource(c.id, new Set())) errors.push(`${L}: reasoning claim ${c.id} does not lead back to a sourced claim`);
  }

  // quotes are found in the notes
  const checkQuote = (q: Quote, where: string) => {
    if (!lessonSources.has(q.src)) errors.push(`${L}: ${where} quotes ${q.src}, which is not one of the lesson's sources`);
    const passage = notes.get(q.src)?.passages.get(q.at);
    if (!passage) errors.push(`${L}: ${where} points at "${q.at}", which is not a passage in ${q.src}'s notes`);
    else if (!passageHas(passage, q.text)) errors.push(`${L}: ${where}: "${q.text}" is not found in ${q.src} at ${q.at}`);
  };

  // anchor
  const anchor = blockIds.get(lesson.anchor);
  const inWork = [...lesson.learn, ...lesson.explore].some((b) => b.id === lesson.anchor);
  if (!anchor || !inWork) errors.push(`${L}: the anchor ${lesson.anchor} is not a block in learn or explore`);
  else if (!ANCHOR_BLOCKS[lesson.type].includes(anchor.block)) errors.push(`${L}: a ${anchor.block} block cannot be the anchor of a ${lesson.type} lesson`);

  // S2: the learn step explains before anything is asked of her
  if (!lesson.learn.some((b) => b.block === "Claims")) errors.push(`${L}: the learn step needs a Claims block that explains before the work starts`);

  // blocks
  for (const b of blocks) {
    if (b.block === "Video") {
      const s = topicSources.get(b.props.source);
      if (!s || s.kind !== "video" || !lessonSources.has(b.props.source)) errors.push(`${L}: video ${b.id} needs a video source of this lesson`);
    }
    if (b.block === "ReadingDesk") {
      const rel = b.props.relations;
      const passageIds = new Set<string>();
      for (const p of b.props.passages) {
        if (passageIds.has(p.id)) errors.push(`${L}: passage id ${p.id} is used twice`);
        passageIds.add(p.id);
        if (!rel[p.relation]) errors.push(`${L}: passage ${p.id} names relation ${p.relation}, which the desk does not have`);
        p.lines.forEach((line, i) =>
          checkQuote({ text: line.map((s) => s.t).join(""), src: b.props.textSource, at: p.at }, `passage ${p.id} line ${i + 1}`),
        );
        const marks = new Set(p.lines.flat().map((s) => s.m).filter(Boolean));
        for (const l of p.looks) if (!marks.has(l.mark)) errors.push(`${L}: passage ${p.id} has a note for mark ${l.mark} but no words carry it`);
      }
    }
  }

  // phase 3 blocks
  for (const b of blocks) {
    const B = `block ${b.id}`;
    switch (b.block) {
      case "BeatReader":
        for (const beat of b.props.beats) for (const v of beat.verses) checkQuote({ text: v.text, src: b.props.textSource, at: v.at }, `${B} beat ${beat.id}`);
        break;
      case "Compare":
      case "Debate":
        checkQuote(b.props.a.quote, `${B} side a`);
        checkQuote(b.props.b.quote, `${B} side b`);
        if (b.block === "Debate") {
          const sides = new Set(b.props.notes.filter((c) => c.kind === "debated").map((c) => c.side));
          if (sides.size < 2) errors.push(`${L}: ${B} needs at least two named views (S6)`);
        }
        break;
      case "Sorter":
        for (const it of b.props.items) if (it.answer >= b.props.columns.length) errors.push(`${L}: ${B} item ${it.id} answer is out of range`);
        break;
      case "WhatIf":
        if (b.props.answer >= b.props.options.length) errors.push(`${L}: ${B} answer is out of range`);
        break;
      case "Timeline":
        for (const r of b.props.rows)
          if (r.from > r.to || r.from < b.props.from || r.to > b.props.to) errors.push(`${L}: ${B} row ${r.claim.id} falls outside its line`);
        break;
      case "Facts":
        for (const f of b.props.facts) if (!normalise(f.claim.text).includes(normalise(f.big))) errors.push(`${L}: ${B}: the figure "${f.big}" is not in the words of claim ${f.claim.id}`);
        break;
      case "WorkedExample":
        if (!isDrill(b.props.drill)) errors.push(`${L}: ${B} names drill ${b.props.drill}, which is not registered`);
        else {
          // the example's final answer must be in the words she is told to say
          const w = work({ drill: b.props.drill, a: b.props.a, b: b.props.b });
          const ans = w.answerText ?? String(w.answer);
          if (!new RegExp(`\\b${ans.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(b.props.say.text)) errors.push(`${L}: ${B}: the answer ${ans} is not in the words of claim ${b.props.say.id}`);
        }
        break;
      case "TileTray": {
        const all = b.props.rows.flatMap((r) => r.tiles);
        if (new Set(all).size !== all.length) errors.push(`${L}: ${B} shows a tile in more than one place`);
        break;
      }
      case "Practice":
        for (const lv of b.props.levels) if (!isDrill(lv.drill)) errors.push(`${L}: ${B} names drill ${lv.drill}, which is not registered`);
        break;
      case "WorkingModel": {
        const reg = INTERACTIVES[b.props.interactive];
        if (!reg) {
          errors.push(`${L}: ${B} names interactive ${b.props.interactive}, which is not registered`);
          break;
        }
        for (const [cid, states] of Object.entries(reg.controls)) {
          const c = b.props.controls.find((x) => x.id === cid);
          if (!c) errors.push(`${L}: ${B} is missing control ${cid}`);
          else if (c.states.map((x) => x.id).join() !== states.join()) errors.push(`${L}: ${B} control ${cid} needs states ${states.join(", ")}`);
        }
        break;
      }
    }
  }

  // predictions
  for (const p of lesson.predict) {
    if (p.answer !== undefined && p.answer >= p.options.length) errors.push(`${L}: predict ${p.id} answer is out of range`);
  }

  // review items
  const checkItem = (it: ReviewItem) => {
    const I = `${L}: review item ${it.id}`;
    for (const r of it.reason) if (!("kind" in r) && !claimIds.has(r.see)) errors.push(`${I} refers to claim ${r.see}, which does not exist`);
    const spot = blockIds.get(it.spot.block);
    if (!spot) errors.push(`${I} points at block ${it.spot.block}, which does not exist`);
    else if (it.spot.item && !spotsIn(spot).includes(it.spot.item)) errors.push(`${I} points at ${it.spot.item} in ${it.spot.block}, which does not exist`);
    const n = it.options?.length ?? 0;
    if (it.form !== "exercise" && it.drill) errors.push(`${I}: only an exercise item names a drill`);
    if (it.form === "exercise") {
      if (!it.drill || !isDrill(it.drill)) errors.push(`${I}: an exercise item needs a registered drill`);
      else problemOf(it.drill, "check"); // a drill that cannot make a problem throws here, not in front of her
      if (it.answer !== null) errors.push(`${I}: an exercise item's answer is worked out by its drill, so it is null`);
      if (it.options) errors.push(`${I}: an exercise item has no options; she types the answer`);
    } else if (it.form === "explain" || it.form === "recall") {
      if (it.answer !== null) errors.push(`${I}: an ${it.form} item has no marked answer; she marks herself`);
      if (it.options) errors.push(`${I}: an ${it.form} item has no options`);
    } else if (it.form === "order") {
      const a = Array.isArray(it.answer) ? it.answer : [];
      if (a.length !== n || new Set(a).size !== n || a.some((x) => x >= n)) errors.push(`${I}: an order answer must list every option once`);
    } else {
      if (typeof it.answer !== "number" || it.answer >= n) errors.push(`${I}: answer is out of range`);
    }
    if (it.form === "finish-line") {
      if (!it.cue) errors.push(`${I}: a finish-line item needs the line she is given`);
      else {
        checkQuote(it.cue, `review item ${it.id} cue`);
        const right = typeof it.answer === "number" ? it.options?.[it.answer] : undefined;
        if (right) checkQuote({ text: right, src: it.cue.src, at: it.cue.at }, `review item ${it.id} answer`);
      }
    }
  };
  items.forEach(checkItem);

  for (const u of lesson.review.use) if (!itemIds.has(u)) errors.push(`${L}: review uses ${u}, which is not a rebuild or quiz item`);
  // R2: what comes back in review uses the forms of the lesson's type
  const allowed = FORMS_BY_TYPE[lesson.type];
  for (const it of reviewItemsOf(lesson)) if (!allowed.includes(it.form)) errors.push(`${L}: review item ${it.id} is a ${it.form} item, which a ${lesson.type} lesson does not ask in review`);
  for (const k of lesson.explain.keyPoints) if (!claimIds.has(k)) errors.push(`${L}: explain key point ${k} is not a claim in the lesson`);
  errors.push(...checkChapter(lesson, topic, claims, checkQuote));
  return errors;
}

/** The chapter a locator in a book's notes falls in, such as "Chapter 3, p. 41"; null for front and back matter. */
export function chapterOf(at: string): number | null {
  const m = /^(?:chapter|ch\.?)\s*(\d+)/i.exec(at.trim());
  return m ? Number(m[1]) : null;
}

/** B1 to B5: the rules a chapter lesson keeps on top of every lesson's. */
function checkChapter(lesson: Lesson, topic: Topic, claims: Claim[], checkQuote: (q: Quote, where: string) => void): string[] {
  const errors: string[] = [];
  const L = `lesson ${lesson.id}`;
  const blocks = allBlocks(lesson);
  const chapterOnly = ["Primer", "ArgumentMap", "Highlights", "FactCheck"];
  if (lesson.type !== "chapter") {
    for (const b of blocks) if (chapterOnly.includes(b.block)) errors.push(`${L}: a ${b.block} block belongs in a chapter lesson`);
    if (lesson.chapter || lesson.primer) errors.push(`${L}: only a chapter lesson names a chapter or has a primer`);
    return errors;
  }
  const book = topic.book?.source;
  if (!book) return [`${L}: a chapter lesson must sit in a Book topic`];
  if (!lesson.chapter) errors.push(`${L}: a chapter lesson must name its chapter`);
  if (!lesson.primer) errors.push(`${L}: a chapter lesson needs a primer to read before the chapter (B2)`);
  if (!lesson.sources.includes(book)) errors.push(`${L}: a chapter lesson must cite its book, ${book}`);
  if (lesson.primer && [...lesson.learn, ...lesson.explore].some((b) => b.id === lesson.primer!.id)) errors.push(`${L}: the primer sits before the chapter, not in learn or explore`);

  // B5: nothing past the chapter she is on
  const n = lesson.chapter?.n ?? 0;
  for (const c of claims)
    for (const ct of c.cite)
      if (ct.src === book)
        for (const at of ct.at.split(/\s*;\s*/)) {
          const ch = chapterOf(at);
          if (ch !== null && ch > n) errors.push(`${L}: claim ${c.id} cites chapter ${ch} of the book, past chapter ${n} (no spoilers)`);
        }

  const steps = new Set(blocks.flatMap((b) => (b.block === "ArgumentMap" ? b.props.steps.map((s) => s.id) : [])));
  const sources = new Map(topic.sources.map((s) => [s.id, s]));
  for (const b of blocks) {
    const B = `block ${b.id}`;
    if (b.block === "ArgumentMap")
      for (const st of b.props.steps) {
        const f = st.figure;
        if (!f) continue;
        const F = `${L}: ${B} move ${st.id} figure`;
        if (f.kind === "scale") {
          if (f.min >= f.max) errors.push(`${F}: min must be below max`);
          for (const x of f.bands) if (x.from >= x.to || x.from < f.min || x.to > f.max) errors.push(`${F}: band ${x.label} must run from low to high inside the scale`);
          for (const m of f.marks) if (m.at < f.min || m.at > f.max) errors.push(`${F}: mark ${m.label} is off the scale`);
        } else {
          if (f.x.min >= f.x.max || f.y.min >= f.y.max) errors.push(`${F}: each axis must run from low to high`);
          for (const se of f.series)
            for (const [px, py] of se.points)
              if (px < f.x.min || px > f.x.max || py < f.y.min || py > f.y.max) errors.push(`${F}: a point of ${se.label} is off the chart`);
        }
      }
    if (b.block === "Highlights") {
      for (const h of b.props.items) {
        const src = sources.get(h.quote.src);
        if (src?.kind !== "highlights") errors.push(`${L}: ${B} highlight ${h.id} must come from her highlights, not ${h.quote.src}`);
        if (h.note && h.note.src !== h.quote.src) errors.push(`${L}: ${B} highlight ${h.id}: her note must come from the same export`);
        if (!steps.has(h.beside)) errors.push(`${L}: ${B} highlight ${h.id} is placed beside ${h.beside}, which is not a move of the argument`);
        checkQuote(h.quote, `${B} highlight ${h.id}`);
        if (h.note) checkQuote(h.note, `${B} highlight ${h.id} note`);
      }
    }
    if (b.block === "FactCheck") {
      for (const r of b.props.rows) {
        const R = `${L}: ${B} row ${r.id}`;
        if (r.beside !== undefined && !steps.has(r.beside)) errors.push(`${R} is placed beside ${r.beside}, which is not a move of the argument`);
        if (r.claim.kind !== "text" || !r.claim.cite.some((c) => c.src === book)) errors.push(`${R}: the claim checked must be the book's own (a text claim citing ${book})`);
        const outside: Claim[] = r.now.filter((c) => c.kind !== "reasoning" && c.cite.some((ct) => ct.src !== book));
        if (r.verdict !== "interpretation" && !outside.length) errors.push(`${R}: a ${r.verdict} verdict needs evidence from a source other than the book`);
        for (const c of outside)
          for (const ct of c.cite) {
            const s = sources.get(ct.src);
            if (s && ct.src !== book && !s.published) errors.push(`${R}: evidence from ${ct.src} needs a publication date, so she can see how current it is`);
          }
        if (r.verdict === "disputed") {
          const sides = new Set(r.now.filter((c) => c.kind === "debated").map((c) => c.side));
          if (sides.size < 2) errors.push(`${R}: a disputed claim shows at least two named views (S6)`);
        }
      }
    }
  }
  return errors;
}
