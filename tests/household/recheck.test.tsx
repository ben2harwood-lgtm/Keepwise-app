import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { markDone, startMap, updatePerson } from "../../lib/household/state";

it("shows the previous date and reason in the week and whole plan without attributing a shared mark", () => {
  const day = "2026-12-07";
  let map = startMap({ adults: [], children: ["11-12"], older: [] }, day);
  map = updatePerson(map, "p1", { checksWith: "outside" });
  map = updatePerson(map, "p2", { ai: ["chatgpt"], checksWith: "p1" });
  map = markDone(map, "ai:p2", 1, day);
  map = updatePerson(map, "p2", { ai: ["chatgpt", "gemini"] });
  const home = <MapHome map={map} today="2026-12-09" justMade={false} save={vi.fn()} clear={vi.fn()} />;
  const html = renderToStaticMarkup(home);
  expect(html.match(/Why we&#x27;re asking again/g)).toHaveLength(2);
  expect(html.match(/An AI tool was added/g)).toHaveLength(2);
  expect(html.match(/Last marked complete by you on 7 December 2026/g)).toHaveLength(2);

  const shared = renderToStaticMarkup(<ViewerProvider viewer={null} flags={{ shared: true, syncOn: true, corrections: false }}>
    {home}
  </ViewerProvider>);
  expect(shared).toContain("Last marked complete on 7 December 2026");
  expect(shared).not.toContain("Last marked complete by you");
});
