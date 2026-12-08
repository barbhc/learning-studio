import type { TopicContent } from "./check.ts";
import type { LearnerRecord } from "./record.ts";
import { reviewItemsOf, type Lesson, type ReviewItem } from "./schemas.ts";

/**
 * S9: from the second lesson of a topic on, a lesson opens with two warm-up questions from the
 * lesson before. "Before" is the nearest earlier lesson on the topic's path that she has
 * finished. Only single-answer items are used, so a warm-up is one tap.
 */
export function warmupItems(t: TopicContent, lesson: Lesson, record: LearnerRecord): { from: Lesson; items: ReviewItem[] } | null {
  const at = t.topic.path.findIndex((e) => e.lessonId === lesson.id);
  if (at <= 0) return null;
  for (let i = at - 1; i >= 0; i--) {
    const prev = t.lessons.find((l) => l.id === t.topic.path[i]!.lessonId);
    if (!prev || !record.topics[t.topic.id]?.lessons[prev.id]?.finishedOn) continue;
    const items = reviewItemsOf(prev)
      .filter((it) => it.form !== "explain" && it.form !== "order" && it.form !== "recall")
      .slice(0, 2);
    return items.length ? { from: prev, items } : null;
  }
  return null;
}
