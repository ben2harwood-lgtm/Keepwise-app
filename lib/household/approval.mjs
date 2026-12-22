import { readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const register = JSON.parse(readFileSync(new URL("content/claims/register.json", root), "utf8"));
// Fail closed if a row goes missing or a section is only partly signed off.
// Each group is a list of [first, last] id runs, in register order (later additions take ids above the current max).
const ranges = {"dashboard": [[1800, 1812], [5300, 5309], [5312, 5312]], "times": [[1813, 1827]], "child": [[1828, 1857], [5310, 5311]],
  "provider": [[1858, 1866]], "directory": [[1867, 1874]],
  // Wave 3 groups (21 Dec): each shows only once Ben approves every row in its run.
  "w3-birthday": [[7000, 7027]], "w3-school": [[7200, 7209]], "w3-homes": [[7400, 7435]], "w3-learn": [[7600, 7616]],
  // The privacy notice's member-tools lines (21 Dec).
  "notice": [[7820, 7822], [7824, 7824]],
  // What every approved adult sees about each child, and the sharing screens' own lines (22 Dec). Sharing goes live
  // only once this group and "notice" are both approved (lib/sync/switch.ts).
  "sharing-details": [[7823, 7823], [7825, 7832], [3851, 3875]],
  // Safari's seven-day rule: the restore and backup notes, and the privacy notice's lines on it and its cookie (22 Dec).
  // One group, so the cookie is never set before the notice describes it.
  "storage": [[3877, 3887]],
  // The relative's large-type view (emergency and fraud advice): the whole view opens only with every line (22 Dec).
  "relative": [[3635, 3649]],
  // The fuller family check-in once a year, and its ticks. Newer ids carry the pull request's number: [first, last, number].
  "yearly-check-in": [[1, 8, 416]]};
// Groups whose features hold or show data the notice describes: they open only with it, never before it.
const NEEDS_NOTICE = ["w3-birthday", "w3-school", "w3-homes", "w3-learn"];

export function dashboardApprovals(claims = register.claims, today = new Date().toISOString().slice(0, 10)) {
  // PREVIEW ONLY: never merge. The 3 January set: the approved groups plus w3-homes (carer brief), the notice it needs
  // and storage (Safari reminder), shown with their pending wording. Every other group stays closed.
  if (claims === register.claims) return "dashboard,times,child,w3-homes,notice,storage,yearly-check-in";
  const dated = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  const complete = ([group, runs]) => {
    const ids = runs.flatMap(([start, end, pr]) => Array.from({ length: end - start + 1 }, (_, i) =>
      "CLM-" + (pr ? pr + "-" + String(start + i).padStart(3, "0") : start + i)));
    const rows = claims.filter(c => c.owner === "KW-352/" + group);
    if (rows.length !== ids.length) return false;
    return rows.every((c, i) => c.id === ids[i] && c.status === "approved" &&
      c.approvedBy === "Ben" && dated(c.approvedOn) && (!c.endsOn || c.endsOn >= today) &&
      c.editor?.trim() && dated(c.editedOn) && c.approvedOn >= c.editedOn &&
      c.sources.length && c.sources.every(file => {
        const source = readFileSync(new URL(file, root), "utf8");
        return [c.wording, ...(c.fixedParts ?? [])].every(text => source.includes(text));
      }));
  };
  const done = Object.entries(ranges).filter(complete).map(([group]) => group);
  // All or nothing: the notice and the features it describes open in the same build, and one missing approval keeps both closed.
  const together = ["notice", ...NEEDS_NOTICE].every(group => done.includes(group));
  return done.filter(group => together || (group !== "notice" && !NEEDS_NOTICE.includes(group))).join(",");
}
