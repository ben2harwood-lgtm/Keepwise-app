import React from "react";
import { PrintTwoPhoneTest } from "./PrintTwoPhoneTest";
import styles from "./GuidePage.module.css";

// B1 and B3 in docs/launch/research/first-phone-facts-2026-11-11.md.
// Keep these citations and their date tied to this wording, even if the member walkthrough changes.
const iphone = {
  steps: [
    "On your iPhone, open Settings → Family and choose your child’s name. Go to Apps & Websites → Restrictions → Ask to Buy. If Ask to Buy appears under your child’s name, open it there. Turn on Require Purchase Approval for downloads and purchases.",
    "On your child’s iPhone, ask them to request a free app from the App Store that they’ve never downloaded before.",
    "Which adult got the request? Look in Messages. You can decline the request to finish the test.",
  ],
  help: "If nothing arrives, check that you’re in your child’s contacts and can receive iMessages.",
  sources: [
    ["Apple’s Family Sharing guide", "https://support.apple.com/en-gb/108380"],
    ["Apple’s Ask to Buy instructions", "https://support.apple.com/en-gb/105055"],
    ["Apple’s shorter Ask to Buy path", "https://support.apple.com/en-gb/guide/child-safety/dq4vly6fq1je/web"],
  ],
};

const android = {
  steps: [
    "On your phone, open Family Link and select your child. Go to Controls → Google Play → Purchases & download approvals → Require approval for. Choose All content to include free downloads. Purchase approvals cover only Google Play billing.",
    "On your child’s Android phone, ask them to choose a free app on Google Play that they’ve never installed or had approved. Ask them to send the request by message.",
    "Which adult got the request? Check the notification on your phone or open Family Link → Notifications. You can choose Deny to finish the test.",
  ],
  help: "If nothing arrives, check that notifications are on for Family Link and the Play Store.",
  sources: [
    ["Google Play purchase approvals", "https://support.google.com/families/answer/7039872?hl=en-GB&co=GENIE.Platform%3DAndroid"],
    ["Google’s Family Link app controls", "https://support.google.com/families/answer/7103028?hl=en-GB"],
  ],
};

export function TwoPhoneTest({ slug }: { slug: string }) {
  if (process.env.KEEPWISE_TWO_PHONE_TEST !== "1") return null;
  const test = slug === "first-iphone" ? iphone : slug === "first-android" ? android : null;
  if (!test) return null;

  return (
    <section id="two-phone-test" aria-labelledby="test-title" className={`kw-glass ${styles.sources} ${styles.sheet}`}>
      <h2 id="test-title" className={styles.h2}>Test it with both phones</h2>
      <ol className={styles.sourceList}>
        {test.steps.map(step => <li key={step}>{step}</li>)}
      </ol>
      <p className={styles.note}>{test.help}</p>
      <p className={styles.note}><time dateTime="2026-11-11">Approval sources checked on 11 November 2026</time></p>
      <ul className={styles.sourceList}>
        {test.sources.map(([title, url]) => (
          <li key={url}><a href={url} rel="noopener noreferrer">{title}</a></li>
        ))}
      </ul>
      {test === iphone && (
        <p className={styles.note}>Before iOS 27 · Being rechecked. We haven’t confirmed the menu path on older versions. Follow Apple’s Ask to Buy instructions if your screen differs.</p>
      )}
      <div><PrintTwoPhoneTest /></div>
    </section>
  );
}
