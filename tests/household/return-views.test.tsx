import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActionState } from "../../components/household/ActionState";
import { MapHome } from "../../components/household/MapHome";
import { RelativeView } from "../../components/household/RelativeView";
import { ViewerProvider } from "../../components/household/viewer";
import { buildPlan } from "../../lib/household/plan";
import { markDone, replacePhone, setLater, setOwner, startMap, updatePerson, type HouseholdMap, type PersonId } from "../../lib/household/state";

const today = "2026-12-12";
const day = "2026-12-11";
const family = startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, day);
const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");
const plan = (map: HouseholdMap, viewer: PersonId | null = null, shared = false) => renderToStaticMarkup(
  <ViewerProvider viewer={viewer} flags={{ syncOn: shared, shared, corrections: false }}>
    <MapHome map={map} today={today} justMade={false} save={() => true} clear={() => {}} />
  </ViewerProvider>
);

describe("return state words", () => {
  it("names the owner relative to the viewer and never guesses who marked an unowned shared action", () => {
    const unowned = markDone(family, "codeword", 1, day);
    expect(plan(unowned)).toContain("Marked complete by you");
    expect(plan(unowned, "p2", true)).toContain("Marked complete on the shared plan");
    expect(plan(unowned, "p2", true)).not.toContain("Marked complete by you");
    const owned = setOwner(unowned, "codeword", "p2", day);
    expect(plan(owned)).toContain("Marked complete by Partner");
    expect(plan(owned, "p2", true)).toContain("Marked complete by you");
    expect(plan(owned, "p4", true)).toContain("Marked complete by Partner");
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
    expect(whole).toContain("Marked complete by you");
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
    for (const html of [before, after]) expect(html).toContain("Call back using a number you already know.");
    expect(after).toContain("Practised together on 11 December 2026");
    expect(after).not.toContain("We practised together");
  });
});
