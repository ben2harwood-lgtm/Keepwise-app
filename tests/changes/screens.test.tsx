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
  affects, sources: [{ title: "Official page", url: "https://example.org/a", checkedOn: day }], rechecking: false, ...more,
});
const roblox = change("CHG-901", { who: "children", uses: ["app:roblox"] }, { link: { href: "/guides/roblox-chat-and-spending", label: "Open the guide" } });
const twitch = change("CHG-902", { who: "children", uses: ["app:twitch"] });

function family() {
  const map = startMap({ adults: [], children: ["11-12"], older: [] }, day);
  map.people[1].apps = ["roblox"];
  return map;
}
function render(Screen: typeof FamilyChanges | typeof FamilyChangesGlance, map: HouseholdMap | null, { read = [] as string[], ready = true, readError = false, unknown = false, changes = [roblox, twitch] } = {}) {
  const slices = { ...storeHousehold({}, map), ...(read.length ? { "family-updates": { version: 1, read } } : {}) };
  vi.spyOn(member, "useMember").mockReturnValue({
    state: { ...emptyMember(), version: 2, slices } as never, ready, readError, message: "", update: vi.fn(),
  });
  vi.spyOn(sharing, "useSharingHere").mockReturnValue({ shared: false, viewer: null, loaded: true, unknown });
  return renderToStaticMarkup(createElement(Screen as typeof FamilyChanges, { changes, baseSchema: getMemberSchema(), sharingEnabled: false }));
}
afterEach(() => vi.restoreAllMocks());

it("puts the family's own changes first, says why, and keeps the rest", () => {
  const html = render(FamilyChanges, family());
  expect(html).toContain("Your child (Roblox)");
  expect(html.indexOf("Title CHG-901")).toBeLessThan(html.indexOf(COPY.others));
  expect(html.indexOf("Title CHG-902")).toBeGreaterThan(html.indexOf(COPY.others));
});

it("shows every change when there is no map or it can't be read", () => {
  for (const html of [render(FamilyChanges, null), render(FamilyChanges, family(), { readError: true })]) {
    expect(html).toContain("Title CHG-901");
    expect(html).toContain("Title CHG-902");
    expect(html).not.toContain(COPY.why);
  }
  expect(render(FamilyChanges, family(), { readError: true })).not.toContain(COPY.markRead);
});

it("shows the full list when the sharing record can't be read", () => {
  const html = render(FamilyChanges, family(), { unknown: true });
  expect(html).toContain("Title CHG-902");
  expect(html).toContain(COPY.unmatched);
});

it("shows no household detail before the browser has been read", () => {
  const html = render(FamilyChanges, family(), { ready: false });
  expect(html).toContain(COPY.checking);
  expect(html).not.toContain("Your child");
});

it("lists only unread matches on the dashboard, and nothing when there are none", () => {
  const html = render(FamilyChangesGlance, family());
  expect(html).toContain('href="/library/whats-changing#chg-901"');
  expect(html).not.toContain("CHG-902");
  expect(render(FamilyChangesGlance, family(), { read: ["CHG-901"] })).toBe("");
  expect(render(FamilyChangesGlance, family(), { changes: [{ ...roblox, rechecking: true }] })).toBe("");
  expect(render(FamilyChangesGlance, null)).toBe("");
});
