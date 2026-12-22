import React from "react";
import { claims } from "../lib/trust/claims-slim.generated.json";
import { isOfferedPlan } from "../lib/pricing";

export function MemberExample() {
  const priceId = isOfferedPlan("plus-year") ? "CLM-062" : "CLM-063";
  // The slim register holds approved claims only. A missing term hides the whole cost line rather than half of it.
  const terms = [priceId, "CLM-059", "CLM-066"].map(id => claims.find(c => c.id === id && c.status === "approved")?.wording);
  const allTerms = terms.every(Boolean);

  return (
    <div className="container grid gap-8">
      <h1 className="section-title">Where do our phones go at bedtime?</h1>
      <div className="two-card-grid">
        <section className="card">
          <h2>Free task</h2>
          <p>Agree where the phone charges and how to stop at bedtime. Pick a time and a spot outside the bedrooms that work for adults too.</p>
        </section>
        <section className="card">
          <h2>Fictional member example</h2>
          <p><strong>Completed by the made-up Willow household</strong></p>
          <p>Last night we put all three phones on the kitchen shelf to charge at 9 pm. On Sunday we’ll check together how the first week went.</p>
        </section>
      </div>
      {allTerms && <section data-kw-buy="">
        <h2>Membership cost and renewal</h2>
        <p>{terms.join(" ")}</p>
      </section>}
    </div>
  );
}
