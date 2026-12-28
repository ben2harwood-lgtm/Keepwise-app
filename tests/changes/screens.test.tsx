import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { FamilyChanges, FamilyChangesGlance } from "../../components/changes/FamilyChanges";
import { COPY } from "../../lib/changes/copy";
import type { FamilyChange } from "../../lib/changes/types";
import { startMap, type HouseholdMap } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import * as member from "../../lib/member/browser";
import { getMemberSchema } from "../../lib/member/content";
import { emptyMember } from "../../lib/member/state";
import * as sharing from "../../lib/sync/viewer";

const day = "2026-12-22";
const change = (id: string, affects: FamilyChange["affects"], more: Partial<FamilyChange> = {}): FamilyChange => ({
  id, kind: "app", state: "changed", date: "2026-12-01", title: `Title ${id}`, changed: "It changed.", means: "It matters.", todo: "Look together.",
  affects, sources: [{ title: "Official page", url: "https://example.org/a", checkedOn: day }], reviewBy: "2099-01-01", rechecking: false, ...more,
});
const roblox = change("CHG-901", { who: "children", uses: ["app:roblox"] }, { link: { href: "/guides/roblox-chat-and-spending", label: "Open the guide" } });
const twitch = change("CHG-902", { who: "children", uses: ["app:twitch"] });

function family() {
  const map = startMap({ adults: [], children: ["11-12"], older: [] }, "2026-12-01");
  map.people[1].apps = ["roblox"];
  return map;
}
function render(Screen: typeof FamilyChanges | typeof FamilyChangesGlance, map: HouseholdMap | null, { done = [] as string[], notForUs = [] as string[], ready = true, readError = false, unknown = false, loaded = true, changes = [roblox, twitch] } = {}) {
  const slices = { ...storeHousehold({}, map), ...(done.length + notForUs.length ? { "family-updates": { version: 1, done, notForUs } } : {}) };
  vi.spyOn(member, "useMember").mockReturnValue({
    state: { ...emptyMember(), version: 2, slices } as never, ready, readError, message: "", update: vi.fn(),
  });
  vi.spyOn(sharing, "useSharingHere").mockReturnValue({ shared: false, viewer: null, loaded, unknown });
  return renderToStaticMarkup(createElement(Screen as typeof FamilyChanges, { changes, baseSchema: getMemberSchema(), sharingEnabled: false }, Screen === FamilyChanges && "Older content"));
}
afterEach(() => vi.restoreAllMocks());

it("puts the family's own changes first, says why, and keeps the rest", () => {
  const html = render(FamilyChanges, family());
  // Said only once someone opens it, so an open page doesn't announce which child uses what.
  expect(html).toMatch(new RegExp(`<details[^>]*><summary>${COPY.why}</summary><p>Your child \\(Roblox\\)</p></details>`));
  expect(html.indexOf("Title CHG-901")).toBeLessThan(html.indexOf(COPY.others));
  expect(html.indexOf("Title CHG-902")).toBeGreaterThan(html.indexOf(COPY.others));
});

it("shows every change when there is no map or it can't be read", () => {
  for (const html of [render(FamilyChanges, null), render(FamilyChanges, family(), { readError: true })]) {
    expect(html).toContain("Title CHG-901");
    expect(html).toContain("Title CHG-902");
    expect(html).not.toContain(COPY.why);
  }
  expect(render(FamilyChanges, family(), { readError: true })).not.toContain(COPY.notForUs);
});

it("shows the full list when the sharing record can't be read", () => {
  const html = render(FamilyChanges, family(), { unknown: true });
  expect(html).toContain("Title CHG-902");
  expect(html).toContain(COPY.unmatched);
  // We don't know whose household this is, so nothing can be answered.
  expect(html).not.toContain("aria-pressed");
});

it("shows no household detail before the browser has been read", () => {
  const html = render(FamilyChanges, family(), { ready: false });
  expect(html).toContain(COPY.checking);
  expect(html).not.toContain("Your child");
});

it("puts no saved answer in the markup unless we know whose household this is", () => {
  expect(render(FamilyChanges, family(), { done: ["CHG-901"] })).toContain('data-answer="done"');
  for (const more of [{ unknown: true }, { loaded: false }, { ready: false }, { readError: true }]) {
    expect(render(FamilyChanges, family(), { done: ["CHG-901"], ...more })).not.toMatch(/data-answer|Your child|aria-pressed/);
  }
});

it("folds the page's older content for a family with a map, and leaves it open for everyone else", () => {
  const fold = new RegExp(`<details[^>]*><summary>${COPY.guides}</summary>Older content</details>`);
  expect(render(FamilyChanges, family())).toMatch(fold);
  for (const html of [render(FamilyChanges, null), render(FamilyChanges, family(), { readError: true })]) {
    expect(html).toContain("Older content");
    expect(html).not.toContain(COPY.guides);
  }
});

it("shows which answer was given", () => {
  const html = render(FamilyChanges, family(), { done: ["CHG-901"] });
  expect(html).toMatch(new RegExp(`aria-pressed="true"[^>]*>${COPY.done}<`));
  expect(html).not.toMatch(new RegExp(`aria-pressed="true"[^>]*>${COPY.notForUs}<`));
});

it("stays off the dashboard on the day the household is set up", () => {
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  expect(render(FamilyChangesGlance, { ...family(), madeOn: today })).toBe("");
});

it("holds back advice that is being checked again, but not its official pages", () => {
  const html = render(FamilyChanges, family(), { changes: [{ ...roblox, rechecking: true }] });
  expect(html).toContain("Title CHG-901");
  expect(html).toContain(COPY.rechecking);
  expect(html).toContain("https://example.org/a");
  for (const gone of ["It changed.", "Look together.", "Open the guide", "aria-pressed"]) expect(html).not.toContain(gone);
});

it("stops showing a change after its last day, in a page left open", () => {
  const old = [{ ...roblox, reviewBy: "2020-01-01" }];
  expect(render(FamilyChanges, family(), { changes: old })).not.toContain("Title CHG-901");
  expect(render(FamilyChangesGlance, family(), { changes: old })).toBe("");
});

it("counts unanswered matches on the dashboard without naming a child, an app or a device", () => {
  const html = render(FamilyChangesGlance, family());
  expect(html).toContain('href="/library/whats-changing"');
  expect(html).toContain(COPY.toCheckOne);
  expect(html).not.toMatch(/CHG-90|child|Roblox/i);
  expect(render(FamilyChangesGlance, family(), { changes: [roblox, { ...roblox, id: "CHG-903" }] })).toContain(`2 ${COPY.toCheck}`);
  expect(render(FamilyChangesGlance, family(), { done: ["CHG-901"] })).toBe("");
  expect(render(FamilyChangesGlance, family(), { notForUs: ["CHG-901"] })).toBe("");
  expect(render(FamilyChangesGlance, family(), { changes: [{ ...roblox, rechecking: true }] })).toBe("");
  expect(render(FamilyChangesGlance, family(), { loaded: false })).toBe("");
  expect(render(FamilyChangesGlance, null)).toBe("");
});
