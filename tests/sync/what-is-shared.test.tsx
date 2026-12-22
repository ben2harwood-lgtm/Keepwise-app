import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { WhatIsShared } from "../../components/sync/SharingApp";

it("tells adults everything the other adults will see before anything is sent", () => {
  const html = renderToStaticMarkup(<WhatIsShared />);
  for (const line of [
    "a partly hidden email, a short code for the browser, whether it is approved or still waiting, and the date they joined or asked",
    "through your membership, they can see the date it covers them until",
    "Adults approved later will see all of this too, including about you, even if someone else approves them",
  ]) expect(html).toContain(line);
});
