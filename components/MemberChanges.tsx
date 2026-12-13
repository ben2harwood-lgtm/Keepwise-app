"use client";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { readAnswers } from "../lib/first-phone/browser";
import type { FirstPhoneChoices } from "../lib/first-phone/choices";
import { matchConsultations, type Consultation } from "../lib/member/matching";

/** Only bounded choice filtering lives in the browser; no internal draft update stream is imported. */
export function MemberChanges({ consultations }: { consultations: Consultation[] }) {
  const [choices, setChoices] = useState<FirstPhoneChoices | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => {
      try { setChoices(readAnswers()); } catch { setChoices(null); }
      setReady(true);
    };
    load(); window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, []);
  const matches = matchConsultations(consultations, choices);
  return <>
    <p>No reviewed change announcements are available in this local candidate. There are no change matches to show.</p>
    <h2>Source consultations for your saved choices</h2>
    <p>This is a record of sources consulted for the existing first-phone guidance, not evidence that a provider has changed a setting. It covers your selected phone pairing and the apps in the first-phone questionnaire only.</p>
    {!ready ? <p>Reading choices from this browser…</p> : !choices ? <p>No saved first-phone choices are available. <a href="/start">Choose your phone pairing and apps</a> to match consultations locally.</p>
      : matches.length === 0 ? <p>No source consultations match these choices.</p> : <ul>{matches.map((item) => <li key={item.id}>
        <a href={item.href} rel="noreferrer">{item.title}</a> — source consulted <time dateTime={item.consultedOn}>{item.consultedOn}</time>.
      </li>)}</ul>}
    <p>Matching happens in this browser. Your choices are not sent to a server. Check current provider help if your screen differs; leave unconfirmed set-up steps open.</p>
    <p><Link prefetch={false} href="/library/household">Your household overview</Link> · <Link prefetch={false} href="/library/platforms">Browse all app guides</Link></p>
  </>;
}
