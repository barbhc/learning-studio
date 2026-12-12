import type { Settings } from "../core/record.ts";
import type { ContentWhere } from "../server/app.ts";
import type { AddBookPayload, BookView } from "../core/add-book.ts";
import type { TodayPlan } from "../core/queue.ts";
import type { ReviewCalendar } from "../core/calendar.ts";
import type { Approvals } from "../core/approvals.ts";
import type { BookPayload, LibraryPayload, HomePayload, LessonPayload, ReviewAnswerPayload, ReviewSessionPayload, SuggestionsPayload, TopicPayload, Unanswered } from "../core/view.ts";

/** Every call carries the app header; the server refuses /api calls without it. */
const HEADERS = { "x-learning-studio": "1" };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/**
 * How a call reaches the routes. On the Mac it is fetch, to the local server. The phone app has
 * no server: app/phone/boot.ts swaps in a transport that runs the same routes inside the page.
 */
type Transport = (path: string, init: RequestInit) => Promise<Response>;
let transport: Transport = (path, init) => fetch(path, init);
export function setTransport(t: Transport) {
  transport = t;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await transport(path, { ...init, headers: { ...HEADERS, ...(init.body ? { "content-type": "application/json" } : {}) } });
  } catch {
    throw new ApiError(0, "The app's server is not running. Start it with npm start, then reload.");
  }
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, typeof body.error === "string" ? body.error : `Request failed (${res.status})`, body);
  return body as T;
}

const post = <T>(path: string, body: unknown) => call<T>(path, { method: "POST", body: JSON.stringify(body) });

export type Action =
  | { kind: "guess"; predictId: string; choice: number }
  | { kind: "answer"; itemId: string; choice: number | number[] }
  | { kind: "relation"; passageId: string; choice: string }
  | { kind: "work"; key: string; value: string | number }
  | { kind: "step"; step: string }
  | { kind: "explain"; text: string; checklist: number[] }
  | { kind: "finish" }
  | { kind: "pick"; key: string; choice: number }
  | { kind: "warmup"; itemId: string; choice: number }
  | { kind: "verdict"; verdict: "worked" | "mixed" | "did-not-work"; note?: string };

export type InboxEntry = { id: string; on: string; words: string; from: string; status: string; lessonId?: string };
export type InboxPayload = { seq: number; inbox: InboxEntry[]; unanswered: Unanswered[] };

export type AskResult = {
  seq?: number;
  status: "answered" | "not-covered" | "unavailable" | "not-connected";
  parts?: { text: string; quote: string; sourceId: string; ref?: string; n?: number }[];
  dropped?: number;
};

export type ActResult = LessonPayload & { result: Record<string, unknown> };

