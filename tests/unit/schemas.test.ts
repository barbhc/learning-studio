import { describe, expect, it } from "vitest";
import { z } from "zod";
import { LearnerRecord } from "../../core/record.ts";
import { Claim, Lesson, Topic } from "../../core/schemas.ts";
import { TEXT_KINDS } from "../../core/text.ts";
import { bible } from "./helpers.ts";

/** Every string node in a JSON schema, with its path. Enums and constants are not free text. */
function strings(node: unknown, path = "$", out: { path: string; node: Record<string, unknown> }[] = []) {
  if (Array.isArray(node)) node.forEach((n, i) => strings(n, `${path}[${i}]`, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (o.type === "string" && !("enum" in o) && !("const" in o)) out.push({ path, node: o });
    for (const [k, v] of Object.entries(o)) strings(v, `${path}.${k}`, out);
  }
  return out;
}

describe("schemas", () => {
  for (const [name, schema] of [["Lesson", Lesson], ["Topic", Topic], ["LearnerRecord", LearnerRecord]] as const) {
    it(`S5 every string in ${name} carries a text kind`, () => {
      const found = strings(z.toJSONSchema(schema, { unrepresentable: "any" }));
      expect(found.length).toBeGreaterThan(5);
      const bare = found.filter((s) => !TEXT_KINDS.includes(s.node.textKind as never)).map((s) => s.path);
      expect(bare).toEqual([]);
    });
  }

  it("S5 a claim needs a source, unless it is reasoning based on other claims", () => {
    expect(Claim.safeParse({ id: "a", kind: "text", text: "x", cite: [] }).success).toBe(false);
    expect(Claim.safeParse({ id: "a", kind: "reasoning", text: "x", cite: [] }).success).toBe(false);
    expect(Claim.safeParse({ id: "a", kind: "reasoning", text: "x", cite: [], basedOn: ["b"] }).success).toBe(true);
    expect(Claim.safeParse({ id: "a", kind: "reasoning", text: "x", cite: [{ src: "s", at: "1" }], basedOn: ["b"] }).success).toBe(false);
  });

  it("S6 a debated claim names whose view it is", () => {
    const c = { id: "a", kind: "debated", text: "x", cite: [{ src: "s", at: "1" }] };
    expect(Claim.safeParse(c).success).toBe(false);
    expect(Claim.safeParse({ ...c, side: "Jen Wilkin" }).success).toBe(true);
    expect(Claim.safeParse({ ...c, kind: "text", side: "Jen Wilkin" }).success).toBe(false);
  });

  it("L1 a lesson has exactly one type, from the four", () => {
    const { lesson } = bible();
    expect(Lesson.safeParse({ ...lesson, type: "literature" }).success).toBe(true);
    expect(Lesson.safeParse({ ...lesson, type: ["literature", "story"] }).success).toBe(false);
    expect(Lesson.safeParse({ ...lesson, type: "essay" }).success).toBe(false);
    expect(Lesson.safeParse({ ...lesson, type: undefined }).success).toBe(false);
  });

  it("S4 a lesson cannot leave out the rebuild, the quiz or the explanation", () => {
    const { lesson } = bible();
    expect(Lesson.safeParse({ ...lesson, rebuild: [] }).success).toBe(false);
    expect(Lesson.safeParse({ ...lesson, quiz: [] }).success).toBe(false);
    expect(Lesson.safeParse({ ...lesson, explain: undefined }).success).toBe(false);
  });

  it("S1 a lesson cannot leave out the opening guess", () => {
    const { lesson } = bible();
    expect(Lesson.safeParse({ ...lesson, predict: [] }).success).toBe(false);
  });
});
