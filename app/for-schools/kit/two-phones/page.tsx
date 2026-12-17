import React from "react";
import { KitPage, Source } from "../kit";
import styles from "../kit.module.css";

export default function Page() {
  return (
    <KitPage item="two-phones">
      <p>Fictional reconstruction. Read the two screens aloud. Which number would you use to check?</p>
      <div className={styles.phones}>
        <figure>
          <blockquote>New number · “My phone broke. Can you pay a bill for me? I can’t talk.”</blockquote>
          <figcaption>Phone one receives the text. Leave it unanswered. Send no money, codes or card details.</figcaption>
        </figure>
        <figure>
          <blockquote>Call answered · “No, I didn’t ask for money. I still have my phone.”</blockquote>
          <figcaption>Open your contacts on phone one and call the saved number. The person you know answers on phone two.</figcaption>
        </figure>
      </div>
      <p>If nobody answers, try someone else who might know where they are.</p>
      <Source guide="hi-mum-texts" />
    </KitPage>
  );
}
