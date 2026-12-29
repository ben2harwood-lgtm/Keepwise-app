import { readFileSync } from "node:fs";
import { canApprove, claimHoldsPlace, inDate } from "../trust/approver.mjs";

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
  // Astra B04 (26 Dec): the brief's safety, privacy and print lines moved to carer-safety, the two-homes heading and
  // handover lines to two-homes-safety; the rows they replace are withdrawn and left out of these runs.
  "w3-carer": [[7401, 7402], [7404, 7404], [7413, 7413], [7427, 7427], [3982, 3982], [7432, 7432]],
  "w3-two-homes": [[7420, 7425], [7429, 7431]],
  // Owner w3-learn: what's due this week, the suggested next lesson, and Look closer (the academy's practice rounds).
  // CLM-7601 ("nothing comes back" line) was withdrawn on 22 Dec: the list now hides when nothing is due.
  // Astra B01 J01-12 and B04 J04-16 to 19 (26 Dec): w3-due shows its calendar lines from calendar-words (CLM-7602 and
  // 7603 stay, for the closed branch and the shared calendar button); four lesson reasons moved to lesson-words, and
  // CLM-7604, 7605, 7606 and 7608 are withdrawn.
  "w3-due": [[7600, 7600], [7602, 7603]], "w3-lesson": [[7607, 7607]], "w3-look-closer": [[7609, 7616]],
  // The privacy notice's member-tools lines (21 Dec).
  "notice": [[7820, 7822], [7824, 7824]],
  // What every approved adult sees about each child once sharing opens. Sharing is held off in this build
  // (lib/sync/switch.ts); the sharing pull request adds the sharing screens' lines to this group.
  "sharing-details": [[7823, 7823]],
  // Safari's seven-day rule: the restore and backup notes, and the privacy notice's lines on it and its cookie (22 Dec).
  // One group, so the cookie is never set before the notice describes it.
  // 28 Dec: the notes' own lines (CLM-3877 to 3884) are withdrawn for plan-reminders' (Astra A08 J06-7, J06-9, J06-11 to
  // J06-13); the two privacy notice lines stay for the privacy owner. Plan reminders no longer open with this group.
  "storage": [[3885, 3886]], // CLM-3887 withdrawn 26 Dec (Astra A08 J06-2): Replace asks again in every case (restore-recheck).
  // The relative's large-type view (emergency and fraud advice): the whole view opens only with every line (22 Dec).
  // 28 Dec: CLM-3635 and CLM-3648 withdrawn (Astra's landline check, SAME-FAULT-landline.md); CLM-422-960 and 961 replace them.
  "relative": [[3636, 3647], [3649, 3649], [960, 961, "422"]],
  // The fuller family check-in once a year, and its ticks. Newer ids carry the pull request's number: [first, last, number].
  "yearly-check-in": [[1, 9, 416], [1, 18, 437]],
  // The member side menu (22 Dec). Closed: members see the library exactly as before (app/library/layout.tsx).
  "menu": [[3956, 3959], [3978, 3978], [950, 951, "422"]],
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
  "practise-title": [[301, 301, "422"]], // CLM-3987 withdrawn 26 Dec (Astra B07 J02-1).
  // Restored first-phone answers last only in this tab (23 Dec): the restore preview says so. Closed: as before.
  "restore-answers": [[3988, 3988]],
  // Remove from the map asks first (23 Dec): "Remove <name> from the map? Their done steps and programme progress go too, …" Closed: one press removes, as before.
  "remove-confirm": [[302, 302, "422"]], // CLM-3989 withdrawn 26 Dec (Astra B07 J02-2).
  // With Holidays on, Our phone times lists the holiday time the picture shows (23 Dec): "... and 10 pm on holiday nights". Closed: as before.
  "holiday-times": [[3990, 3990]],
  // Practice check, 25 Dec. The restore preview's saved date, and a note when the copy is older than changes saved here
  // (B03 F4). Closed: no date lines; an older copy still goes through the preview's Replace press.
  "restore-date": [[3992, 3992], [303, 303, "422"]], // CLM-3993 withdrawn 26 Dec (Astra B07 J02-3).
  // What is worrying your family? (family-worries/words.ts): every urgent line rewritten after the outside check of
  // 26 December. Closed: only lines that passed it, and the links to official help. Replaces worries-999, -bank and -rhc.
  // 28 Dec: CLM-422-962, the landline line (shared words items 5 and 19), in place of the scam card's signed words.
  "worries-help": [[18, 48, "415"], [90, 96, "415"], [100, 105, "415"], [962, 962, "422"]],
  // Astra A08 J06-2 (26 Dec): saved choices changed after the preview opened, so Replace asks again. Closed: the preview closes.
  "restore-recheck": [[3997, 3997]],
  // Astra A08 J06-3 (26 Dec): a restore kept this device's first-phone answers, and says so. Closed: the earlier line.
  "restore-kept": [[3998, 3998], [410, 410, "424"]], // CLM-424-410: the preview says kept steps stay (Astra H07 J01-2).
  // Astra's 26 Dec answers (B01, B03, B04). Each closed group keeps the page as before.
  // The 999 line first in the library's emergency band (B01 J01-2). Closed: the earlier band. The 999 line itself is
  // Ben's signed /emergency line (CLM-324-001), so only the link's row is new; CLM-422-304 was never used.
  "library-999": [[305, 305, "422"]],
  // What's due this week: what the calendar file shows and who may see it (B01 J01-12, J01-13). w3-due needs it.
  "calendar-words": [[306, 308, "422"]],
  // Clear everything always lists Something's happened records, so the dialog never shows whether any exist (B03 J03-10).
  "clear-words": [[309, 309, "422"]],
  // The restore preview says when a file without a household map would remove the one saved here (B03 J03-5).
  "restore-no-map": [[310, 310, "422"]],
  // Clear says it clears KeepWise choices only, not browsing history or downloads (Astra R58 J01-2).
  "clear-scope": [[467, 468, "422"]],
  // The search box's privacy line: the browser or keyboard may process what is typed (Astra R59 J01-4).
  "typing-privacy": [[469, 469, "422"]],
  // The carer brief: 999 first, unexpected calls, a child who tells you something, pictures, contacts and printing
  // (B04 J04-1 to J04-13, emergency wording). w3-carer and w3-two-homes need it.
  // CLM-422-317 was never used: "If you already have it, …" is Ben's signed line (CLM-324-005).
  // Astra B46, B47 (joined 27 Dec): CLM-422-255 (Childline for a carer under 19) and 258 (who goes on the sheet, and the
  // Emergency heading). CLM-422-311, Astra's 999 line with seriously hurt or ill, leads the brief.
  // Astra R40 J01-15 (28 Dec): CLM-422-406, the heading when no child is ticked for tonight.
  "carer-safety": [[311, 316, "422"], [318, 325, "422"], [255, 255, "422"], [258, 258, "422"], [406, 406, "422"]],
  // The shared rules for both homes as rules to discuss, shared only without risk (B04 J04-9). w3-two-homes needs it.
  "two-homes-safety": [[326, 329, "422"]],
  // Suggested next lesson reasons that claim no more than the match, and the courses page's tool line (B04 J04-16 to 19).
  "lesson-words": [[330, 334, "422"]],
  // The household plan's scam, landline and recovery lines (Astra B37, B38, 26 Dec): no codes once someone is asked, Ben's
  // landline line above the bank's number and 159, recovery without removing a method first. Closed: the plan as before.
  // Astra R39 J01-1 and R40 J01-12, J01-14 (28 Dec): CLM-422-401 to 405, the shared abuse question, the corrected
  // recovery paths and reason, and the broadband filter line. Closed, the unsafe old steps never show (R40 J01-11).
  // 28 Dec: CLM-422-964, the landline and bank lines (shared words items 5 and 19), in place of Ben's signed CLM-3635 and 8309.
  "plan-safety": [[351, 360, "422"], [401, 405, "422"], [964, 964, "422"]],
  // Where the phone stays overnight, not where it charges (London Fire Brigade; Astra J02-41 via the review thread, 27 Dec).
  // Astra R40 J01-10 (28 Dec): CLM-422-407, 408, the programmes' two overnight lines.
  "overnight-place": [[361, 361, "422"], [407, 408, "422"]],
  // Astra Q17 (28 Dec). Each opens on its own; closed, each page shows less, never something untrue.
  // J01-8: Ben's signed landline line before every programme callback. Closed: no callback instruction shows.
  "programme-landline": [[475, 475, "422"]],
  // J01-11: the travel programme's Northern Ireland number for Tesco Mobile and giffgaff (shared words item 4).
  "travel-ni": [[476, 476, "422"]],
  // Roll-44 Q06 J01-6: the travel programme's "new number" line calls a trusted number only for a message, never a call
  // that may still hold the landline. Closed: the warning alone, with no instruction to call (CLM-422-509).
  "travel-message": [[507, 507, "422"]],
  // J01-6: Clear everything says when it kept Something's happened records it hadn't listed. Closed: the existing line.
  "clear-kept": [[477, 477, "422"]],
  // Q17 J01-3: a clear that stops because something was saved after its dialog opened. Closed: "Nothing was changed."
  "clear-changed": [[108, 108, "400"]],
  // Q17 J01-1: a browser without Web Locks never replaces saved choices. Closed: the existing "Could not restore" line.
  "restore-old-browser": [[107, 107, "400"]],
  // Plan reminders, full version (Astra A08 J06-4 to J06-13, 28 Dec): the opt-in choice, its result lines, Clear
  // everything's line and the notes. Opens nothing by itself: the switch (lib/household/reminders-switch.ts) is off.
  "plan-reminders": [[980, 999, "422"], [1, 5, "424"]],
  // Rehearsal 2 (B3 item 3, 28 Dec): the household sheet's intro line on the seven worksheet tools (components/MemberTool.tsx)
  // says "Your wording" instead of "Draft wording". One group for all seven, so every tool changes together. Closed: as before.
  "tool-sheet": [[187, 187, "424"]],
  // Astra final-29-dec F061 (CLM-9868): Clear everything says it couldn't check for Something's happened records when
  // storage can't be read, instead of saying they remain. Closed: the existing line.
  "clear-unknown": [[452, 452, "424"]]};
