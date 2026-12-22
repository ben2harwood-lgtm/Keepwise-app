import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { MemberFrame } from "../../../lib/member/ui";
import { CheckAnything } from "../../../components/check-anything/CheckAnything";

export const metadata = { title: "Check anything" };

/** Signature moment: check a message, a link or a call, then run the callback. Members' preview. */
export default async function CheckAnythingPage() {
  await requireLibraryAccess();
  return <MemberFrame title="Check anything"><CheckAnything /></MemberFrame>;
}
