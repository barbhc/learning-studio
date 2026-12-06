import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { checkContent, type TopicContent } from "../core/check.ts";
import { parseNotes } from "../core/notes.ts";
import { Idea, Lesson, Topic } from "../core/schemas.ts";

/** The content folder in the repository. The app only reads it. */
export const CONTENT_DIR = resolve(import.meta.dirname, "..", "content", "topics");

/** The hash a source's notesHash must match: sha256 of the notes file, first 16 hex digits. */
export function notesHash(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

export type Loaded = { set: TopicContent[]; errors: string[] };

const zodErrors = (where: string, issues: { path: PropertyKey[]; message: string }[]) =>
  issues.map((i) => `${where}: ${i.path.map(String).join(".") || "(root)"}: ${i.message}`);

/** Load and schema-check every topic, lesson and notes file. A file that fails is left out and reported. */
export function loadContent(dir = CONTENT_DIR): Loaded {
  const set: TopicContent[] = [];
  const errors: string[] = [];
  if (!existsSync(dir)) return { set, errors: [`no content folder at ${dir}`] };
  for (const name of readdirSync(dir).sort()) {
    const folder = join(dir, name);
    const topicFile = join(folder, "topic.json");
    if (!existsSync(topicFile)) continue;
    const t = Topic.safeParse(readJson(topicFile, errors));
    if (!t.success) {
      errors.push(...zodErrors(`topics/${name}/topic.json`, t.error.issues));
      continue;
    }
    const topic = t.data;
    if (topic.id !== name) errors.push(`topics/${name}: the folder name must be the topic id (${topic.id})`);

    const notes: TopicContent["notes"] = new Map();
    for (const s of topic.sources) {
      const f = join(folder, s.notesFile);
      if (!existsSync(f)) continue; // reported by the content check
      const text = readFileSync(f, "utf8");
      notes.set(s.id, { hash: notesHash(text), passages: parseNotes(text) });
    }

    const lessons: Lesson[] = [];
    const lessonDir = join(folder, "lessons");
    if (existsSync(lessonDir)) {
      for (const file of readdirSync(lessonDir).filter((f) => f.endsWith(".json")).sort()) {
        const l = Lesson.safeParse(readJson(join(lessonDir, file), errors));
        if (!l.success) errors.push(...zodErrors(`topics/${name}/lessons/${file}`, l.error.issues));
        else if (`${l.data.id}.json` !== file) errors.push(`topics/${name}/lessons/${file}: the file name must be the lesson id (${l.data.id})`);
        else lessons.push(l.data);
      }
    }
    const ideas: Idea[] = [];
    const ideasFile = join(folder, "ideas.json");
    if (existsSync(ideasFile)) {
      const parsed = Idea.array().safeParse(readJson(ideasFile, errors));
      if (!parsed.success) errors.push(...zodErrors(`topics/${name}/ideas.json`, parsed.error.issues));
      else ideas.push(...parsed.data);
    }
    set.push({ topic, lessons, notes, ideas });
  }
  return { set, errors };
}

function readJson(file: string, errors: string[]): unknown {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    errors.push(`${file}: not valid JSON (${(e as Error).message})`);
    return undefined;
  }
}

/**
 * The content the app serves: every topic, with any lesson that fails the content check held back.
 * The Mac server calls this at start; the phone build calls it once, when the app is built.
 */
export function servedContent(loaded: Loaded): { content: TopicContent[]; problems: string[] } {
  const problems = [...loaded.errors, ...checkContent(loaded.set)];
  const bad = new Set(problems.map((p) => /^lesson ([a-z0-9-]+):/.exec(p)?.[1]).filter(Boolean));
  return { content: loaded.set.map((t) => ({ ...t, lessons: t.lessons.filter((l) => !bad.has(l.id)) })), problems };
}

/** TopicContent holds Maps, which JSON cannot carry. These two turn it into plain JSON and back. */
export type PackedTopic = Omit<TopicContent, "notes"> & { notes: [string, { hash: string; passages: [string, string][] }][] };

export function packContent(set: TopicContent[]): PackedTopic[] {
  return set.map((t) => ({ ...t, notes: [...t.notes].map(([id, n]) => [id, { hash: n.hash, passages: [...n.passages] }]) }));
}
