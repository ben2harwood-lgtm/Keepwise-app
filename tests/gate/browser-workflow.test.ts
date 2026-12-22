// The merge rule on ultimate requires these check names. GitHub counts a skipped job as passed, so a required check
// must run and report its own result, or not exist at all (a missing check blocks the merge).
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import { MAX_PARTS, split } from "../../scripts/gate/shards.mjs";

const DIR = ".github/workflows/";
const files = readdirSync(DIR).filter((file) => file.endsWith(".yml"));
const workflow = (file: string) => matter(`---\n${readFileSync(DIR + file, "utf8")}\n---`).data;
const required: Record<string, string> = {
  "build-and-guardrails": "ci.yml",
  "Exact r0 build and browser checks": "ci.yml",
  "Exact r1 build and browser checks": "ci.yml",
  "Claims lint, privacy guard, lints": "gate.yml",
  bundle: "cloudflare-build.yml",
  "Axe, Lighthouse, screenshots": "browser.yml",
};
const runs = (script: string, env: Record<string, string>) => {
  try { execFileSync("bash", ["-e", "-c", script], { env: { PATH: process.env.PATH, ...env } as never }); return true; } catch { return false; }
};
type Job = { name?: string; if?: string; needs?: string | string[]; strategy?: { matrix?: { release?: string[] } } };
const jobs = files.flatMap((file) => Object.entries(workflow(file).jobs as Record<string, Job>).flatMap(([id, job]) => {
  const releases = job.strategy?.matrix?.release;
  const name = job.name ?? id;
  return (releases ?? [""]).map((release) => ({ file, job, name: name.replace("${{ matrix.release }}", release) }));
}));

describe("required checks", () => {
  it.each(Object.entries(required))("%s comes from one job, which can't be skipped", (name, file) => {
    const found = jobs.filter((job) => job.name === name);
    expect(found.map((job) => job.file)).toEqual([file]);
    // Without always(), a job that needs a failed job is skipped, and so counted as passed.
    expect(found[0].job.if).toBe(found[0].job.needs ? "always()" : undefined);
    const { on } = workflow(file);
    expect(on).toHaveProperty("pull_request");
    expect(on.pull_request?.paths ?? on.pull_request?.["paths-ignore"]).toBeUndefined();
  });

  it("runs the browser checks only when a pull request is marked ready, and passes only if every part did", () => {
    const { on, jobs: { result } } = workflow("browser.yml");
    expect(on).toEqual({ pull_request: { types: ["ready_for_review"] } });
    expect(result.needs).toBe("pages");
    const last = result.steps.at(-1);
    expect(last).not.toHaveProperty("if");
    expect(last).not.toHaveProperty("continue-on-error");
    expect(last.env).toEqual({ RESULT: "${{ needs.pages.result }}", BASE: "${{ github.event.pull_request.base.ref }}" });
    expect(runs(last.run, { RESULT: "success", BASE: "ultimate" })).toBe(true);
    expect(runs(last.run, { RESULT: "success", BASE: "claude/parent" })).toBe(false);
    for (const RESULT of ["failure", "cancelled", "skipped", ""]) expect(runs(last.run, { RESULT, BASE: "ultimate" }), RESULT).toBe(false);
  });

  it("installs packages in every job that runs the repository's scripts", () => {
    for (const file of files) for (const [id, job] of Object.entries(workflow(file).jobs as Record<string, { steps?: { run?: string }[] }>)) {
      const steps = (job.steps ?? []).map((step) => step.run ?? "");
      const script = steps.findIndex((run) => run.includes("node scripts/gate/"));
      if (script >= 0) expect(steps.slice(0, script).some((run) => run.includes("npm ci")), `${file} ${id}`).toBe(true);
    }
  });

  const verdict = workflow("browser-pages.yml").jobs.verdict;
  const passes = (PLAN: string, COUNT: string, CHECK: string) => runs(verdict.steps[0].run, { PLAN, COUNT, CHECK });
  it("fails when a part failed, was cancelled or was skipped", () => {
    expect(verdict.if).toBe("always()");
    expect(verdict.needs).toEqual(["plan", "check"]);
    expect(passes("success", "30", "success")).toBe(true);
    expect(passes("success", "0", "skipped")).toBe(true); // no page touched
    for (const check of ["failure", "cancelled", "skipped", ""]) expect(passes("success", "30", check), check).toBe(false);
    for (const plan of ["failure", "cancelled", "skipped"]) expect(passes(plan, "", "skipped"), plan).toBe(false);
    expect(passes("success", "", "skipped")).toBe(false);
  });

  it("only ever reports, never fails, from the nightly run", () => {
    expect(workflow("browser-nightly.yml").on).not.toHaveProperty("pull_request");
    expect(workflow("browser-nightly.yml").jobs.pages.with.report_only).toBe(true);
    expect(workflow("browser.yml").jobs.pages.with).not.toHaveProperty("report_only");
  });
});

describe("splitting pages", () => {
  const pages = (n: number) => Array.from({ length: n }, (_, i) => `/p${i}`);
  it.each([[0, 0], [1, 1], [12, 1], [13, 2], [151, MAX_PARTS]])("puts %i pages in %i parts, each page once", (count, parts) => {
    const shards = split(pages(count));
    expect(shards.map((shard) => shard.part)).toEqual(Array.from({ length: parts }, (_, i) => i + 1));
    expect(shards.flatMap((shard) => shard.routes.split(",")).sort()).toEqual(pages(count).sort());
  });
});
