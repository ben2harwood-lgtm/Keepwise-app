import React from "react";
import register from "../../lib/trust/claims-slim.generated.json";
import { RecheckReminderForm } from "./RecheckReminderForm";

const warning = "Anyone who can see a shared calendar could see the guide title and link. Choose a private calendar if you want to keep the topic private.";

// Keep the register and any unapproved wording out of the client bundle.
export function RecheckReminder({ title, path }: { title: string; path: string }) {
  const claim = register.claims.find(c => c.id === "CLM-033");
  const approved = claim?.status === "approved" && claim.wording === warning;
  return <RecheckReminderForm title={title} path={path} warning={approved ? warning : undefined} />;
}
