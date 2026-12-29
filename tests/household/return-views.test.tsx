import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ActionState, CompleteButton } from "../../components/household/ActionState";
import { MapHome } from "../../components/household/MapHome";
import { RelativeView } from "../../components/household/RelativeView";
import { ViewerProvider } from "../../components/household/viewer";
import styles from "../../components/household/household.module.css";
import { buildPlan } from "../../lib/household/plan";
import { markDone, replacePhone, setLater, setOwner, startMap, updatePerson, type HouseholdMap, type Link, type PersonId } from "../../lib/household/state";

const today = "2026-12-12";
const day = "2026-12-11";
const family = startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, day);
const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");
const plan = (map: HouseholdMap, viewer: PersonId | null = null, shared = false) => renderToStaticMarkup(
  <ViewerProvider viewer={viewer} flags={{ syncOn: shared, shared, corrections: false }}>
    <MapHome map={map} today={today} justMade={false} save={() => true} clear={() => {}} />
  </ViewerProvider>
);

describe("bedtime step with household-wide times (group times)", () => {
  it("links the unanswered school-night time to Routines, with the row's own words, and stops once the time is set", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    try {
      const phone = updatePerson(family, "p3", { devices: ["iphone"], charge: "kitchen" });
      const html = plan(phone).split('id="whole-plan"')[1];
      expect(html).toContain('<a href="#routines">Phone away on school nights</a> · Not answered yet');
      const set = plan({ ...phone, times: { ...phone.times, school: "20:30" } } as HouseholdMap).split('id="whole-plan"')[1];
      expect(set).not.toContain('href="#routines">Phone away on school nights');
    } finally { vi.unstubAllEnvs(); }
  });
});

