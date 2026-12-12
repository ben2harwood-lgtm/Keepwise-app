/** The Sharing page's "Which one is you on the map?" (Astra / Codex, PR 76). */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ViewerChoice } from "../../components/sync/SharingApp";
import { OUTSIDE_VIEWER, startMap } from "../../lib/household/state";

const map = startMap({ adults: ["partner"], children: [], older: [] }, "2026-12-09");
const base = { kind: "synced" as const, household: "h1", members: [], hasRecovery: false, notices: [], viewer: null, viewerChosen: false,
  map, device: "d1", checkedAt: "2026-12-11T00:00:00Z" };

describe("choosing which person you are on the Sharing page", () => {
  it("a browser whose plan hasn't come in yet is sent to the household page, with nothing to choose that would fail", () => {
    const html = renderToStaticMarkup(<ViewerChoice status={{ ...base, planHere: false }} busy={false} onChoose={vi.fn()} />);
    expect(html).toContain('href="/library/household"');
    expect(html).not.toContain("<select");
  });
  it("once the plan is here: the maker, each adult, and 'I'm not on this map'", () => {
    const html = renderToStaticMarkup(<ViewerChoice status={{ ...base, planHere: true }} busy={false} onChoose={vi.fn()} />);
    expect(html).toContain("<select");
    expect(html).toContain("I’m not on this map");
    expect(html).toContain("Choose…");
  });
  it("a chosen person no longer on the map asks again; 'not on this map' stands", () => {
    const gone = renderToStaticMarkup(<ViewerChoice status={{ ...base, viewerChosen: true, viewer: "p9" as never }} busy={false} onChoose={vi.fn()} />);
    expect(gone).toContain("no longer on the household map");
    const outside = renderToStaticMarkup(<ViewerChoice status={{ ...base, viewerChosen: true, viewer: OUTSIDE_VIEWER }} busy={false} onChoose={vi.fn()} />);
    expect(outside).not.toContain("no longer on the household map");
    expect(outside).toMatch(/<option value="outside" selected="">/);
  });
});
