import type { Settings } from "../core/record.ts";
import type { TodayPlan } from "../core/queue.ts";
import type { HomePayload, LessonPayload, ReviewAnswerPayload, ReviewSessionPayload, TopicPayload } from "../core/view.ts";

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

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { ...HEADERS, ...(init.body ? { "content-type": "application/json" } : {}) } });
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
  | { kind: "warmup"; itemId: string; choice: number };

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
  lesson: (topicId: string, lessonId: string) => call<LessonPayload>(`/api/lessons/${topicId}/${lessonId}`),
  act: (topicId: string, lessonId: string, seq: number, action: Action) => post<ActResult>(`/api/lessons/${topicId}/${lessonId}/progress`, { seq, action }),
  ask: (topicId: string, lessonId: string, question: string) => post<AskResult>("/api/ask", { topicId, lessonId, question }),
  today: () => call<{ seq: number; notes: string[]; trying?: string; plan: TodayPlan }>("/api/today"),
  todayLesson: (seq: number, action: "skip" | "swap" | "undo") => post<{ seq: number; plan: TodayPlan }>("/api/today/lesson", { seq, action }),
  capture: (seq: number, words: string) => post<{ seq: number }>("/api/inbox", { seq, words }),
  inbox: () => call<{ seq: number; inbox: { id: string; on: string; words: string; status: string }[] }>("/api/inbox"),
  settings: () => call<{ seq: number; settings: Settings }>("/api/settings"),
  saveSettings: (seq: number, budgetMinutes: number, reviewCap: number) =>
    call<{ seq: number; settings: Settings }>("/api/settings", { method: "PUT", body: JSON.stringify({ seq, budgetMinutes, reviewCap }) }),
  session: () => call<ReviewSessionPayload>("/api/review/session"),
  answer: (seq: number, topicId: string, itemId: string, a: { choice?: number | number[]; mark?: "got" | "partly" | "missed" }) =>
    post<ReviewAnswerPayload>("/api/review/answer", { seq, topicId, itemId, ...a }),
  retire: (seq: number, topicId: string, itemId: string, retired: boolean) => post<{ seq: number }>("/api/review/retire", { seq, topicId, itemId, retired }),
};
