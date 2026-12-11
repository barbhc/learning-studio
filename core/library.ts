/**
 * The Library: Barb's book summaries, kept in her Obsidian vault's Books folder (Barb, 10 December
 * 2026; docs/library.md). This file is pure: it turns a summary's markdown into what the pages
 * show. Reading the folder is server/library.ts on the Mac. Nothing here or there writes to the vault.
 *
 * A note counts as a summary when its frontmatter says `type: book-summary` (the upgraded
 * summarizer) or it carries the older summarizer's `**Summarized:**` line. Everything else in
 * Books (literature notes, fiction) is left out.
 */

/** One file from the Books folder, as read from disk (or from the phone's picked folder). */
export type ShelfFile = { name: string; text: string; modified?: string };
/** What the app was given: the folder's summaries, or why there are none. */
export type Shelf = { found: boolean; where: string; files: ShelfFile[] };

export type Inline =
  | { t: "text"; v: string }
  | { t: "b"; c: Inline[] }
  | { t: "i"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; c: Inline[] };

export type Block =
  | { t: "h"; level: 3 | 4 | 5; id: string; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "ul" | "ol"; items: { c: Inline[]; sub: Block[] }[] }
  | { t: "quote"; c: Block[] }
  | { t: "hr" };

/** A part of the summary: a "##" heading and what sits under it, split again at "###". */
export type Section = { id: string; title: string; intro: Block[]; parts: { id: string; title: string; blocks: Block[] }[] };

export type BookMeta = {
  id: string;
  file: string;
  title: string;
  author?: string;
  topics: string[];
  status: "to-read" | "reading" | "done" | "unknown";
  chaptersRead?: number;
  chaptersTotal?: number;
  summarized?: string;
  coreArgument?: string;
  highlights?: number;
  words: number;
};

export type Book = BookMeta & { header: Block[]; sections: Section[] };