export const api = {
  home: () => call<HomePayload>("/api/home"),
  dismissNotes: (seq: number) => post<{ seq: number }>("/api/notes/dismiss", { seq }),
  topic: (id: string) => call<TopicPayload>(`/api/topics/${id}`),
  decide: (topicId: string, sourceId: string, seq: number, status: "approved" | "rejected", reason?: string) =>
    post<{ seq: number; status: string }>(`/api/topics/${topicId}/sources/${sourceId}`, { seq, status, ...(reason ? { reason } : {}) }),
  decideMany: (topicId: string, ids: string[], seq: number, status: "approved" | "rejected") =>
    post<{ seq: number; statuses: Record<string, string> }>(`/api/topics/${topicId}/sources`, { seq, status, ids }),
  lesson: (topicId: string, lessonId: string) => call<LessonPayload>(`/api/lessons/${topicId}/${lessonId}`),
  act: (topicId: string, lessonId: string, seq: number, action: Action) => post<ActResult>(`/api/lessons/${topicId}/${lessonId}/progress`, { seq, action }),
  ask: (topicId: string, lessonId: string, question: string) => post<AskResult>("/api/ask", { topicId, lessonId, question }),
  today: () => call<{ seq: number; notes: string[]; trying?: string; plan: TodayPlan; approvals: number }>("/api/today"),
  approvals: () => call<{ seq: number } & Approvals>("/api/approvals"),
  todayLesson: (seq: number, action: "skip" | "swap" | "undo") => post<{ seq: number; plan: TodayPlan }>("/api/today/lesson", { seq, action }),
  capture: (seq: number, words: string, from?: "today" | "add" | "ask", lessonId?: string) =>
    post<{ seq: number }>("/api/inbox", { seq, words, ...(from ? { from } : {}), ...(lessonId ? { lessonId } : {}) }),
  inbox: () => call<InboxPayload>("/api/inbox"),
  setInbox: (seq: number, id: string, status: "waiting" | "declined") => post<InboxPayload>(`/api/inbox/${id}`, { seq, status }),
  acceptPlan: (seq: number, topicId: string, planRev: number) => post<{ seq: number }>(`/api/topics/${topicId}/plan`, { seq, planRev }),
  request: (seq: number, topicId: string, kind: "change-type" | "edit-path" | "add-source" | "other", words: string) =>
    post<{ seq: number }>(`/api/topics/${topicId}/requests`, { seq, kind, words }),
  place: (seq: number, topicId: string, placement: "active" | "paused" | "up-next", pause?: string) =>
    post<{ seq: number; placement: string }>(`/api/topics/${topicId}/placement`, { seq, placement, ...(pause ? { pause } : {}) }),
  booksInbox: () => call<AddBookPayload>("/api/books-inbox"),
  addBook: (b: { title: string; kind: "nonfiction" | "fiction"; output?: "summary" | "course" | "both"; from: "files" | "libby"; pick?: string[]; main?: string }) =>
    post<AddBookPayload & { book: BookView }>("/api/books-inbox", b),
  bookAction: (id: string, action: "start" | "stop") => post<AddBookPayload>(`/api/books-inbox/${encodeURIComponent(id)}/${action}`, {}),
  setBookMain: (id: string, main: string) => post<AddBookPayload>(`/api/books-inbox/${encodeURIComponent(id)}/main`, { main }),
  settings: () => call<{ seq: number; settings: Settings; content?: ContentWhere }>("/api/settings"),
  saveSettings: (seq: number, budgetMinutes: number, reviewCap: number) =>
    call<{ seq: number; settings: Settings }>("/api/settings", { method: "PUT", body: JSON.stringify({ seq, budgetMinutes, reviewCap }) }),
  session: () => call<ReviewSessionPayload>("/api/review/session"),
  answer: (seq: number, topicId: string, itemId: string, a: { choice?: number | number[]; mark?: "got" | "partly" | "missed" }) =>
    post<ReviewAnswerPayload>("/api/review/answer", { seq, topicId, itemId, ...a }),
  suggestions: () => call<SuggestionsPayload>("/api/suggestions"),
  suggest: (seq: number, id: string, action: "add" | "not-now" | "not-interested") => post<SuggestionsPayload>(`/api/suggestions/${encodeURIComponent(id)}`, { seq, action }),
  calendar: () => call<ReviewCalendar>("/api/review/calendar"),
  library: () => call<LibraryPayload>("/api/library"),
  book: (id: string) => call<BookPayload>(`/api/library/${encodeURIComponent(id)}`),
  bookPlace: (seq: number, id: string, at: { section?: string; read?: { part: string; done: boolean } }) =>
    post<{ seq: number; place: NonNullable<BookPayload["place"]> }>(`/api/library/${encodeURIComponent(id)}/place`, { seq, ...at }),
  highlight: (seq: number, id: string, part: string, text: string) =>
    post<{ seq: number; place: NonNullable<BookPayload["place"]> }>(`/api/library/${encodeURIComponent(id)}/highlights`, { seq, part, text }),
  unhighlight: (seq: number, id: string, hid: string) =>
    post<{ seq: number; place: NonNullable<BookPayload["place"]> }>(`/api/library/${encodeURIComponent(id)}/highlights/${encodeURIComponent(hid)}/remove`, { seq }),
  retire: (seq: number, topicId: string, itemId: string, retired: boolean) => post<{ seq: number }>("/api/review/retire", { seq, topicId, itemId, retired }),
};
