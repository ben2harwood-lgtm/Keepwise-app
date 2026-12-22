import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import TrustPage from "../../app/trust/page";
import PeoplePage from "../../app/trust/people/page";
import ReportPage from "../../app/trust/report/page";
import { claims } from "../../lib/trust/claims-slim.generated.json";

const render = () => renderToStaticMarkup(<TrustPage />);

it("keeps outside review status on its approved page without broader claims elsewhere", () => {
  const pages = [renderToStaticMarkup(<PeoplePage />), renderToStaticMarkup(<ReportPage />)];
  for (const html of pages) {
    expect(html).not.toMatch(/no outside (advisers|security test|specialist)/i);
    expect(html).toContain('href="/trust#q-who"');
  }
});

for (const id of ["CLM-009", "CLM-011"]) {
  const claim = claims.find(c => c.id === id)!;
  it.each([
    { status: "pending-ben" },
    { status: "withdrawn" },
    { approvedBy: "" },
    { approvedOn: "" },
    { approvedOn: "2026-02-30" },
    { approvedOn: "2999-01-01" },
    { endsOn: "2026-01-01" },
    { complete: false },
    { wording: "Different wording." },
    { surfaces: ["/elsewhere"] },
    { sources: ["another/page.tsx"] },
  ])(`withholds ${id} on /trust when the record changes to %j`, change => {
    const index = claims.indexOf(claim);
    expect(render()).toContain(claim.wording);
    try {
      claims[index] = Object.assign({}, claim, change);
      const html = render();
      expect(html).not.toContain(claim.wording);
      expect(html).not.toContain(claims[index].wording);
      expect(html).toContain('href="/trust/corrections"');
      if (id === "CLM-011") expect(html).not.toContain("When one does");
    } finally {
      claims[index] = claim;
    }
  });
}
