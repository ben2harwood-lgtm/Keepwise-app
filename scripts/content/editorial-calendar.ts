import { pathToFileURL } from "node:url";
import { allContent, type ContentDoc } from "../../lib/content";
import { getGuides } from "../../lib/guides";
import { getAddedGuides } from "../../lib/member/content";
import { guideFreshness } from "../../lib/trust/freshness";

function memberKind({ type, topics }: ContentDoc) {
  if (topics.some(topic => topic === "ai" || topic.startsWith("ai-"))) return "AI guide";
  if (topics.includes("scams") || topics.includes("fraud")) return "Scam guide";
  if (type === "platform" || topics.includes("setup")) return "Setup guide";
  return "Family guide";
}

type Article = Pick<ContentDoc, "slug" | "title" | "updatedAt"> & { type: string; kind: string };

export function schedule(article: Article, today: string) {
  const { dueOn, windowDays, state, checkedOn } = guideFreshness(article, today);
  if (!dueOn || checkedOn !== article.updatedAt) {
    return { ...article, windowDays, dueOn: null, status: "UNKNOWN", checks: 0 };
  }
  // Count the next 365 days including today. Clear overdue work once today, then restart its window.
  const first = Math.max(0, (Date.parse(dueOn) - Date.parse(today)) / 86_400_000);
  const checks = Math.ceil((365 - first) / windowDays);
  const status = state === "due" ? "OVERDUE" : dueOn === today ? "DUE TODAY" : "Upcoming";
  return { ...article, windowDays, dueOn, status, checks: Math.max(0, checks) };
}

export function editorialReport(today: string) {
  const date = new Date(today);
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== today) {
    throw new Error("Expected a calendar date in YYYY-MM-DD format");
  }
  const groups = [
    { name: "Public guides", articles: getGuides() },
    { name: "Member articles", articles: allContent().filter(d => d.type !== "guide")
      .map(d => ({ ...d, kind: memberKind(d) })) },
    // Prepared guides only declare when a source was consulted. They have no updatedAt.
    { name: "Additional member app guides", articles: getAddedGuides().map(g => ({
      type: "app", slug: g.id, title: g.title, updatedAt: "", kind: g.category === "AI" ? "AI guide" : "Setup guide",
    })) },
  ];
  const lines = [`# Editorial calendar for ${today}`, ""];
  let total = 0;
  for (const { name, articles } of groups) {
    const rows = articles.map(a => schedule(a, today))
      .sort((a, b) => (a.dueOn ?? "~").localeCompare(b.dueOn ?? "~") || a.slug.localeCompare(b.slug));
    const checks = rows.reduce((sum, r) => sum + r.checks, 0);
    total += checks;
    lines.push(`## ${name} (${rows.length})`, "",
      `Overdue ${rows.filter(r => r.status === "OVERDUE").length} · Unknown dates ${rows.filter(r => !r.dueOn).length} · Annual checks ${checks}`, "",
      "| Article | Kind | updatedAt | Window (days) | Next due | Status | Annual checks |",
      "| --- | --- | --- | ---: | --- | --- | ---: |");
    for (const r of rows) {
      lines.push(`| ${r.type}/${r.slug} | ${r.kind} | ${r.updatedAt || "—"} | ${r.windowDays} | ${r.dueOn ?? "—"} | ${r.status} | ${r.dueOn ? r.checks : "—"} |`);
    }
    lines.push("");
  }
  lines.push(`Annual checks for dated items (next 365 days, including today): ${total}`);
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(editorialReport(process.argv[2] ?? new Date().toISOString().slice(0, 10)));
}
