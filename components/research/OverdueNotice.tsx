"use client";
import React, { useEffect, useState } from "react";

/**
 * The served page is a static build that the Cloudflare cache cannot revalidate, so the server-rendered
 * status can't change by itself when a review date passes. This checks the reader's own clock after load
 * and, once the due date has passed, says so in place. Without JavaScript the printed due date and the
 * "read the sources themselves" instruction still stand.
 */
/** True once the reader's local date is after the review-due date (YYYY-MM-DD). */
export function isOverdue(reviewBy: string, now: Date): boolean {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return local > reviewBy;
}

export function OverdueNotice({ reviewBy, short = false }: { reviewBy: string; short?: boolean }) {
  const [overdue, setOverdue] = useState(false);
  useEffect(() => {
    const check = () => setOverdue(isOverdue(reviewBy, new Date()));
    check();
    // A tab left open across the deadline updates when the reader comes back to it.
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [reviewBy]);
  if (!overdue) return null;
  return short
    ? <strong data-overdue="true"> Review overdue.</strong>
    : <strong data-overdue="true"> Review overdue: the due date has passed and this summary hasn&rsquo;t been rechecked yet. Read the sources themselves before relying on it.</strong>;
}
