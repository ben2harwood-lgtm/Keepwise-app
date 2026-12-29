import React from "react";
import { AdultField } from "../../components/household/AdultField";
import { deletionEmailGoes } from "../../lib/billing/deletion-email";
import { ukDay } from "../../lib/billing/membership-account";

export function ScheduledDeletion({ due, adult }: { due: string; adult: string }) {
  return <section>
    <p role="status">Account deletion is scheduled for the first deletion run after your membership ends on {ukDay(due)}. {deletionEmailGoes()
      ? "We will wait for billing to finish. We normally email you once when the deletion is done." : "We will wait for billing to finish. We do not send a deletion email."}</p>
    <form action="/auth/delete-account" method="post"><AdultField id={adult} />
      <p>You can cancel deletion until it runs. This does not restart renewal.</p>
      <button className="button button-secondary" name="confirm" value="unqueue" type="submit">Cancel scheduled deletion</button>
    </form>
  </section>;
}
