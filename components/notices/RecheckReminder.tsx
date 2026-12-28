import React from "react";
import register from "../../lib/trust/claims-slim.generated.json";
import { RecheckReminderForm } from "./RecheckReminderForm";

const warning = "Anyone who can see a shared calendar could see the guide title and link. Choose a private calendar if you want to keep the topic private.";
const done = "Calendar file prepared. Your downloads may sync to other devices. Check who can see your calendar before opening or importing the file to add the date.";

// Keep the register and any unapproved wording out of the client bundle.
export function RecheckReminder({ title, path }: { title: string; path: string }) {
  const approved = (id: string, wording: string) => {
    const claim = register.claims.find(c => c.id === id);
    return claim?.status === "approved" && claim.wording === wording ? wording : undefined;
  };
  return <RecheckReminderForm title={title} path={path} warning={approved("CLM-033", warning)} done={approved("CLM-450-006", done)} />;
}
