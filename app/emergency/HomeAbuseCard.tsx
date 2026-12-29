import React from "react";
import { LeavePage } from "../../components/free-tools/LeavePage";
import { HOME_ABUSE_HELP } from "../../lib/safety/home-abuse-help";
import { LINKS, Tappable } from "./Tappable";
import styles from "./print.module.css";

/**
 * Held in lib/safety/home-abuse-help.ts: both versions of the page show it only once that hold is off. The rebuilt page has its
 * own way out for every card (PageExit), so there `exit` is off.
 */
export function HomeAbuseCard({ exit = true }: { exit?: boolean }) {
  return (
    <article id="more-help" className="emergency-card no-print">
      <h3>{HOME_ABUSE_HELP.TITLE}</h3>
      {/* Stays in view while the card is on screen, so there is always a way out. */}
      {exit && <p className={styles.leave}>
        <LeavePage className="button button-dark">{HOME_ABUSE_HELP.LEAVE}</LeavePage>
      </p>}
      <p><strong><Tappable line={HOME_ABUSE_HELP.DANGER.lead} /></strong> {HOME_ABUSE_HELP.DANGER.rest}</p>
      <p>{HOME_ABUSE_HELP.SILENT}</p>
      <p>{HOME_ABUSE_HELP.ADDRESS}</p>
      <p>{HOME_ABUSE_HELP.TRACES}</p>
      {/* Only the sign language site is a link. A tap on 999 would start a voice call, and this is for people who can't make one. */}
      <p>
        {HOME_ABUSE_HELP.BSL.split("999bsl.co.uk")[0]}<a href={LINKS["999bsl.co.uk"]}>999bsl.co.uk</a>
        {HOME_ABUSE_HELP.BSL.split("999bsl.co.uk").slice(1).join("999bsl.co.uk")}
      </p>
      <p>{HOME_ABUSE_HELP.RELAY}</p>
      <p>{HOME_ABUSE_HELP.TEXTPHONE}</p>
      <p>{HOME_ABUSE_HELP.TEXT_999}</p>
      <p>{HOME_ABUSE_HELP.ANY_TIME}</p>
      <ul>
        {[HOME_ABUSE_HELP.ENGLAND, HOME_ABUSE_HELP.ENGLAND_ANYONE, HOME_ABUSE_HELP.SCOTLAND, HOME_ABUSE_HELP.WALES, HOME_ABUSE_HELP.NI].map((line) => (
          <li key={line}><Tappable line={line} /></li>
        ))}
      </ul>
      <p><Tappable line={HOME_ABUSE_HELP.MEN} /></p>
      <p><Tappable line={HOME_ABUSE_HELP.NO_CALL} /></p>
      <p><Tappable line={HOME_ABUSE_HELP.UNDER_18} /></p>
      <p>{HOME_ABUSE_HELP.CHILDLINE_ACCOUNT}</p>
      <p><strong>{HOME_ABUSE_HELP.REGISTER.lead}</strong> {HOME_ABUSE_HELP.REGISTER.rest}</p>
    </article>
  );
}
