import React from "react";
import { getGuides, type Guide } from "../../lib/guides";
import { getMemberSchema } from "../../lib/member/content";
import { servedPath } from "../../lib/release";
import { syncDisclosed } from "../../lib/sync/switch";
import { getCorrections } from "../../lib/trust/corrections";
import { freshnessSummary } from "../../lib/trust/freshness";
import { templateClaim } from "../../lib/trust/claims";
import { freshnessListAvailable } from "../../lib/trust/freshness-page";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { checkedLabel } from "./GuideLabels";
import { NextHouseholdTask } from "./NextHouseholdTask";

const RECENT_LIMIT = 10;
/** The two member routes that print this list. Each line is checked against the route it is really on (Astra B61, J01-12). */
export type ChangesRoute = "/library/whats-changed" | "/library/whats-changing";
const SOURCE = "components/guides/MemberGuideChanges.tsx";
const NONE = "No full source checks are confirmed for the current guides.";
const NEXT = "Next source review due on [date] for [guide].";
const OVERDUE = "Our check was due on [date] for [guide].";
const WHAT = "These dates show when the product instructions were checked against their sources.";
const EDITS = "Editing a guide doesn't count.";
const CHECKED = "AI checked the product instructions against official sources on [date].";
const SEE = "See confirmed guide checks and gaps.";

function Day({ date }: { date: string }) {
  return <time dateTime={date}>{checkedLabel(date)}</time>;
}

function NothingChanged() {
  return (
    <>
      <p>We haven’t corrected or withdrawn any published advice yet.</p>
      <NextHouseholdTask baseSchema={getMemberSchema()} sharingEnabled={syncDisclosed()} />
    </>
  );
}

/**
 * The guide-check status, shown once whether or not there are corrections (J01-13). An overdue confirmed review comes
 * first; otherwise the next one due; with none confirmed, a plain statement that there are none.
 */
function CheckStatus({ today, ok }: { today: string; ok: (wording: string) => boolean }) {
  const checks = freshnessSummary(today).guides;
  const overdue = checks.find((g) => g.state === "due" && g.dueOn);
  const next = checks.find((g) => g.state === "in-window" && g.dueOn);
  if (overdue) {
    return ok(OVERDUE) ? <p>Our check was due on <Day date={overdue.dueOn!} /> for <strong>{overdue.title}</strong>.</p> : null;
  }
  if (next) {
    return ok(NEXT) ? <p>Next source review due on <Day date={next.dueOn!} /> for <strong>{next.title}</strong>.</p> : null;
  }
  return ok(NONE) ? <p>{NONE}</p> : null;
}

export function MemberGuideChanges({ route, showRecent = false }: { route: ChangesRoute; showRecent?: boolean }) {
  const ok = (wording: string) => templateClaim(wording, SOURCE, route);
  const today = new Date().toISOString().slice(0, 10);
  const corrections = getCorrections().filter((c) => c.fixedOn <= today).slice(0, RECENT_LIMIT);
  // Only a confirmed full source check counts (lib/trust/source-review.ts). An edit date is not a check.
  const checkedGuides = getGuides().filter((g) => g.sourcesCheckedOn && g.sourcesCheckedOn <= today);
  return (
    <div className="doc mt-8">
      <h2>Corrections and withdrawals</h2>
      {corrections.length === 0 ? (
        <NothingChanged />
      ) : (
        <ol>
          {corrections.map((c) => (
            <li key={c.id}>
              <h3>{c.action === "corrected" && servedPath(c.page) ? <a href={c.page}>{c.title}</a> : c.title}</h3>
              <p><strong>{c.action === "withdrawn" ? "Withdrawn" : "Corrected"}</strong> on <Day date={c.fixedOn} /></p>
              <p>{c.what}</p>
              <p><strong>Why we changed it</strong><br />{c.why}</p>
            </li>
          ))}
        </ol>
      )}
      {/* Guide check dates are off for opening (lib/launch.ts): no check status, dates or list. */}
      {GUIDE_CHECK_DATES_OPEN && <CheckStatus today={today} ok={ok} />}
      <p><a href="/trust/corrections">See the full correction log</a></p>
      {GUIDE_CHECK_DATES_OPEN && showRecent && <RecentChecks checkedGuides={checkedGuides} ok={ok} />}
    </div>
  );
}

function RecentChecks({ checkedGuides, ok }: { checkedGuides: Guide[]; ok: (wording: string) => boolean }) {
  const guides = checkedGuides
    .sort((a, b) => b.sourcesCheckedOn!.localeCompare(a.sourcesCheckedOn!) || a.title.localeCompare(b.title))
    .slice(0, RECENT_LIMIT);
  // Dates never show without the line that says what they mean. With none, the status above already says so.
  const explained = ok(WHAT) && ok(EDITS) && ok(CHECKED);

  return (
    <>
      <h2>Recent guide checks</h2>
      {explained && guides.length > 0 && (
        <>
          <p>{WHAT} {EDITS}</p>
          <ol>
            {guides.map((g) => (
              <li key={g.slug}>
                <a href={`/guides/${g.slug}`}>{g.title}</a>
                <div className="text-kw-muted">AI checked the product instructions against official sources on <Day date={g.sourcesCheckedOn!} />.</div>
              </li>
            ))}
          </ol>
        </>
      )}
      {ok(SEE) && freshnessListAvailable() && <p><a href="/trust/freshness">{SEE}</a></p>}
    </>
  );
}
