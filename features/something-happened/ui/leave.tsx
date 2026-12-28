import React from "react";
import { EarlyLeave } from "../../../components/free-tools/EarlyLeave";
import { LeavePage } from "../../../components/free-tools/LeavePage";
import { HOME_ABUSE_HELP } from "../../../lib/safety/home-abuse-help";
import styles from "./path.module.css";

/**
 * The same quick exit as on /emergency, on the first page and all six problems. The page puts it above everything else, so it
 * is in view as soon as the page opens and all the way down, and works while the page is still loading.
 */
export const LeaveNow = () => <>
  <EarlyLeave path="/library/x/something-happened" />
  <p className={styles.leave}><LeavePage className="button button-dark">{HOME_ABUSE_HELP.LEAVE}</LeavePage></p>
</>;
