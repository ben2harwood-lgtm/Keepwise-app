import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import matter from "gray-matter";
import { afterEach, describe, expect, it } from "vitest";
import { reportToIssue, TITLE } from "../../scripts/sources/report-issue.mjs";

const workflow = matter(`---\n${readFileSync(".github/workflows/source-watch.yml", "utf8")}\n---`).data;
type Step = { name?: string; run?: string; if?: string; env?: object; with?: object };
const steps = workflow.jobs.watch.steps as Step[];

/** One issue the workflow opened, one that a stranger gave the same title. */
const own = { number: 7, title: TITLE, user: { login: "github-actions[bot]" } };
const stranger = { number: 3, title: TITLE, user: { login: "someone" } };
const run = async (open: object[], extra: object) => {
  const calls: [string, string, { title?: string; body?: string }?][] = [];
  const api = async (method: string, path: string, body?: object) => {
    calls.push([method, path, body]);
    return method === "GET" ? open : { number: 9 };
  };
  const number = await reportToIssue({ api, repo: "o/r", runUrl: "https://github.com/o/r/actions/runs/1", report: "1 of 1 fetched", on: "2026-12-28", ...extra } as never);
  return { number, calls: calls.slice(1) };
};
const recheck = (raisedOn: string) => ({ url: "https://example.gov.uk/@a", raisedOn, pages: ["/guides/x"] });

describe("source watcher issue", () => {
  it("opens one issue, then rewrites it without a comment on a quiet week", async () => {
    const first = await run([stranger], {});
    expect(first.calls).toEqual([["POST", "/issues", { title: TITLE, body: expect.stringContaining("1 of 1 fetched") }]]);
    const later = await run([stranger, own], { rechecks: [recheck("2026-12-21")] });
    expect(later.number).toBe(7);
    expect(later.calls).toEqual([["PATCH", "/issues/7", { body: expect.stringContaining("2026-12-28") }]]);
  });

  it("comments on a recheck raised by this run, in a code block so an address can't tag anyone", async () => {
    const { calls } = await run([own], { rechecks: [recheck("2026-12-21"), recheck("2026-12-28")] });
    expect(calls[1][1]).toBe("/issues/7/comments");
    expect(calls[1][2]?.body).toMatch(/: 1\.\n\n```\nhttps:\/\/example\.gov\.uk\/@a → \/guides\/x\n```$/);
  });

  it("says when a recheck has been cleared", async () => {
    const { calls } = await run([own], { cleared: ["https://example.gov.uk/a"], rechecks: [recheck("2026-12-28")] });
    expect(calls.slice(1).map(([, , comment]) => comment?.body)).toEqual([
      expect.stringMatching(/cleared on 2026-12-28: 1\.[^]*\nhttps:\/\/example\.gov\.uk\/a\n/), expect.stringContaining("New rechecks"),
    ]);
  });

  it("comments on a failed run and keeps the last results", async () => {
    const { calls } = await run([own], { failed: true });
    expect(calls).toEqual([["POST", "/issues/7/comments", { body: expect.stringContaining("actions/runs/1") }]]);
    expect((await run([], { failed: true })).calls.map(([method, path]) => `${method} ${path}`)).toEqual(["POST /issues", "POST /issues/9/comments"]);
  });
});

