import React from "react";
import Link from "next/link";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { claims } from "../../lib/trust/claims-slim.generated.json";
import { publicFacts } from "../../lib/first-phone/plan";
import { formatDay } from "../../lib/first-phone/assemble";
import { PrintButton } from "../checklist/PrintButton";
import { prompts } from "../checklist/prompts";
import { christmasCopy, christmasSlug } from "./christmasCopy";
import { SharePlan } from "./SharePlan";

export function christmasPhoneOpen() {
  // UK midnight after 15 January is GMT. Do not reopen automatically next Christmas.
  return process.env.KEEPWISE_CHRISTMAS_PHONE === "1"
    && Date.now() < Date.parse("2027-01-16T00:00:00Z")
    && Object.values(christmasCopy).every(wording => claims.some(c =>
      c.surfaces.includes(`/guides/${christmasSlug}`) && c.wording === wording && c.status === "approved"
    ));
}

const checks = [
  { key: "approvals", prompt: prompts.requests },
  { key: "apps-together", prompt: null },
  { key: "contacts", prompt: prompts.contact },
];

export function ChristmasPhone() {
  return (
    <>
      <SiteHeader descriptor="First-phone plan" />
      <main className="section">
        <div className="container narrow">
          <h1 className="fp-title">{christmasCopy.title}</h1>
          <p className="fp-lede">{christmasCopy.intro}</p>
          <p>
            {christmasCopy.setup} <Link href="/guides/first-iphone">iPhone</Link>
            {" / "}<Link href="/guides/first-android">Android</Link>
          </p>
          <h2 className="fp-heading">Before handing it over</h2>
          <ol className="fp-steps print:!block">
            {checks.map(({ key, prompt }) => {
              const iphone = publicFacts.steps.iphone.find(s => s.id === `iphone-${key}`)!;
              const android = publicFacts.steps.android.find(s => s.id === `android-${key}`)!;
              const sameQuestion = iphone.checkQuestion === android.checkQuestion;
              return (
                <li className="fp-step break-inside-avoid print:!py-2" key={key}>
                  <h3>{iphone.title}</h3>
                  <p className="fp-time">About {iphone.minutes} minutes</p>
                  <p>{prompt ?? iphone.whatItIsFor}</p>
                  {sameQuestion && <p>{iphone.checkQuestion}</p>}
                  {[iphone, android].map(step => (
                    <p key={step.id}>
                      {!sameQuestion && <><strong>{step === iphone ? "iPhone" : "Android"}</strong> · {step.checkQuestion}</>}
                      <span className="fine block">
                        <a href={step.source} rel="noopener noreferrer">{step === iphone ? "Apple" : "Google"}</a>
                        {" · last checked "}<time dateTime={step.lastChecked}>{formatDay(step.lastChecked)}</time>
                      </span>
                    </p>
                  ))}
                </li>
              );
            })}
          </ol>
          <div className="no-print">
            <p><Link href="/checklist">First Phone checklist</Link> or <Link href="/start">make your own plan</Link>.</p>
            <SharePlan />
            <p><PrintButton /></p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
