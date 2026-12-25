import { notFound } from "next/navigation";

// Drafts stay outside the route graph until Ben and a human editor sign off.
// Preview and study feature flags do not grant access.
export default function HeldCourseSession() {
  notFound();
}