describe("source watcher workflow", () => {
  const root = mkdtempSync(join(tmpdir(), "kw-watch-flow-"));
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("can write its branch and the issue, and nothing else", () => {
    expect(workflow.permissions).toEqual({});
    expect(workflow.jobs.watch.permissions).toEqual({ contents: "write", issues: "write" });
    expect(workflow.jobs.watch.env).toBeUndefined();
    expect(steps[0]).toMatchObject({ with: { ref: "ultimate", "persist-credentials": false } });
    expect(steps.map(({ run }) => run).join("\n")).not.toMatch(/push[^\n]*(?:--force|-f\b|\+HEAD)/);
    // The step that reads outside pages never holds the token.
    expect(steps.find(({ run }) => run?.includes("tee watch-report.md"))!.env).toBeUndefined();
    expect(steps.at(-1)).toMatchObject({ if: "failure()", run: expect.stringContaining("--failed") });
  });

  it("clears each address it is given, never runs one as a command, and stops at one that isn't open", () => {
    const step = steps.find(({ name }) => name?.startsWith("Clear"))!;
    expect(step).toMatchObject({ if: "inputs.clear", env: { CLEAR: "${{ inputs.clear }}" } });
    expect(steps.map(({ run }) => run).join()).not.toContain("inputs.");
    const bin = mkdtempSync(join(tmpdir(), "kw-bin-"));
    writeFileSync(join(bin, "node"), `#!/bin/bash\necho "$3" >> ${bin}/seen\n[ "$3" != stop ]\n`, { mode: 0o755 });
    const clear = (CLEAR: string) => spawnSync("bash", ["-e", "-c", step.run!], { cwd: "/", env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, CLEAR } }).status;
    expect(clear("https://a.gov.uk/x?y=* $(id);b")).toBe(0);
    expect(clear("stop never")).not.toBe(0);
    expect(readFileSync(join(bin, "seen"), "utf8")).toBe("https://a.gov.uk/x?y=*\n$(id);b\nstop\n");
    rmSync(bin, { recursive: true });
  });

  it("starts from newer results, saves on top of them and keeps today's files", () => {
    const work = join(root, "work");
    const remote = join(root, "remote");
    const env = { ...process.env, GH_TOKEN: "t", GITHUB_REPOSITORY: "o/r", RUNNER_TEMP: root,
      GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.${remote}.insteadOf`, GIT_CONFIG_VALUE_0: "https://x-access-token:t@github.com/o/r.git" };
    const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.org", ...args], { cwd: work, stdio: "pipe" }).toString();
    const step = (name: string) => spawnSync("bash", ["-e", "-c", steps.find((one) => one.name?.startsWith(name))!.run!], { cwd: work, env }).status;
    const write = (on?: string, at?: string) => writeFileSync(join(work, "content/watch/state.json"), JSON.stringify({ sources: {}, ...(on && { lastRun: { on, at } }) }));
    const commit = (name: string) => { git("add", "."); git("commit", "-qm", name); };
    const day = () => JSON.parse(readFileSync(join(work, "content/watch/state.json"), "utf8")).lastRun?.on;
    const save = () => { const status = step("Save"); git("worktree", "remove", "--force", join(root, "results")); return status; };
    mkdirSync(join(work, "content/watch"), { recursive: true });
    execFileSync("git", ["init", "-q", "--bare", remote]);
    git("init", "-q", "-b", "ultimate");
    git("remote", "add", "origin", remote);
    write();
    writeFileSync(join(work, "content/watch/rechecks.json"), "{}");
    commit("empty");

    // No branch yet: the first run makes it.
    expect([step("Start from"), day()]).toEqual([0, undefined]);
    write("2026-12-21");
    expect(save()).toBe(0);
    git("checkout", "-q", "--", ".");

    // `ultimate` has moved on since. The next run adds to the branch without going back to its older files.
    writeFileSync(join(work, "newer.mjs"), "");
    commit("newer");
    expect([step("Start from"), day()]).toEqual([0, "2026-12-21"]);
    write("2026-12-28", "2026-12-28T06:20:00.000Z");
    expect(save()).toBe(0);
    expect(existsSync(join(work, "newer.mjs"))).toBe(true);
    expect(day()).toBe("2026-12-28");
    expect(git("-C", remote, "rev-list", "--count", "watch/source-rechecks").trim()).toBe("3");

    // Any other changed file stops the save.
    writeFileSync(join(work, "newer.mjs"), "changed");
    expect(step("Save")).toBe(1);
    git("checkout", "-q", "--", "newer.mjs");

    // Merged but not deleted, then unreachable: stop, because old results could undo a cleared recheck.
    commit("merged");
    expect(step("Start from")).toBe(1);

    // Merged, deleted and run again the same day: these results are newer, so the next run keeps them.
    git("-C", remote, "branch", "-D", "watch/source-rechecks");
    git("checkout", "-q", "--", ".");
    write("2026-12-28", "2026-12-28T15:00:00.000Z");
    expect(save()).toBe(0);
    git("checkout", "-q", "--", ".");
    expect(step("Start from")).toBe(0);
    expect(readFileSync(join(work, "content/watch/state.json"), "utf8")).toContain("T15:00");
    git("remote", "set-url", "origin", join(root, "missing"));
    expect(step("Start from")).toBe(1);
  });
});
