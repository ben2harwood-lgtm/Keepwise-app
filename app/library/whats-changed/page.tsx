import React from "react";
import { checkedLabel } from "../../../components/topics/PlatformEntryPage";
import { requireLibraryAccess } from "../../../lib/guard";
import { getGuides, type Guide } from "../../../lib/guides";
import { MemberFrame } from "../../../lib/member/ui";
import { getCorrections } from "../../../lib/trust/corrections";
import { freshnessSummary } from "../../../lib/trust/freshness";

export const metadata = {
  title: "What's changed",
  description: "Recent corrections to our advice and the guides we’ve checked most recently.",
};

const RECENT_LIMIT = 10;

function Day({ date }: { date: string }) {
  return <time dateTime={date}>{checkedLabel(date)}</time>;
}

function NothingChanged({ today, guides }: { today: string; guides: Guide[] }) {
  const checks = freshnessSummary(today, guides).guides;
  const next = checks.find((g) => g.state === "in-window") ?? checks.find((g) => g.state === "due");
  return (
    <>
      <p>We haven’t corrected or withdrawn any published advice yet.</p>
      {next?.dueOn && (
        <p>
          {next.state === "due" ? "Our check was due on" : "Our next guide check is due on"}{" "}
          <Day date={next.dueOn} /> for <strong>{next.title}</strong>.
        </p>
      )}
    </>
  );
}

export default async function WhatsChangedPage() {
  await requireLibraryAccess();

  const today = new Date().toISOString().slice(0, 10);
  const corrections = getCorrections().filter((c) => c.fixedOn <= today).slice(0, RECENT_LIMIT);
  const checkedGuides = getGuides().filter((g) => g.updatedAt && g.updatedAt <= today);
  const guides = checkedGuides
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.title.localeCompare(b.title))
    .slice(0, RECENT_LIMIT);

  return (
    <MemberFrame title={metadata.title}>
      <div className="doc mt-8">
        <h2>Corrections and withdrawals</h2>
        {corrections.length === 0 ? (
          <NothingChanged today={today} guides={checkedGuides} />
        ) : (
          <ol>
            {corrections.map((c) => (
              <li key={c.id}>
                <h3><a href={c.page}>{c.title}</a></h3>
                <p><strong>{c.action === "withdrawn" ? "Withdrawn" : "Corrected"}</strong> on <Day date={c.fixedOn} /></p>
                <p>{c.what}</p>
                <p><strong>Why we changed it</strong><br />{c.why}</p>
              </li>
            ))}
          </ol>
        )}
        <p><a href="/trust/corrections">See the full correction log</a></p>

        <h2>Recent guide checks</h2>
        <p>These dates show when we last checked each guide against its sources. Sometimes the advice stays the same.</p>
        {guides.length === 0 ? (
          <p>No guide checks are recorded yet.</p>
        ) : (
          <ol>
            {guides.map((g) => (
              <li key={g.slug}>
                <a href={`/guides/${g.slug}`}>{g.title}</a>
                <div className="text-kw-muted">Checked on <Day date={g.updatedAt} /></div>
              </li>
            ))}
          </ol>
        )}
        <p><a href="/trust/freshness">See when we last checked every guide</a></p>
      </div>
    </MemberFrame>
  );
}
