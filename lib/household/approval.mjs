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
  // CLM-3982 (23 Dec): the household page's heading "Our rules on paper" while only the carer brief is open.
  "w3-carer": [[7400, 7415], [7426, 7428], [3982, 3982], [7432, 7435]], "w3-two-homes": [[7416, 7425], [7429, 7431]],
  // Owner w3-learn: what's due this week, the suggested next lesson, and Look closer (the academy's practice rounds).
  // CLM-7601 ("nothing comes back" line) was withdrawn on 22 Dec: the list now hides when nothing is due.
  "w3-due": [[7600, 7600], [7602, 7603]], "w3-lesson": [[7604, 7608]], "w3-look-closer": [[7609, 7616]],
  // The privacy notice's member-tools lines (21 Dec).
  "notice": [[7820, 7822], [7824, 7824]],
  // What every approved adult sees about each child once sharing opens. Sharing is held off in this build
  // (lib/sync/switch.ts); the sharing pull request adds the sharing screens' lines to this group.
  "sharing-details": [[7823, 7823]],
  // Safari's seven-day rule: the restore and backup notes, and the privacy notice's lines on it and its cookie (22 Dec).
  // One group, so the cookie is never set before the notice describes it.
  "storage": [[3877, 3886]], // CLM-3887 withdrawn 26 Dec (Astra A08 J06-2): Replace asks again in every case (restore-recheck).
  // The relative's large-type view (emergency and fraud advice): the whole view opens only with every line (22 Dec).
  "relative": [[3635, 3649]],
  // The fuller family check-in once a year, and its ticks. Newer ids carry the pull request's number: [first, last, number].
  "yearly-check-in": [[1, 9, 416]],
  // The member side menu (22 Dec). Closed: members see the library exactly as before (app/library/layout.tsx).
  "menu": [[3956, 3959], [3978, 3978]],
  // Find a guide or tool (22 Dec): the dashboard row under the picture tiles and the menu item under Check. Closed.
  // CLM-3981: the names search gives open pages with no record of their own (features/library-search/index-source.ts).
  // CLM-3983: "Nothing matched your search." in place of "1 shown" when only Find official help is left (23 Dec).
  "search": [[3976, 3976], [3981, 3981], [3983, 3983]],
  // The household page's folded layout (22 Dec): fold titles and hints, "Bring your plan", the plain download and
  // restore labels and the yearly re-check's "Due now." Closed: /library/household keeps the unfolded layout and the
  // old labels exactly as before.
  "household-page": [[3931, 3943], [3979, 3980], [3984, 3986]],
  // Today's dashboard: "Agree tonight's phone time" as the first step of This week and Do one thing now, and the
  // Something's happened line. Each opens on its own. Closed: This week lists the plan's steps as before.
  "problem-line": [[3896, 3896]], "times-step": [[3897, 3897]],
  // The singular forms of the approved summary line (CLM-5307): "1 person", "1 device". Closed: as before.
  "plurals": [[3977, 3977]],
  // The short app guides page (/library/platforms). Until every row is approved, members keep the full catalogue.
  "app-guides": [[1, 10, "417"]],
  // "Practise the callback together" (23 Dec) in place of "We practised the callback together". Closed: as before.
  "practise-title": [[3987, 3987]],
  // Restored first-phone answers last only in this tab (23 Dec): the restore preview says so. Closed: as before.
  "restore-answers": [[3988, 3988]],
  // Remove from the map asks first (23 Dec): "Remove <name> from the map? Their done steps and programme progress go too, …" Closed: one press removes, as before.
  "remove-confirm": [[3989, 3989]],
  // With Holidays on, Our phone times lists the holiday time the picture shows (23 Dec): "... and 10 pm on holiday nights". Closed: as before.
  "holiday-times": [[3990, 3990]],
  // Practice check, 25 Dec. The restore preview's saved date, and a note when the copy is older than changes saved here
  // (B03 F4). Closed: no date lines; an older copy still goes through the preview's Replace press.
  "restore-date": [[3992, 3993]],
  // What is worrying your family? (journeys.ts). Each opens on its own. Closed: the page reads as before.
  // 999 for threats of violence beside the 101 line (A18 F8, emergency wording).
  "worries-999": [[3994, 3994]],
  // Lost phone or tablet: ask the bank to freeze the cards on it (A18 F9).
  "worries-bank": [[3995, 3995]],
  // Report Harmful Content: a parent can fill in the form for a child under 13 (A19 F2, child-safety wording).
  "worries-rhc": [[3996, 3996]],
  // Astra A08 J06-2 (26 Dec): saved choices changed after the preview opened, so Replace asks again. Closed: the preview closes.
  "restore-recheck": [[3997, 3997]],
  // Astra A08 J06-3 (26 Dec): a restore kept this device's first-phone answers, and says so. Closed: the earlier line.
  "restore-kept": [[3998, 3998]]};
/** Groups that share one register owner. Every row of that owner must sit in exactly one of them. */
const OWNER = {"w3-carer": "w3-homes", "w3-two-homes": "w3-homes", "w3-due": "w3-learn", "w3-lesson": "w3-learn", "w3-look-closer": "w3-learn"};
// Groups whose features hold or show data the notice describes: each opens only with the notice, never before it.
// The notice opens with the first of them, not on its own, so neither the notice nor a feature can appear first.
const NEEDS_NOTICE = ["w3-birthday", "w3-school", "w3-carer", "w3-two-homes", "w3-due", "w3-lesson", "w3-look-closer"];
// Groups that show another group's words: each opens only once that group is open too. Search lists the menu's own
// pages under the menu's names (index-source.ts, menuPages), so it never opens before the menu.
const NEEDS = {"search": ["menu"]};

const idsOf = (runs) => runs.flatMap(([start, end, pr]) => Array.from({ length: end - start + 1 }, (_, i) =>
  "CLM-" + (pr ? pr + "-" + String(start + i).padStart(3, "0") : start + i)));

export function dashboardApprovals(claims = register.claims, today = new Date().toISOString().slice(0, 10)) {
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
  const complete_ = Object.entries(ranges).filter(complete).map(([group]) => group);
  const done = complete_.filter((group) => (NEEDS[group] ?? []).every((need) => complete_.includes(need)));
  // Each wave 3 group stays behind the notice: one missing notice approval keeps every one of them closed. Each
  // otherwise opens on its own, and the notice opens with whichever is first.
  const notice = done.includes("notice") && done.some(group => NEEDS_NOTICE.includes(group));
  return done.filter(group => group === "notice" ? notice : notice || !NEEDS_NOTICE.includes(group)).join(",");
}
