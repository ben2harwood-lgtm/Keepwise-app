import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { allBlocks } from "@/lib/blocks/registry";
import { isStale, type Block } from "@/lib/blocks/schema";
import { isHighRisk } from "@/lib/blocks/publish";
import { isLocalAdminEnabled } from "@/lib/blocks/admin-gate";
import { latestByBlock, readPublishLog, verifyPublishLog, type PublishLogRow } from "@/lib/blocks/publish-log";
import { blockHealth } from "@/lib/blocks/health";
import { isPlanGenerationPaused, pauseReason } from "@/lib/blocks/pause";
import { lintText } from "@/lib/content-lint.mjs";
import fs from "node:fs";
import {
  publishAction,
  withdrawAction,
  publishBatchSafeAction,
  pauseAction,
  resumeAction,
} from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Publish desk (internal)", robots: { index: false, follow: false } };

const css = `
  .desk { max-width: 1160px; margin: 0 auto; padding: 32px 24px 96px; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: var(--kw-color-text-strong); }
  .desk h1 { font-size: 24px; font-weight: 700; letter-spacing: -.01em; }
  .desk .sub { color: var(--kw-color-text-muted); margin-top: 4px; }
  .desk .warn { margin-top: 16px; border: 1px solid var(--kw-color-border-strong); background: var(--kw-color-caution-soft); color: var(--kw-color-caution); border-radius: 8px; padding: 10px 14px; font-weight: 600; }
  .desk .flash { margin-top: 16px; border: 1px solid var(--kw-color-border-strong); background: var(--kw-color-accent-soft); color: var(--kw-color-accent); border-radius: 8px; padding: 10px 14px; }
  .desk .tiles { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin-top: 20px; }
  .desk .tile { border: 1px solid var(--kw-color-border); border-radius: 8px; padding: 12px 14px; background: var(--kw-color-surface); }
  .desk .tile b { font-size: 22px; font-variant-numeric: tabular-nums; }
  .desk .tile span { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--kw-color-text-muted); margin-top: 2px; }
  .desk .panel { border: 1px solid var(--kw-color-border); border-radius: 10px; padding: 16px 18px; margin-top: 24px; background: var(--kw-color-surface-2); }
  .desk .panel h2 { font-size: 15px; font-weight: 700; }
  .desk .panel p { color: var(--kw-color-text-muted); margin-top: 4px; }
  .desk form.inline { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 12px; }
  .desk input[type=text] { border: 1px solid var(--kw-color-border-strong); border-radius: 6px; padding: 6px 9px; font: inherit; }
  .desk button { border: 0; border-radius: 6px; padding: 7px 13px; font: 600 13px/1 inherit; cursor: pointer; }
  .desk button.go { background: var(--kw-color-accent); color: var(--kw-color-text-on-accent); }
  .desk button.danger { background: var(--kw-color-urgent); color: var(--kw-color-surface); }
  .desk button.ghost { background: var(--kw-color-surface-sunken); color: var(--kw-color-accent); }
  .desk table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12.5px; }
  .desk th { text-align: left; font-size: 10.5px; text-transform: uppercase; letter-spacing: .07em; color: var(--kw-color-text-muted); border-bottom: 2px solid var(--kw-color-text-strong); padding: 7px 8px; }
  .desk td { border-bottom: 1px solid var(--kw-color-surface-sunken); padding: 7px 8px; vertical-align: top; }
  .desk td.mono, .desk th.mono { font-family: ui-monospace, Menlo, monospace; }
  .desk .pill { display: inline-block; font: 600 10px/1.4 ui-monospace, Menlo, monospace; border-radius: 4px; padding: 2px 6px; letter-spacing: .03em; }
  .desk .s-published { background: var(--kw-color-accent-soft); color: var(--kw-color-accent); }
  .desk .s-draft { background: var(--kw-color-surface-sunken); color: var(--kw-color-text-muted); }
  .desk .s-withdrawn { background: var(--kw-color-urgent-soft); color: var(--kw-color-urgent); }
  .desk .risk { background: var(--kw-color-caution-soft); color: var(--kw-color-caution); }
  .desk .bad { color: var(--kw-color-urgent); font-weight: 700; }
  .desk .ok { color: var(--kw-color-accent); }
  .desk .stale { background: var(--kw-color-urgent-soft); color: var(--kw-color-urgent); }
  .desk .rowform { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
  .desk .rowform input[type=text] { padding: 4px 7px; font-size: 12px; width: 110px; }
  .desk .rowform button { padding: 5px 10px; font-size: 12px; }
  .desk label.cf { font-size: 11px; color: var(--kw-color-caution); display: inline-flex; gap: 4px; align-items: center; }
  .desk .logtail { font-family: ui-monospace, Menlo, monospace; font-size: 11.5px; color: var(--kw-color-text); white-space: pre-wrap; margin-top: 10px; }
`;

