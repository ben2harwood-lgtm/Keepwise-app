import React from "react";
import { notFound } from "next/navigation";
import { MemberExample } from "../../components/MemberExample";

export const metadata = { robots: { index: false, follow: false } };

// Ben's release decision is outstanding. Even an all-pages build must keep this closed.
const approvedForRelease = false;

export default function MemberExamplePage() {
  if (!approvedForRelease) notFound();
  return <main className="section"><MemberExample /></main>;
}
