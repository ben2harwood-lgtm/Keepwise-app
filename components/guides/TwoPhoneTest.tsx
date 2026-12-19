import React from "react";
import { PrintTwoPhoneTest } from "./PrintTwoPhoneTest";
import styles from "./GuidePage.module.css";

// B1 and B3 in docs/launch/research/first-phone-facts-2026-11-11.md.
// Keep these citations and their date tied to this wording, even if the member walkthrough changes.
const iphone = {
  steps: [
    "On your iPhone, open Settings → Family and choose your child’s name. Look for Ask to Buy there or under Apps & Websites → Restrictions. Turn on Require Purchase Approval. Updates and apps your child downloads again from their own purchases may skip approval.",
    "Together, choose a free App Store app you’re happy for your child to use and they’ve never downloaded before. On their iPhone, ask them to request it.",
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
    "On your child’s Android phone, choose a free Google Play app together that you’re happy for them to use. Pick one outside Family Library that they’ve never installed or had approved. If prompted, ask them to choose the option to send you a request by message.",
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
        <p className={styles.note}>Before iOS 27 · We haven’t confirmed the menu path on older versions. If your screen differs, follow Apple’s Ask to Buy instructions.</p>
      )}
      <div><PrintTwoPhoneTest /></div>
    </section>
  );
}