const statusPill = (s: Block["status"]) => <span className={`pill s-${s}`}>{s}</span>;

export default async function PublishDeskPage(props: { searchParams: Promise<{ flash?: string }> }) {
  const searchParams = await props.searchParams;
  if (!isLocalAdminEnabled()) notFound();

  let allow: { file: string; phrase: string }[] = [];
  try {
    allow = JSON.parse(fs.readFileSync("content-lint.allow.json", "utf8")).allow;
  } catch {
    allow = [];
  }

  const blocks = [...allBlocks()].sort((a, b) => a.id.localeCompare(b.id));
  const now = new Date();
  let publishLog: PublishLogRow[] = [];
  let logProblem = "";
  try { publishLog = readPublishLog(); }
  catch { logProblem = "Publish log unreadable; new plan selection fails closed."; }
  const latest = latestByBlock(publishLog);
  const rows = blocks.map((b) => ({
    b,
    highRisk: isHighRisk(b, b.body),
    stale: isStale(b, now),
    health: blockHealth(b, latest.get(b.id), now,
      logProblem ? [logProblem] : verifyPublishLog([b], publishLog)),
    lint: lintText(b.body, { filePath: `blocks/${b.id}.mdx`, allow }).length,
  }));

  const n = (pred: (r: (typeof rows)[number]) => boolean) => rows.filter(pred).length;
  const paused = isPlanGenerationPaused();
  const log = publishLog.slice(-12).reverse();

  return (
    <div className="desk">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <h1>Publish desk</h1>
      <p className="sub">
        Internal editorial surface (local only). Publishing writes a named{" "}
        <code>publishedBy</code>/<code>checkedBy</code> stamp to the block file and an immutable row to{" "}
        <code>block_publish_log.jsonl</code>. These records identify the recorded publisher and checker;
        they do not establish reviewer competence. High-risk blocks (sextortion, grooming, self-harm, fake images) need a
        second, named reviewer and an explicit confirmation.
      </p>

      {searchParams.flash && <div className="flash">{searchParams.flash}</div>}
      {logProblem && <div className="warn">{logProblem}</div>}

      <div className={paused ? "warn" : "flash"}>
        {paused ? `⏸ Plan generation is PAUSED — ${pauseReason()}` : "▶ Plan generation is live."}
        <form className="inline" action={paused ? resumeAction : pauseAction}>
          {!paused && <input type="text" name="reason" placeholder="reason to pause" />}
          {!paused && <input type="text" name="author" placeholder="your name" />}
          <button className={paused ? "go" : "danger"} type="submit">
            {paused ? "Resume plan generation" : "Pause plan generation"}
          </button>
        </form>
      </div>

      <div className="tiles">
        <div className="tile"><b>{blocks.length}</b><span>Blocks</span></div>
        <div className="tile"><b>{n((r) => r.b.status === "published")}</b><span>Published</span></div>
        <div className="tile"><b>{n((r) => r.b.status === "draft")}</b><span>Draft</span></div>
        <div className="tile"><b>{n((r) => r.b.status === "draft" && r.lint === 0 && !r.highRisk)}</b><span>Ready (safe)</span></div>
        <div className="tile"><b>{n((r) => r.b.status === "draft" && r.highRisk)}</b><span>High-risk draft</span></div>
        <div className="tile"><b>{n((r) => r.stale)}</b><span>Stale</span></div>
      </div>

      <div className="panel">
        <h2>Content health</h2>
        <p>{n((r) => r.health.selectable)} eligible for new plans; {n((r) => r.b.status === "published" && !r.health.selectable)} published but blocked.
          Selection requires current reviewer metadata and a matching version, body and whole-file publish-log hash.
          Source gaps are shown for editorial follow-up; a named checker alone does not establish competence.</p>
      </div>

      <div className="panel">
        <h2>Publish the safe wave</h2>
        <p>
          Publishes every draft that is lint-clean and NOT high-risk, in one pass. The high-risk drafts are
          skipped by design — publish those individually below, each with a named second reviewer.
        </p>
        <form className="inline" action={publishBatchSafeAction}>
          <input type="text" name="author" placeholder="author (publishedBy)" required />
          <input type="text" name="checker" placeholder="checker (checkedBy)" required />
          <button className="go" type="submit">Publish all safe drafts</button>
        </form>
      </div>

      <table>
        <thead>
          <tr>
            <th className="mono">Block</th>
            <th>Type</th>
            <th>Status</th>
            <th>Risk</th>
            <th>Lint</th>
            <th>Review by</th>
            <th>By / checked</th>
            <th>Source / version / health</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ b, highRisk, stale, lint, health }) => (
            <tr key={b.id}>
              <td className="mono">{b.id}</td>
              <td>{b.blockType}</td>
              <td>{statusPill(b.status)} {stale && <span className="pill stale">stale</span>}</td>
              <td>{highRisk ? <span className="pill risk">high-risk</span> : ""}</td>
              <td className={lint > 0 ? "bad" : "ok"}>{lint > 0 ? `${lint} ✗` : "clean"}</td>
              <td className="mono">{b.reviewBy ?? "—"}</td>
              <td>{b.publishedBy ? `${b.publishedBy}${b.checkedBy && b.checkedBy !== b.publishedBy ? ` / ${b.checkedBy}` : ""}` : "—"}</td>
              <td>
                <div>{b.sourceFile ?? "Source file unknown"} · v{b.version}</div>
                <div>{b.sources.join(", ") || "No source references recorded"}</div>
                <div className={health.selectable ? "ok" : "bad"}>{health.selectable ? "Eligible for new plans" : "Excluded from new plans"}</div>
                {health.issues.map((issue) => <div key={issue}>{issue}</div>)}
              </td>
              <td>
                {b.status === "published" ? (
                  <form className="rowform" action={withdrawAction}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="text" name="author" placeholder="your name" required />
                    <button className="ghost" type="submit">Withdraw</button>
                  </form>
                ) : (
                  <form className="rowform" action={publishAction}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="text" name="author" placeholder="author" required />
                    <input type="text" name="checker" placeholder="checker" required />
                    {highRisk && (
                      <label className="cf">
                        <input type="checkbox" name="confirmHighRisk" /> confirm high-risk
                      </label>
                    )}
                    <button className="go" type="submit" disabled={lint > 0}>Publish</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="panel">
        <h2>Publish log (last 12)</h2>
        <p>Append-only record at <code>block_publish_log.jsonl</code>.</p>
        <div className="logtail">
          {log.length === 0
            ? "No publish events recorded yet."
            : log.map((r) => `${r.at}  ${r.event.toUpperCase().padEnd(8)} ${r.blockId}  v${r.version}  by ${r.author}${r.checker ? ` / ${r.checker}` : ""}`).join("\n")}
        </div>
      </div>
    </div>
  );
}