/** A file name to an id the address bar can hold: "Means - Good Energy.md" -> "means-good-energy". */
export function bookId(file: string): string {
  return (
    file
      .replace(/\.md$/i, "")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "book"
  );
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[*_`[\]()]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "part";

/** The YAML subset the summarizer writes: `key: value`, quoted strings, `[a, b]` lists, # comments. */
export function frontmatter(text: string): { data: Record<string, string | string[]>; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { data: {}, body: text };
  const data: Record<string, string | string[]> = {};
  for (const line of m[1]!.split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    let v = kv[2]!.trim();
    if (!/^["']/.test(v)) v = v.replace(/\s+#.*$/, "");
    if (/^\[.*\]$/.test(v))
      data[kv[1]!] = v
        .slice(1, -1)
        .split(",")
        .map((x) => unquote(x.trim()))
        .filter(Boolean);
    else data[kv[1]!] = unquote(v);
  }
  return { data, body: text.slice(m[0].length) };
}

const unquote = (s: string) => (/^(["']).*\1$/.test(s) ? s.slice(1, -1) : s);
const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(", ") : v)?.trim() || undefined;
const num = (v: string | string[] | undefined) => {
  const n = Number(str(v));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
};

/** The older summaries' bold metadata lines: **Author:** Casey Means */
function boldMeta(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/^\*\*([A-Za-z ]+):\*\*\s*(.+)$/gm)) out[m[1]!.trim().toLowerCase()] = m[2]!.trim();
  return out;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** "August 6, 2026" or "2026-08-06" to 2026-08-06; anything else is left out. */
export function toDay(s: string | undefined): string | undefined {
  if (!s) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(s.trim());
  const mi = m ? MONTHS.indexOf(m[1]!.toLowerCase()) : -1;
  if (!m || mi < 0) return undefined;
  return `${m[3]}-${String(mi + 1).padStart(2, "0")}-${m[2]!.padStart(2, "0")}`;
}

/** The summary in a file, or null when the note is not a book summary. */
export function parseBook(file: ShelfFile): Book | null {
  const { data, body } = frontmatter(file.text);
  const bold = boldMeta(body);
  const isSummary = data.type === "book-summary" || "summarized" in bold;
  if (!isSummary) return null;

  const lines = body.split(/\r?\n/);
  const h1 = lines.find((l) => /^# /.test(l))?.slice(2).trim();
  const fromName = file.name.replace(/\.md$/i, "").replace(/^[^-]+ - /, "");
  const status = str(data.status);
  const topics = Array.isArray(data.topics) ? data.topics : (str(data.topics) ?? bold.topics ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const highlights = num(bold.highlights);

  // Split at "##": what comes before the first one is the header (title and metadata lines).
  const header: string[] = [];
  const raw: { title: string; lines: string[] }[] = [];
  for (const l of lines) {
    const h2 = /^## (.+)$/.exec(l);
    if (h2) raw.push({ title: h2[1]!.trim(), lines: [] });
    else if (raw.length) raw[raw.length - 1]!.lines.push(l);
    else if (!/^# /.test(l) && !/^\*\*(Title|Author|Topics|Highlights|Tier|Summarized):\*\*/.test(l)) header.push(l);
  }
  const used = new Set<string>();
  const unique = (s: string) => {
    let u = slug(s);
    for (let i = 2; used.has(u); i++) u = `${slug(s)}-${i}`;
    used.add(u);
    return u;
  };
  const sections: Section[] = raw.map((s) => {
    const id = unique(s.title);
    const intro: string[] = [];
    const parts: { title: string; lines: string[] }[] = [];
    for (const l of s.lines) {
      const h3 = /^### (.+)$/.exec(l);
      if (h3) parts.push({ title: h3[1]!.trim(), lines: [] });
      else if (parts.length) parts[parts.length - 1]!.lines.push(l);
      else intro.push(l);
    }
    return {
      id,
      title: plain(s.title),
      intro: blocks(intro, unique),
      parts: parts.map((p) => ({ id: unique(`${id}-${p.title}`), title: plain(p.title), blocks: blocks(p.lines, unique) })),
    };
  });

  return {
    id: bookId(file.name),
    file: file.name,
    title: str(data.title) ?? (h1 ? plain(h1) : fromName),
    author: str(data.author) ?? bold.author,
    topics,
    status: status === "to-read" || status === "to read" ? "to-read" : status === "reading" || status === "done" ? status : "unknown",
    chaptersRead: num(data.chapters_read),
    chaptersTotal: num(data.chapters_total),
    summarized: toDay(str(data.summarized)) ?? toDay(bold.summarized),
    coreArgument: bold["core argument"] ? plain(bold["core argument"]) : undefined,
    highlights,
    words: body.split(/\s+/).filter(Boolean).length,
    header: blocks(header.filter((l) => !/^\*\*Core Argument:\*\*/.test(l)), unique),
    sections,
  };
}

/** Every summary on the shelf, newest summary first, then by title. */
export function shelfBooks(shelf: Shelf): Book[] {
  const books = shelf.files.flatMap((f) => parseBook(f) ?? []);
  const seen = new Set<string>();
  return books
    .filter((b) => (seen.has(b.id) ? false : (seen.add(b.id), true)))
    .sort((a, b) => (b.summarized ?? "").localeCompare(a.summarized ?? "") || a.title.localeCompare(b.title));
}

export function meta(b: Book): BookMeta {
  const { header: _h, sections: _s, ...rest } = b;
  return rest;
}

/** Markdown to plain text, for titles. */
export function plain(s: string): string {
  return flat(inline(s));
}
const flat = (c: Inline[]): string => c.map((x) => (x.t === "text" || x.t === "code" ? x.v : flat(x.c))).join("");

// ——— Markdown, the subset the summarizer writes. No HTML passes through: the page builds every element itself. ———

/** Lines to blocks: headings (#### and deeper), paragraphs, nested lists, quotes, rules. */
export function blocks(lines: string[], unique: (s: string) => string = slug): Block[] {
  const out: Block[] = [];
  let i = 0;
  const isList = (l: string) => /^\s*([-*+]|\d+[.)])\s+/.test(l);
  while (i < lines.length) {
    const l = lines[i]!;
    if (!l.trim()) {
      i++;
      continue;
    }
    const fence = /^\s*```/.test(l);
    if (fence) {
      // A code block in a summary is an example of the format, not content: shown as plain lines.
      const body: string[] = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]!); i++) body.push(lines[i]!);
      i++;
      if (body.length) out.push({ t: "p", c: [{ t: "code", v: body.join("\n") }] });
      continue;
    }
    const h = /^(#{3,6})\s+(.+)$/.exec(l);
    if (h) {
      const level = Math.min(5, h[1]!.length) as 3 | 4 | 5;
      out.push({ t: "h", level, id: unique(h[2]!), c: inline(h[2]!.trim()) });
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      out.push({ t: "hr" });
      i++;
      continue;
    }
    if (/^\s*>/.test(l)) {
      const q: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i]!)) q.push(lines[i++]!.replace(/^\s*>\s?/, ""));
      out.push({ t: "quote", c: blocks(q, unique) });
      continue;
    }
    if (isList(l)) {
      const chunk: string[] = [];
      while (i < lines.length && (isList(lines[i]!) || /^\s{2,}\S/.test(lines[i]!) || (!lines[i]!.trim() && i + 1 < lines.length && /^\s+([-*+]|\d+[.)])\s+/.test(lines[i + 1]!))))
        chunk.push(lines[i++]!);
      out.push(list(chunk, unique));
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !isList(lines[i]!) && !/^(#{3,6})\s/.test(lines[i]!) && !/^\s*>/.test(lines[i]!) && !/^\s*```/.test(lines[i]!))
      para.push(lines[i++]!.trim());
    out.push({ t: "p", c: inline(para.join(" ")) });
  }
  return out;
}