describe("return state words", () => {
  it("prints the bedtime rule with the current phone's check, even in a closed group", () => {
    const whole = (home: HouseholdMap) => text(plan(home).split('id="whole-plan"')[1]);
    const phone = updatePerson(family, "p3", { devices: ["iphone"], charge: "not-decided" });
    expect(whole(phone)).toContain("Phone away on school nights · Not answered yet");
    // overnight-place closed: nothing about the place, never the charging words (Astra R39 J01-3, R40 J01-10).
    expect(whole(phone)).not.toMatch(/charging|Where the phone stays overnight/i);
    const map = updatePerson(phone, "p3", { charge: "kitchen", away: "20:30" });
    const rule = "Phone away on school nights · 20:30";
    const open = whole(map);
    expect(open).toContain(rule);
    expect(open).toContain("Bedtime schedule still to check");
    expect(open).toContain("I checked the bedtime schedule on the phone");
    expect(open).toContain("I can't check it now");
    expect(open).not.toMatch(/\b(safe|protected|guarantee)\b/i);
    expect(whole(setLater(map, "bedtime:p3", "2026-12-19"))).toContain("Bedtime schedule still to check");
    const action = buildPlan(map, day).actions.find(a => a.key === "bedtime:p3")!;
    let done = map;
    const button = CompleteButton({ map, action, today: day, save: next => { done = next; } });
    expect(button?.props.children).toBe("I checked the bedtime schedule on the phone");
    button!.props.onClick();
    expect(done.marks).toEqual({ "bedtime:p3": day + "/1" });
    expect(whole(done)).toContain(rule);
    expect(whole(done)).toContain("Bedtime schedule checked on 11 December 2026");
    const swapped = whole(replacePhone(done, "p3", "android-phone", today));
    expect(swapped).toContain(rule);
    expect(swapped).toContain("Bedtime schedule still to check");
    expect(swapped).not.toContain("Bedtime schedule checked on");
    expect(swapped).toContain("You changed this phone on 12 December 2026. Check it again on the new one.");
  });

  it("never names any adult as the one who marked it done (Astra roll-96 Q06 J01-4, roll-109 Q02 J01-3)", () => {
    const unowned = markDone(family, "codeword", 1, day);
    // Not even you on a local plan: its marks may have been kept from sharing or restored from a download.
    expect(plan(unowned)).toContain("Marked complete");
    expect(plan(unowned)).not.toMatch(/Marked complete by/);
    expect(plan(unowned, "p2", true)).toContain("Marked complete on the shared plan");
    expect(plan(unowned, "p2", true)).not.toContain("Marked complete by you");
    // Assigned to the partner: in this browser alone, only its own adult can have pressed it; on a shared plan, anyone.
    const owned = setOwner(unowned, "codeword", "p2", day);
    expect(plan(owned)).not.toMatch(/Marked complete by/);
    for (const viewer of ["p2", "p4"] as const) {
      expect(plan(owned, viewer, true)).toContain("Marked complete on the shared plan");
      expect(plan(owned, viewer, true)).not.toMatch(/Marked complete by/);
    }
  });

  it("keeps the summary, unknowns and all states in the page even before a group is expanded", () => {
    let map = updatePerson(family, "p3", { devices: ["iphone"] });
    map = markDone(markDone(map, "phone:p3", 1, day), "pact:p3", 1, day);
    map = setLater(map, "firsthour", "2026-12-19");
    const before = buildPlan(map, today);
    expect(text(plan(map))).toContain(`2 of ${before.total} done`);
    const html = plan(replacePhone(map, "p3", "android-phone", today));
    expect(text(html)).toContain(`1 of ${before.total} done`);
    expect(text(html)).toContain("Main account: Not answered yet");
    expect(text(html)).toContain("Recovery: Not answered yet");
    expect(text(html)).toContain("Checks with: Not answered yet");
    const whole = text(html.split('id="whole-plan"')[1]);
    expect(whole).toContain("Still to checkWhy we're asking again You changed this phone on 12 December 2026. Check it again on the new one.");
    expect(whole).toMatch(/Set aside for now.*back on 19 December 2026.*Still to check/);
    expect(whole).toContain("Marked complete");
    for (const card of html.match(/<article.*?<\/article>/g)!) expect(card).toContain("Still to check");
  });

  it("explains both elapsed time and corrections, including a withdrawal alongside a swap", () => {
    const due = markDone(family, "codeword", 1, "2026-06-12");
    expect(text(plan(due))).toContain("Why we're asking again It has been 6 months");
    const child = updatePerson(family, "p3", { devices: ["iphone"] });
    const map = replacePhone(markDone(child, "phone:p3", 1, day), "p3", "iphone", today);
    const correction = {
      id: "COR-001", title: "Phone", page: "/library/first-phone",
      what: "The menu moved.", why: "Changed menu", reportedOn: today, confirmedOn: today, fixedOn: today,
    };
    function reason(planMap: HouseholdMap, change: "corrected" | "withdrawn") {
      const action = buildPlan(planMap, today, undefined, [{ ...correction, action: change }]).actions.find(a => a.key === "phone:p3")!;
      return text(renderToStaticMarkup(<ActionState map={planMap} action={action} today={today} />));
    }
    const corrected = reason(markDone(child, "phone:p3", 1, day), "corrected");
    expect(corrected).toContain("Why we're asking again");
    expect(corrected).toContain("we corrected the guide (12 December 2026): The menu moved.");
    const words = reason(map, "withdrawn");
    expect(words).toContain("Why we're asking again");
    expect(words).toContain("Check it again on the new one.");
    expect(words).toContain("we withdrew the guide (12 December 2026): The menu moved. Don’t follow the old guide.");
  });

  it("shows the callback instruction before and after practice, with no fields or extra account", () => {
    const relative = (map: HouseholdMap) => renderToStaticMarkup(<RelativeView map={map} person={map.people[3]} today={today}
      practice={buildPlan(map, today).actions.find(a => a.key === "practised:p4")!} save={() => true} onClose={() => {}} />);
    const before = relative(family);
    expect(before).toContain("We practised together");
    expect(before).not.toMatch(/<input|<textarea|<select|Practised together on/);
    const after = relative(markDone(family, "practised:p4", 1, day));
    for (const html of [before, after]) expect(html).toContain("Call back on a number you already know.");
    expect(after).toContain("Practised together on 11 December 2026");
    expect(after).not.toContain("We practised together");
  });

  it("keeps the checks-with words on screen and leaves a blank write-in line on paper", () => {
    const line = (checksWith: Link) => {
      const map = updatePerson(family, "p4", { checksWith });
      const html = renderToStaticMarkup(<RelativeView map={map} person={map.people[3]} today={today}
        practice={buildPlan(map, today).actions.find(a => a.key === "practised:p4")!} save={() => true} onClose={() => {}} />);
      return html.match(/<dt>I check with<\/dt><dd>(.*?)<\/dd>/)![1];
    };
    const hidden = '<span class="visually-hidden">Write a name and number here</span>';
    // Screen shows the words; the span that holds them is hidden in print, so only the bordered line is printed.
    expect(line("unsure")).toBe(`<span class="${styles.noPrint}">Not answered yet</span>${hidden}`);
    expect(line("outside")).toBe(`<span class="${styles.noPrint}">Someone outside the household</span>${hidden}`);
    expect(line("p1")).toBe(hidden);
    const css = readFileSync("components/household/household.module.css", "utf8");
    expect(styles.noPrint).toBeTruthy();
    expect(css).toMatch(/@media print \{\n {2}\.noPrint \{ display: none; \}/);
    // One A4 sheet: tests/household/browser.mjs prints the view and counts the pages.
    expect(css).toContain("@page relative { size: A4;");
  });
});
