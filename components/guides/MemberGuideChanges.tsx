import React from "react";
import { getGuides, type Guide } from "../../lib/guides";
import { getMemberSchema } from "../../lib/member/content";
import { servedPath } from "../../lib/release";
import { syncDisclosed } from "../../lib/sync/switch";
import { getCorrections } from "../../lib/trust/corrections";
import { freshnessSummary } from "../../lib/trust/freshness";
import { templateClaim } from "../../lib/trust/claims";
import { checkedLabel } from "./GuideLabels";
import { NextHouseholdTask } from "./NextHouseholdTask";

const RECENT_LIMIT = 10;
// Lines rewritten in round 6 show only once Ben signs them off (Astra round 6, B5).
const ok = (wording: string) => templateClaim(wording, "components/guides/MemberGuideChanges.tsx", "/library/whats-changed");
const NONE = "No full guide source checks are recorded yet.";
const WHAT = "These dates show when a full review last checked every step of a guide against its sources. Edits alone don’t count.";

function Day({ date }: { date: string }) {
  return <time dateTime={date}>{checkedLabel(date)}</time>;
}

function NothingChanged({ today, guides }: { today: string; guides: Guide[] }) {
  const checks = freshnessSummary(today, guides).guides;
  // An overdue check comes before a future one (Astra round 6, B4).
  const next = checks.find((g) => g.state === "due") ?? checks.find((g) => g.state === "in-window");
  return (
    <>
      <p>We haven’t corrected or withdrawn any published advice yet.</p>
      <NextHouseholdTask baseSchema={getMemberSchema()} sharingEnabled={syncDisclosed()} />
      {!next?.dueOn && ok(NONE) && <p>{NONE}</p>}
      {next?.dueOn && (next.state !== "due" || ok("Our check was due on [date] for [guide].")) && (
        <p>
          {next.state === "due" ? "Our check was due on" : "Our next guide check is due on"}{" "}
          <Day date={next.dueOn} /> for <strong>{next.title}</strong>.
        </p>
      )}
    </>
  );
}

export function MemberGuideChanges({ showRecent = false }: { showRecent?: boolean }) {
  const today = new Date().toISOString().slice(0, 10);
  const corrections = getCorrections().filter((c) => c.fixedOn <= today).slice(0, RECENT_LIMIT);
  // Only a recorded full source check counts. An edit date is not a check (Astra round 5, B7).
  const checkedGuides = getGuides().filter((g) => g.sourcesCheckedOn && g.sourcesCheckedOn <= today);
  return (
    <div className="doc mt-8">
      <h2>Corrections and withdrawals</h2>
      {corrections.length === 0 ? (
        <NothingChanged today={today} guides={checkedGuides} />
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
      <p><a href="/trust/corrections">See the full correction log</a></p>
      {showRecent && <RecentChecks checkedGuides={checkedGuides} />}
    </div>
  );
}

function RecentChecks({ checkedGuides }: { checkedGuides: Guide[] }) {
  const guides = checkedGuides
    .sort((a, b) => b.sourcesCheckedOn!.localeCompare(a.sourcesCheckedOn!) || a.title.localeCompare(b.title))
    .slice(0, RECENT_LIMIT);

  return (
    <>
      <h2>Recent guide checks</h2>
      {ok(WHAT) && <p>{WHAT}</p>}
      {guides.length === 0 ? (
        ok(NONE) && <p>{NONE}</p>
      ) : (
        <ol>
          {guides.map((g) => (
            <li key={g.slug}>
              <a href={`/guides/${g.slug}`}>{g.title}</a>
              <div className="text-kw-muted">Sources checked on <Day date={g.sourcesCheckedOn!} /></div>
            </li>
          ))}
        </ol>
      )}
      <p><a href="/trust/freshness">See when we last checked every guide</a></p>
    </>
  );
}
