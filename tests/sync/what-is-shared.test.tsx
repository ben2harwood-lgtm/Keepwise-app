import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { WhatIsShared } from "../../components/sync/SharingApp";
import { portableMap, type Person, type StoredMap } from "../../lib/household/state";

/** Every field about a person, and the words that tell adults others will see it. Null: never sent, or says nothing about them. */
const TOLD: Record<keyof Person, string | null> = {
  id: null, k: null, trusted: null, routine: null,
  role: "Everyone on the map by role", relation: "Everyone on the map by role", ageBand: "age band", devices: "what devices", apps: "apps and AI tools", ai: "apps and AI tools", account: "main account type",
  bandOn: "when you last confirmed their age band", swapped: "when it was last replaced", charge: "where their phone stays overnight", away: "phone times",
  schoolAi: "the school’s AI and device rules", schoolHome: "the school’s AI and device rules", spend: "spending rules", homes: "whether they live across two homes",
  recovery: "Who can get each person back into their accounts", checksWith: "who each person checks with",
};

it("describes every field about a person that is sent, so a new one can't go unseen", async () => {
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "times");
  const html = renderToStaticMarkup(<WhatIsShared />);
  for (const words of Object.values(TOLD)) if (words) expect(html).toContain(words);
  const sent = portableMap({ version: 1, madeOn: "2026-12-28", shared: [], checkIns: [], people: [{ id: "p1", role: "child", trusted: [], routine: {}, devices: [], apps: [], ai: [], account: "unsure", recovery: "unsure", checksWith: "unsure" } as unknown as Person] } as StoredMap);
  expect(Object.keys(sent.people[0])).not.toContain("trusted");
  expect(Object.keys(sent.people[0])).not.toContain("routine");
});

it("tells adults everything the other adults will see before anything is sent", () => {
  const html = renderToStaticMarkup(<WhatIsShared />);
  for (const line of [
    "a partly hidden email, a short code for the browser, whether it is approved or still waiting, and the date they joined or asked",
    "through your membership, they can see the date it covers them until",
    "Adults approved later will see all of this too, including about you, even if someone else approves them",
  ]) expect(html).toContain(line);
});
