import React from "react";
import Link from "next/link";
import { nextTools, type ToolPage } from "../../lib/free-tools/next";
import type { Guide } from "../../lib/guides";
import { pricingShown } from "../../lib/release";
import { SharePageButton } from "./SharePageButton";
import styles from "./FreeTools.module.css";

type Props = ({ page: ToolPage } | { page: "guide"; guide: Pick<Guide, "slug" | "areaSlug"> }) & {
  children?: React.ReactNode;
  reminder?: React.ReactNode;
};

export function WhatNext(props: Props) {
  if (process.env.KEEPWISE_WHAT_NEXT !== "1") return props.children ?? null;

  const path = props.page === "guide" ? `/guides/${props.guide.slug}` as const : props.page;
  const next = nextTools[props.page === "guide" && props.guide.areaSlug === "devices-and-home" ? "deviceGuide" : props.page];
  const showMembership = path !== "/emergency" && path !== "/first-hour" && pricingShown();
  return (
    <section className={`${styles.panel} ${styles.solidPanel} ${styles.screenOnly}`} aria-labelledby="what-next">
      <h2 id="what-next" className={styles.panelTitle}>What next?</h2>
      <div className={styles.panelBody}>
        <p><Link href={next.href}>{next.label}</Link></p>
        {process.env.KEEPWISE_WHAT_NEXT_REMINDERS === "1" && props.reminder}
        <SharePageButton key={path} path={path} />
      </div>
      {showMembership && <p className={styles.source} data-kw-buy=""><Link href="/pricing">See the household membership</Link></p>}
    </section>
  );
}
