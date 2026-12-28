import React from "react";
import { brand } from "../../lib/brand";
import styles from "../../components/free-tools/FreeTools.module.css";

/** One numbered step of the page. */
export function Step({ n, id, title, children }: { n: number; id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`${styles.solidPanel} ${styles.panel}`} aria-labelledby={`${id}-title`}>
      <div className={styles.panelHead}>
        <span className={styles.stepNumber} aria-hidden="true">{n}</span>
        <h2 id={`${id}-title`} className={styles.panelTitle}>
          <span className={styles.srOnly}>Step {n}: </span>
          {title}
        </h2>
      </div>
      <div className={styles.panelBody}>{children}</div>
    </section>
  );
}

/** What the page was checked against, and what it isn't. */
export function CheckedAgainst() {
  return (
    <p className={styles.source}>
      Last checked 6 December 2026 against: Stop Scams UK (159); Report Fraud and Police Scotland (reporting routes); the Payment Systems Regulator (reimbursement rules and protections for vulnerable customers); UK Finance Annual Fraud Report 2026 (authorised push payment fraud losses for 2025); the Financial Ombudsman Service; the National Cyber Security Centre; Samaritans. Steps 1 to 3 re-checked 21 December 2026 against Stop Scams UK, Report Fraud, Stop! Think Fraud, the Metropolitan Police, Age UK, Which?, the Financial Conduct Authority and the National Cyber Security Centre. This is general guidance, not legal or financial advice. {brand.name} is not an emergency service and can&apos;t act for you with your bank or the police.
    </p>
  );
}