function list(chunk: string[], unique: (s: string) => string): Block {
  const indent = (l: string) => /^\s*/.exec(l)![0].replace(/\t/g, "    ").length;
  const base = Math.min(...chunk.filter((l) => l.trim()).map(indent));
  const ordered = /^\s*\d+[.)]\s/.test(chunk[0]!);
  const items: { c: Inline[]; sub: Block[] }[] = [];
  let sub: string[] = [];
  const flush = () => {
    if (sub.length && items.length) items[items.length - 1]!.sub.push(...blocks(sub.map((s) => s.slice(Math.min(indent(s), base + 2))), unique));
    sub = [];
  };
  for (const l of chunk) {
    const m = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(l);
    if (m && indent(l) <= base) {
      flush();
      items.push({ c: inline(m[2]!), sub: [] });
    } else if (l.trim()) {
      if (!m && indent(l) > base && sub.length === 0 && items.length) {
        // A wrapped line of the item above.
        const last = items[items.length - 1]!;
        last.c.push({ t: "text", v: " " }, ...inline(l.trim()));
      } else sub.push(l);
    }
  }
  flush();
  return { t: ordered ? "ol" : "ul", items };
}

/** Bold, italics, code, links (http and https only), and Obsidian's [[links]] and ![[embeds]]. */
export function inline(s: string): Inline[] {
  const out: Inline[] = [];
  let text = "";
  const push = (x: Inline) => {
    if (text) out.push({ t: "text", v: text });
    text = "";
    out.push(x);
  };
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^!\[\[[^\]]*\]\]/.exec(rest))) {
      i += m[0].length; // an embedded image or note: the vault has it, the Library does not
      continue;
    }
    if ((m = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(rest))) {
      text += m[2] ?? m[1]!;
      i += m[0].length;
      continue;
    }
    if ((m = /^`([^`]+)`/.exec(rest))) {
      push({ t: "code", v: m[1]! });
      i += m[0].length;
      continue;
    }
    if ((m = /^\*\*(.+?)\*\*/.exec(rest)) || (m = /^__(.+?)__/.exec(rest))) {
      push({ t: "b", c: inline(m[1]!) });
      i += m[0].length;
      continue;
    }
    if ((m = /^\*(?!\s)(.+?)\*/.exec(rest)) || (m = /^_(?!\s)(.+?)_(?![A-Za-z0-9])/.exec(rest))) {
      if (i === 0 || !/[A-Za-z0-9]/.test(s[i - 1]!)) {
        push({ t: "i", c: inline(m[1]!) });
        i += m[0].length;
        continue;
      }
    }
    if ((m = /^!?\[([^\]]+)\]\(([^)\s]+)\)/.exec(rest))) {
      const href = m[2]!;
      if (/^https?:\/\//i.test(href) && !rest.startsWith("!")) push({ t: "link", href, c: inline(m[1]!) });
      else text += m[1]!;
      i += m[0].length;
      continue;
    }
    text += s[i];
    i++;
  }
  if (text) out.push({ t: "text", v: text });
  return out;
}

// ——— Where she is in each book, kept in her record (record.library), never in the vault. ———

export type Highlight = { id: string; part: string; text: string; on: string };
export type Place = { opened: string; section?: string; read?: string[]; highlights?: Highlight[] };

/** Text with all whitespace taken out: how a selection is matched to the summary, whatever the line breaks. */
export const squash = (s: string) => s.replace(/\s+/g, "");

const blockText = (b: Block): string =>
  b.t === "h" || b.t === "p" ? flat(b.c) : b.t === "quote" ? b.c.map(blockText).join(" ") : b.t === "hr" ? "" : b.items.map((i) => `${flat(i.c)} ${i.sub.map(blockText).join(" ")}`).join(" ");

/** The plain text of a part (a "###") or of a section's opening (a "##"), or undefined if there is none. */
export function partText(b: Book, partId: string): string | undefined {
  for (const s of b.sections) {
    if (s.id === partId) return s.intro.map(blockText).join(" ");
    const p = s.parts.find((x) => x.id === partId);
    if (p) return p.blocks.map(blockText).join(" ");
  }
  return undefined;
}

/** The label of the part she stopped at, for "Continue at ...". */
export function placeTitle(b: Book, section: string | undefined): string | undefined {
  if (!section) return undefined;
  for (const s of b.sections) {
    if (s.id === section) return s.title;
    const p = s.parts.find((x) => x.id === section);
    if (p) return p.title;
  }
  return undefined;
}
