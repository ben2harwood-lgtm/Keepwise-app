"use client";
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { sliceReaders } from "../../features/_shell/generated-state";
import { MEMBER_CHANGE_EVENT, readMember } from "../../lib/member/browser";
import { currentAccount } from "../../lib/household/browser-privacy";
import type { MemberSchema } from "../../lib/member/types";
import { SLICE, readHouseholdMap } from "../../lib/household/state";
import { MENU_WORDS, currentItem, forHousehold, type Menu, type MenuHousehold, type MenuItem, type MenuSectionId } from "../../lib/member/menu";
import styles from "./menu.module.css";

/** Line icons from the approved menu (placement preview, dash.js). Decorative: each sits beside its words. */
const ICONS: Record<MenuSectionId | "today" | "account", ReactNode> = {
  today: <path d="M4 11l8-7 8 7v9H4z" />,
  family: <><circle cx="9" cy="9" r="3" /><circle cx="16.5" cy="10" r="2.5" /><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M14.5 15c2.6-.4 4.8.9 5.6 4" /></>,
  learn: <><path d="M4 5h7a2 2 0 012 2v13a2 2 0 00-2-2H4zM20 5h-5a2 2 0 00-2 2" /><path d="M13 20a2 2 0 012-2h5V5" /></>,
  check: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  reviews: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  account: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5" /></>,
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICONS[name]}</svg>;

const UNKNOWN: MenuHousehold = { known: false, map: false, child: false };
/** How many times the menu looks again for the page's browser check before it waits for a change instead. */
export const RETRIES = 5;
/** The wait before the next look, in milliseconds, or null once it has looked RETRIES times. */
export const retryDelay = (tries: number): number | null => tries < RETRIES ? 500 * 2 ** tries : null;

/**
 * Reads this browser's household map only to hide what doesn't fit the family. Nothing is stored or sent.
 * The menu sits in the layout, outside the page's browser check, so it waits until that check has bound this
 * page to the signed-in adult (currentAccount) and never reads saved choices before then.
 */
function useHousehold(baseSchema: MemberSchema): MenuHousehold {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const [home, setHome] = useState<MenuHousehold>(UNKNOWN);
  useEffect(() => {
    let timer: number | undefined;
    // Until the page's browser check binds this page, look again after 0.5, 1, 2, 4 and 8 seconds, then stop. A change
    // of saved choices (storage, MEMBER_CHANGE_EVENT) still reads it, and starts the count again.
    let tries = 0;
    const load = (event?: Event) => {
      window.clearTimeout(timer);
      if (event) tries = 0;
      try { currentAccount(); } catch {
        setHome(UNKNOWN);
        const wait = retryDelay(tries++);
        if (wait !== null) timer = window.setTimeout(load, wait);
        return;
      }
      tries = 0;
      try {
        const state = readMember(schema);
        const stored = state.version !== 2 || state.slices[SLICE] === undefined ? null : readHouseholdMap(state.slices[SLICE]);
        setHome({ known: state.version === 2, map: !!stored, child: !!stored?.people.some((p) => p.role === "child") });
      } catch { setHome(UNKNOWN); }
    };
    load();
    window.addEventListener("storage", load);
    window.addEventListener(MEMBER_CHANGE_EVENT, load);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", load);
      window.removeEventListener(MEMBER_CHANGE_EVENT, load);
    };
  }, [schema]);
  return home;
}

function Links({ menu, pathname, idPrefix, onPick }: { menu: Menu; pathname: string; idPrefix: string; onPick?: () => void }) {
  const link = (item: MenuItem, className: string, icon?: keyof typeof ICONS) => {
    const current = currentItem(item.href, pathname);
    return <NextLink prefetch={false} href={item.href} className={className} aria-current={current ? "page" : undefined}
      data-item={item.id} onClick={onPick}>{icon && <Icon name={icon} />}<span>{item.label}</span></NextLink>;
  };
  return <>
    {menu.top.length > 0 && <ul className={styles.top}>
      {menu.top.map((item) => <li key={item.id}>{link(item, item.id === "happened" ? styles.happened : styles.account, item.id === "account" ? "account" : undefined)}</li>)}
    </ul>}
    {menu.today && link(menu.today, styles.today, "today")}
    {menu.sections.map((section) => <div key={section.id} className={styles.section}>
      <p className={styles.heading} id={`${idPrefix}-${section.id}`}><Icon name={section.id} />{section.title}</p>
      <ul aria-labelledby={`${idPrefix}-${section.id}`}>
        {section.items.map((item) => <li key={item.id}>{link(item, styles.item)}</li>)}
      </ul>
    </div>)}
  </>;
}

/**
 * The member side menu. Wide screens: a rail beside the page. Phones: one compact button that opens the same links in a
 * modal panel (focus stays inside, Escape or the close button closes it, and focus returns to the button).
 */
export function MemberMenu({ menu, baseSchema }: { menu: Menu; baseSchema: MemberSchema }) {
  const pathname = usePathname() ?? "";
  const home = useHousehold(baseSchema);
  const shown = forHousehold(menu, home);
  const panel = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => panel.current?.close();
  // A link opened from the panel changes the page under a layout that stays mounted, so close the panel.
  useEffect(() => { close(); }, [pathname]);
  const happened = shown.top.find((item) => item.id === "happened");

  return <>
    <nav className={`kw-glass no-print ${styles.rail}`} aria-label={MENU_WORDS.label}>
      <Links menu={shown} pathname={pathname} idPrefix="menu-rail" />
    </nav>
    <div className={`container no-print ${styles.bar}`}>
      <button ref={opener} type="button" className={styles.open} aria-haspopup="dialog" aria-controls="member-menu-panel"
        onClick={() => panel.current?.showModal()}>
        <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        {MENU_WORDS.button}
      </button>
      {happened && <NextLink prefetch={false} href={happened.href} className={styles.happened}>{happened.label}</NextLink>}
    </div>
    <dialog ref={panel} id="member-menu-panel" className={styles.panel} aria-label={MENU_WORDS.label}
      onClick={(event) => { if (event.target === panel.current) close(); }}
      onKeyDown={(event) => {
        // Keep Tab inside the open panel, from the last link back to the close button and the other way.
        if (event.key !== "Tab" || !panel.current) return;
        const stops = [...panel.current.querySelectorAll<HTMLElement>("a[href], button")];
        const first = stops[0], last = stops[stops.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}
      onClose={() => opener.current?.focus()}>
      <div className={styles.panelInner}>
        <button type="button" className={styles.close} onClick={close} aria-label={MENU_WORDS.close}><span aria-hidden="true">×</span></button>
        {/* Its own landmark name, so it isn't a second "Family dashboard" beside the rail. */}
        <nav aria-label={MENU_WORDS.button}>
          <Links menu={shown} pathname={pathname} idPrefix="menu-panel" onPick={close} />
        </nav>
      </div>
    </dialog>
  </>;
}
