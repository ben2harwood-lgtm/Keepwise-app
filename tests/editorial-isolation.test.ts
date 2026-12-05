import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Editorial-tooling isolation (spec §7.5 as rewritten; build-plan critique
 * adjudication 2026-07-05). The LLM plan-authoring helper is an OFFLINE
 * editorial tool: no runtime code may import it, so no model output can ever
 * reach a delivered plan by accident. lib/ must stay free of prompt tooling.
 */

const ROOT = process.cwd();
const RUNTIME_DIRS = ["app", "components", "lib"];
const FORBIDDEN_IMPORT = /from\s+["'][^"']*(scripts\/editorial|plan-prompt|plan-authoring)[^"']*["']/;

function tsFiles(dir: string, out: string[] = []): string[] {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return out;
  for (const entry of readdirSync(abs)) {
    const rel = join(dir, entry);
    if (statSync(join(ROOT, rel)).isDirectory()) tsFiles(rel, out);
    else if (/\.(ts|tsx)$/.test(entry)) out.push(rel);
  }
  return out;
}

describe("editorial tooling is isolated from the runtime", () => {
  it("lib/plan-prompt.ts no longer exists (moved to scripts/editorial/)", () => {
    expect(existsSync(join(ROOT, "lib/plan-prompt.ts"))).toBe(false);
    expect(existsSync(join(ROOT, "scripts/editorial/plan-authoring.ts"))).toBe(true);
  });

  it("no runtime file imports editorial tooling", () => {
    const offenders = RUNTIME_DIRS.flatMap((d) => tsFiles(d)).filter((f) =>
      FORBIDDEN_IMPORT.test(readFileSync(join(ROOT, f), "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("the runtime signpost module does not depend on editorial tooling", () => {
    const src = readFileSync(join(ROOT, "lib/signpost.ts"), "utf8");
    expect(src).not.toMatch(/plan-prompt|plan-authoring|scripts\/editorial/);
  });
});
