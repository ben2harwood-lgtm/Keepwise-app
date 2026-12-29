import React from "react";
import { HOME_ABUSE_HELP, homeAbuseHelpHeld } from "../../lib/safety/home-abuse-help";
import { LeavePage } from "./LeavePage";
import styles from "./PageExit.module.css";

/**
 * One quick exit for the whole of /emergency and /first-hour, so it is in view wherever a link lands (Astra H11 J01-3).
 * It goes after the 999 line, straight inside an element as tall as the page: it stays only while its parent is on screen.
 * Off until the abuse at home help is on, because its words are that help's. app/layout.tsx covers a press before the scripts load.
 */
export const PageExit = () => homeAbuseHelpHeld() ? null
  : <p className={`${styles.exit} no-print`}><LeavePage className="button button-dark">{HOME_ABUSE_HELP.LEAVE}</LeavePage></p>;
