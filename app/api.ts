import type { HomePayload, LessonPayload, TopicPayload } from "../core/view.ts";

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
  | { kind: "finish" };

export type ActResult = LessonPayload & { result: Record<string, unknown> };

export const api = {
  home: () => call<HomePayload>("/api/home"),
  dismissNotes: (seq: number) => post<{ seq: number }>("/api/notes/dismiss", { seq }),
  topic: (id: string) => call<TopicPayload>(`/api/topics/${id}`),
  decide: (topicId: string, sourceId: string, seq: number, status: "approved" | "rejected", reason?: string) =>
    post<{ seq: number; status: string }>(`/api/topics/${topicId}/sources/${sourceId}`, { seq, status, ...(reason ? { reason } : {}) }),
  lesson: (topicId: string, lessonId: string) => call<LessonPayload>(`/api/lessons/${topicId}/${lessonId}`),
  act: (topicId: string, lessonId: string, seq: number, action: Action) => post<ActResult>(`/api/lessons/${topicId}/${lessonId}/progress`, { seq, action }),
  ask: (topicId: string, lessonId: string, question: string) => post<{ status: string }>("/api/ask", { topicId, lessonId, question }),
};