/** Groups that share one register owner. Every row of that owner must sit in exactly one of them. */
const OWNER = {"w3-carer": "w3-homes", "w3-two-homes": "w3-homes", "w3-due": "w3-learn", "w3-lesson": "w3-learn", "w3-look-closer": "w3-learn"};
// Groups whose features hold or show data the notice describes: each opens only with the notice, never before it.
// The notice opens on its own once its rows are approved: sign-in already describes household tools that are open.
const NEEDS_NOTICE = ["w3-birthday", "w3-school", "w3-carer", "w3-two-homes", "w3-due", "w3-lesson", "w3-look-closer"];
// Groups that show another group's words: each opens only once that group is open too. Search lists the menu's own
// pages under the menu's names (index-source.ts, menuPages), so it never opens before the menu.
// Search needs the dashboard too, which holds its row, so the menu never offers a place that isn't there (Astra B05 J05-17).
// The carer brief never opens without its safety lines (carer-safety); the two-homes view shows the brief's print line
// and needs its own (Astra B04, B05 J05-8). The due list needs its calendar lines, and the lesson card its reasons.
const NEEDS = {"plan-reminders": ["storage"], "search": ["menu", "dashboard"], "w3-carer": ["carer-safety"], "w3-two-homes": ["w3-carer", "carer-safety", "two-homes-safety"],
  "w3-due": ["calendar-words"], "w3-lesson": ["lesson-words"]};
