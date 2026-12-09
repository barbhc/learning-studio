import type { TopicContent } from "../../core/check.ts";
import type { PackedTopic } from "../../server/content.ts";

/** Back from the JSON the phone build bundles (server/content.ts packContent) to TopicContent. */
export function unpackContent(packed: PackedTopic[]): TopicContent[] {
  return packed.map((t) => ({ ...t, notes: new Map(t.notes.map(([id, n]) => [id, { hash: n.hash, passages: new Map(n.passages) }])) }));
}
