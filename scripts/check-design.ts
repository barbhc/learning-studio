/**
 * Barb's design rules (spec: "Checks"). Runs the shared checker against a zero baseline, then the
 * checks it cannot make for plain CSS: every colour and font size in a stylesheet comes from a token.
 * Contrast of the token pairs is pinned in tests/unit/tokens.test.ts.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const errors: string[] = [];
try {
  execFileSync("python3", ["scripts/check_design.py", "--root", ".", "--baseline", ".design-rules-baseline.json"], { stdio: "inherit" });
} catch {
  errors.push("design-rules checker failed (see above)");
}

const dir = "app/styles";
for (const f of readdirSync(dir).filter((x) => x.endsWith(".css") && x !== "tokens.css")) {
  readFileSync(join(dir, f), "utf8")
    .split("\n")
    .forEach((line, i) => {
      const where = `${dir}/${f}:${i + 1}`;
      if (/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i.test(line)) errors.push(`${where}: a colour that is not a token`);
      const fs = /font-size:\s*([^;}]+)/.exec(line)?.[1]?.trim();
      const rootBase = line.startsWith("html ") && fs === "16px"; // the rem base itself
      if (fs && !rootBase && !/^var\(--t-[a-z0-9]+\)$/.test(fs) && fs !== "max(16px, 1rem)" && fs !== "inherit") errors.push(`${where}: font-size ${fs} is not a token`);
      const ff = /font-family:\s*([^;}]+)/.exec(line)?.[1]?.trim();
      if (ff && !/^var\(--font-[a-z]+\)$/.test(ff) && ff !== "inherit") errors.push(`${where}: font family ${ff} is not a token`);
    });
}
for (const f of walk("app").filter((x) => /\.(tsx?|css)$/.test(x))) {
  const t = readFileSync(f, "utf8");
  if (/fonts\.googleapis|fonts\.gstatic/.test(t)) errors.push(`${f}: fonts are self-hosted, not fetched from Google`);
}

if (errors.length) {
  console.error(`Design check failed (${errors.length}):`);
  errors.forEach((e) => console.error(`  ${e}`));
  process.exit(1);
}
console.log("Design check passed.");

function walk(d: string): string[] {
  return readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
}