// Groups that show rows of another owner: each opens only once those rows are approved too (Astra B05 J05-9). The
// search row shows library search's status lines and its Find official help result (features/library-search).
const EXTERNAL = {"search": ["CLM-3770", "CLM-6050", "CLM-6051", "CLM-6052"]};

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
    return rows.every((c, i) => c.id === ids[i] && !claimHoldsPlace(c) && c.status === "approved" &&
      canApprove(c.approvedBy) && dated(c.approvedOn) && inDate(c, today) &&
      c.editor?.trim() && dated(c.editedOn) && c.approvedOn >= c.editedOn &&
      c.sources.length && c.sources.every(file => {
        const source = readFileSync(new URL(file, root), "utf8");
        return [c.wording, ...(c.fixedParts ?? [])].every(text => source.includes(text));
      }));
  };
  const signed = (c) => c?.status === "approved" && !claimHoldsPlace(c) && canApprove(c.approvedBy) && dated(c.approvedOn) && inDate(c, today);
  const external = (group) => (EXTERNAL[group] ?? []).every((id) => signed(claims.find((c) => c.id === id)));
  const complete_ = Object.entries(ranges).filter(complete).map(([group]) => group).filter(external);
  const done = complete_.filter((group) => (NEEDS[group] ?? []).every((need) => complete_.includes(need)));
  // Each wave 3 group stays behind the notice: one missing notice approval keeps every one of them closed.
  const notice = done.includes("notice");
  return done.filter(group => notice || !NEEDS_NOTICE.includes(group)).join(",");
}
