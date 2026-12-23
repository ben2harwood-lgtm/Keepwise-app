import { readFileSync } from "node:fs";
import { canApprove, inDate } from "../trust/approver.mjs";

const root = new URL("../../", import.meta.url);
const register = JSON.parse(readFileSync(new URL("content/claims/register.json", root), "utf8"));
// Fail closed if a row goes missing or a section is only partly signed off.
// Each group is a list of [first, last] id runs, or [first, last, pull request] for ids such as CLM-417-001, in register order (later additions take ids above the current max).
// A group's rows are those of its owner ("KW-352/" + owner, or + the group's own name) inside its runs.
const ranges = {"dashboard": [[1800, 1812], [5300, 5309], [5312, 5312]], "times": [[1813, 1827]], "child": [[1828, 1857], [5310, 5311]],
  "provider": [[1858, 1866]], "directory": [[1867, 1874]],
  // Wave 3 groups (21 Dec): each shows only once Ben approves every row in its run. Split on 22 Dec, because the
  // parts open at different times: each opens on its own, but never before the privacy notice lines ("notice").
  "w3-birthday": [[7000, 7027]], "w3-school": [[7200, 7209]],
  // Owner w3-homes: the carer brief, and separately the shared rules for a child who also lives in another home.
  "w3-carer": [[7400, 7415], [7426, 7428], [7432, 7435]], "w3-two-homes": [[7416, 7425], [7429, 7431]],
  // Owner w3-learn: what's due this week, the suggested next lesson, and Look closer (the academy's practice rounds).
  // CLM-7601 ("nothing comes back" line) was withdrawn on 22 Dec: the list now hides when nothing is due.
  "w3-due": [[7600, 7600], [7602, 7603]], "w3-lesson": [[7604, 7608]], "w3-look-closer": [[7609, 7616]],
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
  "yearly-check-in": [[1, 9, 416]],
  // The member side menu (22 Dec). Closed: members see the library exactly as before (app/library/layout.tsx).
  "menu": [[3956, 3959], [3978, 3978]],
  // Find a guide or tool (22 Dec): the dashboard row under the picture tiles and the menu item under Check. Closed.
  "search": [[3976, 3976]],
  // The household page's folded layout (22 Dec): fold titles and hints, "Bring your plan", the plain download and
  // restore labels and the yearly re-check's "Due now." Closed: /library/household keeps the unfolded layout and the
  // old labels exactly as before.
  "household-page": [[3931, 3943], [3979, 3980]],
  // Today's dashboard: "Agree tonight's phone time" as the first step of This week and Do one thing now, and the
  // Something's happened line. Each opens on its own. Closed: This week lists the plan's steps as before.
  "problem-line": [[3896, 3896]], "times-step": [[3897, 3897]],
  // The singular forms of the approved summary line (CLM-5307): "1 person", "1 device". Closed: as before.
  "plurals": [[3977, 3977]],
  // The short app guides page (/library/platforms). Until every row is approved, members keep the full catalogue.
  "app-guides": [[1, 10, "417"]]};
/** Groups that share one register owner. Every row of that owner must sit in exactly one of them. */
const OWNER = {"w3-carer": "w3-homes", "w3-two-homes": "w3-homes", "w3-due": "w3-learn", "w3-lesson": "w3-learn", "w3-look-closer": "w3-learn"};
// Groups whose features hold or show data the notice describes: each opens only with the notice, never before it.
// The notice opens with the first of them, not on its own, so neither the notice nor a feature can appear first.
const NEEDS_NOTICE = ["w3-birthday", "w3-school", "w3-carer", "w3-two-homes", "w3-due", "w3-lesson", "w3-look-closer"];

const idsOf = (runs) => runs.flatMap(([start, end, pr]) => Array.from({ length: end - start + 1 }, (_, i) =>
  "CLM-" + (pr ? pr + "-" + String(start + i).padStart(3, "0") : start + i)));

export function dashboardApprovals(claims = register.claims, today = new Date().toISOString().slice(0, 10)) {
  // PREVIEW ONLY: never merge. The 3 January set (build c): the approved groups plus the side menu, the carer brief
  // (w3-carer), what's due (w3-due), the next lesson (w3-lesson), the notice they need, storage (Safari reminder), the
  // yearly check-in and the short app guides page, and dash-launch-v3's new groups for things build b showed or planned:
  // the search row (search), the folded household page (household-page), the "Carry on" line (problem-line), the
  // phone-time first step (times-step) and the singular summary words (plurals), all with their pending wording.
  // w3-two-homes and w3-look-closer stay closed, as do sharing-details, relative, provider, directory, w3-birthday and w3-school.
  if (claims === register.claims) return "dashboard,times,child,menu,w3-carer,w3-due,w3-lesson,notice,storage,yearly-check-in,search,household-page,problem-line,times-step,plurals,app-guides"; // PREVIEW ONLY: never merge
  const dated = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  const ownerOf = (group) => "KW-352/" + (OWNER[group] ?? group);
  // A row of a split owner that no group claims (or two claim) closes every group of that owner.
  const unclaimed = (owner) => {
    const groups = Object.keys(ranges).filter((g) => ownerOf(g) === owner);
    const claimed = groups.flatMap((g) => idsOf(ranges[g]));
    return new Set(claimed).size !== claimed.length ||
      claims.some((c) => c.owner === owner && c.status !== "withdrawn" && !claimed.includes(c.id));
  };
  const complete = ([group, runs]) => {
    const ids = idsOf(runs);
    const owner = ownerOf(group);
    if (unclaimed(owner)) return false;
    const rows = claims.filter(c => c.owner === owner && ids.includes(c.id));
    if (rows.length !== ids.length) return false;
    return rows.every((c, i) => c.id === ids[i] && c.status === "approved" &&
      canApprove(c.approvedBy) && dated(c.approvedOn) && inDate(c, today) &&
      c.editor?.trim() && dated(c.editedOn) && c.approvedOn >= c.editedOn &&
      c.sources.length && c.sources.every(file => {
        const source = readFileSync(new URL(file, root), "utf8");
        return [c.wording, ...(c.fixedParts ?? [])].every(text => source.includes(text));
      }));
  };
  const done = Object.entries(ranges).filter(complete).map(([group]) => group);
  // Each wave 3 group stays behind the notice: one missing notice approval keeps every one of them closed. Each
  // otherwise opens on its own, and the notice opens with whichever is first.
  const notice = done.includes("notice") && done.some(group => NEEDS_NOTICE.includes(group));
  return done.filter(group => group === "notice" ? notice : notice || !NEEDS_NOTICE.includes(group)).join(",");
}
