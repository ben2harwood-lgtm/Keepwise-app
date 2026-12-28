import React from "react";
import { connection } from "next/server";
import { claims } from "../../lib/trust/claims-slim.generated.json";
import state from "../../content/watch/state.json";
import { httpsUrl, validDay } from "../../contracts/primitives";
import type { Guide, GuideSource } from "../../lib/guides";
import { guideFreshness } from "../../lib/trust/freshness";
import { canApprove } from "../../lib/trust/approver.mjs";
import { getLastWatchRun, getRechecks } from "../../lib/trust/rechecks";
import { checkedLabel } from "./GuideLabels";

const wording = {
  "CLM-300": "We consulted [source] on [date]",
  "CLM-301": "No current source check shown ·",
  "CLM-302": "How we handle corrections",
};

export async function showFreshnessMarks() {
  if (process.env.KEEPWISE_FRESHNESS_MARKS !== "1") return false;
  // A static build could keep serving yesterday's mark past the deadline.
  await connection();
  const today = new Date().toISOString().slice(0, 10);
  return Object.entries(wording).every(([id, copy]) => {
    const matches = claims.filter(c => c.id === id);
    const claim = matches[0];
    return matches.length === 1 && claim.wording === copy && claim.status === "approved" &&
      canApprove(claim.approvedBy) && validDay(claim.approvedOn) && claim.approvedOn <= today &&
      (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today)) &&
      claim.sources.includes("components/guides/FreshnessMark.tsx") &&
      claim.surfaces.includes("/guides/[slug]") && claim.surfaces.includes("/apps/[slug]");
  });
}

// Dated citations also include press coverage. For sources without the makerHelp
// label, recognise only the official hosts identified in the guide audit.
const officialHosts = new Set([
  "www.jcq.org.uk", "www.gov.uk", "www.nspcc.org.uk", "www.police.uk", "discord.com",
  "support.apple.com", "www.psni.police.uk", "www.reportfraud.police.uk", "stopscamsuk.org.uk",
  "www.cps.gov.uk", "www.royalmail.com", "help.bereal.com", "bereal.com", "about.roblox.com",
  "newsroom.tiktok.com", "blog.twitch.tv", "www.whatsapp.com",
]);

type Baseline = { fingerprint: string; recordedOn: string; pendingFingerprint?: string };

function checksCurrent(guide: Guide, page: string, dated: GuideSource[]) {
  const today = new Date().toISOString().slice(0, 10);
  const current = (day?: string): day is string => validDay(day) && day <= today &&
    guideFreshness({ ...guide, sourcesCheckedOn: day }, today).state === "in-window";
  // Each dated link must itself be inside the guide's window: an edit date never counts as a consultation.
  if (!dated.length || !dated.every((s) => current(s.consultedOn))) return false;

  const run = getLastWatchRun();
  // The watcher runs weekly. recordedOn is a baseline, not a consultation or last fetch.
  if (!run || !validDay(run.on) || run.on > today || !(run.total > 0) || !Array.isArray(run.failures) ||
      Date.parse(today) - Date.parse(run.on) > 7 * 86_400_000) return false;

  const affectsPage = ({ url, pages }: { url: string; pages: string[] }) =>
    pages.includes(page) || pages.includes(`/guides/${guide.slug}`) || guide.sourceLinks.some(s => s.url === url);
  if (getRechecks().some(affectsPage) || run.failures.some(affectsPage)) return false;

  const baselines: Record<string, Baseline> = state.sources;
  return dated.every(({ url, consultedOn }) => {
    const baseline = baselines[url];
    return current(consultedOn) && consultedOn <= run.on && baseline &&
      /^[a-f0-9]{16}$/.test(baseline.fingerprint) && !baseline.pendingFingerprint &&
      validDay(baseline.recordedOn) && baseline.recordedOn <= run.on;
  });
}

export function FreshnessMark({ guide, page }: { guide?: Guide; page: string }) {
  const official = guide?.sourceLinks.filter(s => s.title.trim() && httpsUrl(s.url) &&
    (s.makerHelp || officialHosts.has(new URL(s.url).hostname))) ?? [];
  const dated = official.filter(s => s.consultedOn);
  const source = dated[0] ?? official[0];
  const link = source && <a href={source.url} rel="noopener noreferrer">{source.title}</a>;
  return (
    <>
      {guide && source?.consultedOn && checksCurrent(guide, page, dated) ? (
        <>We consulted {link} on <time dateTime={source.consultedOn}>{checkedLabel(source.consultedOn)}</time> · </>
      ) : (
        <>{wording["CLM-301"]} {link && <>{link} · </>}</>
      )}
      <a href="/trust#q-wrong">{wording["CLM-302"]}</a>
    </>
  );
}
