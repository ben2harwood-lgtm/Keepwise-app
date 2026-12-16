import { isStudyBuild } from "./launch";

export function funnelEnabled() {
  return process.env.NEXT_PUBLIC_FUNNEL_COUNTS === "1" && !isStudyBuild();
}

// Only these exact paths have counters. No URL, query, form or DOM data is a metric.
export const tools = new Map<string, string>([
  ["/code-word", "code_word"], ["/family-pact", "family_pact"],
  ["/start", "start"], ["/plan", "plan"], ["/sample", "sample"], ["/checklist", "checklist"],
] as const);

const browserMetrics = new Set(["card_printed"]);
for (const tool of tools.values()) {
  browserMetrics.add("view_" + tool);
  browserMetrics.add("share_" + tool);
}

export function isBrowserMetric(value: string | null): value is string {
  return value !== null && browserMetrics.has(value);
}
