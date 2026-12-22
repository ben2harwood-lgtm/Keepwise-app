#!/usr/bin/env node
/**
 * Puts the source watcher's results in one GitHub issue (.github/workflows/source-watch.yml). GitHub doesn't let a
 * workflow open a pull request here, and the setting that would allow it covers every workflow.
 *
 *   node scripts/sources/report-issue.mjs watch-report.md   rewrite the issue; comment on new or cleared rechecks
 *   node scripts/sources/report-issue.mjs --failed          comment that the run failed
 *
 * The issue is public. It holds only the watcher's own report: source addresses and page paths.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const TITLE = "Source watcher results";
const BOT = "github-actions[bot]";

/** `api(method, path, body)` calls the GitHub API for this repository and resolves to the JSON answer. */
export async function reportToIssue({ api, repo, runUrl, report, on, rechecks = [], cleared = [], failed = false }) {
  // Anyone can open an issue with this title here, so only the workflow's own issue counts.
  const issues = await api("GET", `/issues?state=open&creator=${encodeURIComponent(BOT)}&per_page=100`);
  let issue = issues.find((one) => one.title === TITLE && one.user?.login === BOT && !one.pull_request);
  const body = failed ? "The source watcher run failed. See the comments." : [
    `Results of the ${on} run. This text is replaced each week.`,
    "```\n" + report.trim() + "\n```",
    `The results are on the [watch/source-rechecks branch](https://github.com/${repo}/compare/ultimate...watch/source-rechecks). ` +
      "To use them, open a pull request from that branch, and delete the branch once it is merged. " +
      `What to do about a changed source is in [CORRECTIONS.md](https://github.com/${repo}/blob/ultimate/docs/trust/CORRECTIONS.md).`,
    `[This run](${runUrl})`,
  ].join("\n\n");
  if (!issue) issue = await api("POST", "/issues", { title: TITLE, body });
  else if (!failed) await api("PATCH", `/issues/${issue.number}`, { body });

  // Editing an issue tells nobody. A comment does, so add one only when there is something to do.
  const raised = rechecks.filter((recheck) => recheck.raisedOn === on);
  const list = (lines) => `\n\n\`\`\`\n${lines.join("\n").slice(0, 60_000)}\n\`\`\``;
  const comments = failed ? [`The source watcher run failed, so sources may not have been checked this week. [See the run](${runUrl}).`] : [
    cleared.length && `Checked and cleared on ${on}: ${cleared.length}. Nothing more to do for these.${list(cleared)}`,
    raised.length && `New rechecks on ${on}: ${raised.length}.${list(raised.map(({ url, pages }) => `${url} → ${pages.join(", ")}`))}`,
  ].filter(Boolean);
  for (const comment of comments) await api("POST", `/issues/${issue.number}/comments`, { body: comment });
  return issue.number;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { GH_TOKEN, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID } = process.env;
  const api = async (method, path, body) => {
    const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method,
      headers: { authorization: `Bearer ${GH_TOKEN}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" },
      ...(body && { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status}`);
    return response.json();
  };
  const read = (file) => JSON.parse(readFileSync(join("content/watch", file), "utf8"));
  const [arg] = process.argv.slice(2);
  if (!arg) throw new Error("Name the report file, or pass --failed");
  const results = arg === "--failed" ? { failed: true }
    : { report: readFileSync(arg, "utf8"), on: read("state.json").lastRun.on, rechecks: read("rechecks.json").rechecks, cleared: (process.env.CLEAR ?? "").split(/\s+/).filter(Boolean) };
  const number = await reportToIssue({ api, repo, runUrl: `https://github.com/${repo}/actions/runs/${GITHUB_RUN_ID}`, ...results });
  console.log(`Reported in issue ${number}.`);
}
