import { pathToFileURL } from "node:url";
import { httpsUrl, validDay } from "../../contracts/primitives";
import { allContent, type ContentDoc } from "../../lib/content";
import { getGuides } from "../../lib/guides";
import { isLaunchPath } from "../../lib/launch";
import { getAddedGuides } from "../../lib/member/content";
import { isFreeSitePath } from "../../lib/release";
import { guideFreshness } from "../../lib/trust/freshness";
import { getLastWatchRun, getRechecks } from "../../lib/trust/rechecks";

function memberKind({ type, topics }: ContentDoc) {
  if (topics.some(topic => topic === "ai" || topic.startsWith("ai-"))) return "AI guide";
  if (topics.includes("scams") || topics.includes("fraud")) return "Scam guide";
  if (type === "platform" || topics.includes("setup")) return "Setup guide";
  return "Family guide";
}

type Article = Pick<ContentDoc, "slug" | "title" | "updatedAt"> & {
  type: string;
  /** A confirmed full source check (lib/guides.ts sets it only from a matching review record). */
  sourcesCheckedOn?: string;
  kind: string;
  sources?: string[];
  sourceLinks?: { url: string; consultedOn?: string }[];
};

// Ordinary release lists only. A public app entry uses the platform summary, never the member body.
function exposure({ type, slug }: Article) {
  const paths: Record<string, string[]> = {
    guide: [`/guides/${slug}`],
    platform: [`/apps/${slug}`, `/library/platforms/${slug}`],
    app: [`/library/platforms/${slug}`],
    playbook: [`/library/playbooks/${slug}`],
    module: [`/library/playbooks/${slug}`],
    ageband: [`/library/age/${slug}`],
    conversation: ["/library/conversations"],
    // The current updates page does not read the currency MDX.
    currency: [],
  };
  return paths[type].filter(isLaunchPath).map(path => {
    const audience = isFreeSitePath(path) ? (type === "platform" ? "Public summary" : "Public") : "Member";
    return { path, label: `${audience} ${path}` };
  });
}

function evidence(article: Article, today: string, paths: string[]) {
  const links = article.sourceLinks?.filter(link => httpsUrl(link.url)) ?? [];
  const dates = links.map(link => link.consultedOn).filter(validDay).filter(day => day <= today).sort();
  const status = links.length ? `${dates.length}/${links.length} dated sources`
    : article.sources?.some(s => s.trim()) ? "Attributions only" : "No source recorded";
  const applies = ({ pages, url }: { pages: string[]; url: string }) =>
    pages.some(page => paths.includes(page)) || links.some(link => link.url === url);
  const flags = [status];
  if (dates.length) flags.push(`oldest consultation ${dates[0]}`);
  if (getRechecks().some(applies)) flags.push("recheck open");
  if (getLastWatchRun()?.failures.some(applies)) flags.push("fetch failed");
  return flags.join(" · ");
}

function withdrawalTrigger(kind: string) {
  const subject: Record<string, string> = {
    "Setup guide": "setting or eligibility rule",
    "Scam guide": "scam response or reporting route",
    "AI guide": "AI feature or age rule",
  };
  return `Unsupported ${subject[kind] ?? "advice"} without a sourced fix`;
}

const FIRST = "FIRST CHECK NEEDED";

/**
 * Reviews follow the same confirmed check dates as the public pages (Astra B61, J01-8): an edit never starts or
 * restarts a window. An article with no confirmed check needs a first check, listed separately and not given a
 * deadline it hasn't earned.
 */
export function schedule(article: Article, today: string) {
  const { dueOn, windowDays, state, checkedOn } = guideFreshness(article, today);
  if (!dueOn || !checkedOn) {
    return { ...article, windowDays, dueOn: null, status: FIRST, checks: 0 };
  }
  // Count the next 365 days including today. Clear overdue work once today, then restart its window.
  const first = Math.max(0, (Date.parse(dueOn) - Date.parse(today)) / 86_400_000);
  const checks = Math.ceil((365 - first) / windowDays);
  const status = state === "due" ? "OVERDUE" : dueOn === today ? "DUE TODAY" : "Upcoming";
  return { ...article, windowDays, dueOn, status, checks: Math.max(0, checks) };
}

function workload(rows: ReturnType<typeof schedule>[]) {
  const overdue = rows.filter(r => r.status === "OVERDUE").length;
  const first = rows.filter(r => r.status === FIRST).length;
  const checks = rows.reduce((sum, r) => sum + r.checks, 0);
  return `Overdue ${overdue} · First checks needed ${first} · Annual checks ${checks}`;
}

export function editorialReport(today: string) {
  if (!validDay(today)) {
    throw new Error("Expected a calendar date in YYYY-MM-DD format");
  }
  const groups = [
    { name: "Public guides", articles: getGuides() },
    { name: "Member articles", articles: allContent().filter(d => d.type !== "guide")
      .map(d => ({ ...d, kind: memberKind(d) })) },
    // Prepared guides only declare when a source was consulted. They have no updatedAt.
    { name: "Additional member app guides", articles: getAddedGuides().map(g => ({
      type: "app", slug: g.id, title: g.title, updatedAt: "", kind: g.category === "AI" ? "AI guide" : "Setup guide",
      sourceLinks: g.source.url ? [{ url: g.source.url, consultedOn: g.source.consulted }] : [],
    })) },
  ];
  const lines: string[] = [];
  const exposed = [];
  let total = 0;
  for (const { name, articles } of groups) {
    const rows = articles.map(a => schedule(a, today))
      .sort((a, b) => (a.dueOn ?? "~").localeCompare(b.dueOn ?? "~") || a.slug.localeCompare(b.slug));
    lines.push(`## ${name} (${rows.length})`, "", workload(rows), "",
      "| Article | Kind | updatedAt | Window (days) | Next due | Status | Annual checks | Exposure | Evidence | Review owner | Withdrawal trigger | Confirmed check |",
      "| --- | --- | --- | ---: | --- | --- | ---: | --- | --- | --- | --- | --- |");
    for (const r of rows) {
      total += r.checks;
      const routes = exposure(r);
      if (routes.length) exposed.push(r);
      const audience = routes.map(route => route.label).join(" · ") || "Off list";
      const sources = evidence(r, today, routes.map(route => route.path));
      const cells = [
        `${r.type}/${r.slug}`, r.kind, r.updatedAt || "—", r.windowDays, r.dueOn ?? "—", r.status,
        r.dueOn ? r.checks : "—", audience, sources, "Team 8 Content", withdrawalTrigger(r.kind),
        r.sourcesCheckedOn ?? "—",
      ];
      lines.push(`| ${cells.join(" | ")} |`);
    }
    lines.push("");
  }
  const run = getLastWatchRun();
  lines.unshift(`# Editorial calendar for ${today}`, "",
    `Exposed articles ${exposed.length} · ${workload(exposed)}`, "",
    "Release lists only. Source consultations and edit dates do not establish a full article review. Windows run from confirmed checks only.",
    `Latest watcher run: ${run?.on ?? "none recorded"}. Named editor and cover pending.`, "");
  lines.push(`Annual checks for dated items (next 365 days, including today): ${total}`);
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(editorialReport(process.argv[2] ?? new Date().toISOString().slice(0, 10)));
}
