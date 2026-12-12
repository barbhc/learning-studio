import { checkContent, type TopicContent } from "./check.ts";
import { parseNotes } from "./notes.ts";
import { Idea, Lesson, Topic } from "./schemas.ts";

/**
 * C1 (docs/content-folder.md): content is read the same way on the Mac and on the iPhone, from a
 * plain list of files. Keys are paths inside the topics folder, such as "outlive/topic.json",
 * "outlive/lessons/ch01.json" or "outlive/notes/attia-outlive.md". This file only reads.
 */
export type ContentFiles = Map<string, string>;

export type Loaded = { set: TopicContent[]; errors: string[] };

/** The files a topic folder may hold. Anything else in the folder is ignored. */
export function isContentPath(path: string): boolean {
  return /^[a-z0-9-]+\/(topic\.json|ideas\.json|lessons\/[^/]+\.json|notes\/[^/]+\.md)$/.test(path);
}

const zodErrors = (where: string, issues: { path: PropertyKey[]; message: string }[]) =>
  issues.map((i) => `${where}: ${i.path.map(String).join(".") || "(root)"}: ${i.message}`);

/** Schema-check every topic, lesson and notes file. A file that fails is left out and reported. */
export function loadContentFiles(files: ContentFiles, hash: (text: string) => string): Loaded {
  const set: TopicContent[] = [];
  const errors: string[] = [];
  const readJson = (path: string): unknown => {
    try {
      return JSON.parse(files.get(path)!);
    } catch (e) {
      errors.push(`topics/${path}: not valid JSON (${(e as Error).message})`);
      return undefined;
    }
  };
  const names = [...new Set([...files.keys()].map((p) => p.split("/")[0]!))].sort();
  for (const name of names) {
    if (!files.has(`${name}/topic.json`)) continue;
    const t = Topic.safeParse(readJson(`${name}/topic.json`));
    if (!t.success) {
      errors.push(...zodErrors(`topics/${name}/topic.json`, t.error.issues));
      continue;
    }
    const topic = t.data;
    if (topic.id !== name) errors.push(`topics/${name}: the folder name must be the topic id (${topic.id})`);

    const notes: TopicContent["notes"] = new Map();
    for (const s of topic.sources) {
      const text = files.get(`${name}/${s.notesFile}`);
      if (text === undefined) continue; // reported by the content check
      notes.set(s.id, { hash: hash(text), passages: parseNotes(text) });
    }

    const lessons: Lesson[] = [];
    const prefix = `${name}/lessons/`;
    const lessonFiles = [...files.keys()].filter((p) => p.startsWith(prefix) && p.endsWith(".json")).sort();
    for (const path of lessonFiles) {
      const file = path.slice(prefix.length);
      if (file.includes("/")) continue;
      const l = Lesson.safeParse(readJson(path));
      if (!l.success) errors.push(...zodErrors(`topics/${name}/lessons/${file}`, l.error.issues));
      else if (`${l.data.id}.json` !== file) errors.push(`topics/${name}/lessons/${file}: the file name must be the lesson id (${l.data.id})`);
      else lessons.push(l.data);
    }
    const ideas: Idea[] = [];
    if (files.has(`${name}/ideas.json`)) {
      const parsed = Idea.array().safeParse(readJson(`${name}/ideas.json`));
      if (!parsed.success) errors.push(...zodErrors(`topics/${name}/ideas.json`, parsed.error.issues));
      else ideas.push(...parsed.data);
    }
    set.push({ topic, lessons, notes, ideas });
  }
  return { set, errors };
}

/**
 * The content the app serves: every topic, with any lesson that fails the content check held back.
 * The Mac reads it whenever the content folder changes; the phone when it opens.
 */
export function servedContent(loaded: Loaded): { content: TopicContent[]; problems: string[] } {
  const problems = [...loaded.errors, ...checkContent(loaded.set)];
  const bad = new Set(problems.map((p) => /^lesson ([a-z0-9-]+):/.exec(p)?.[1]).filter(Boolean));
  return { content: loaded.set.map((t) => ({ ...t, lessons: t.lessons.filter((l) => !bad.has(l.id)) })), problems };
}
