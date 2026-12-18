/** KW-RECHECK: the in-app card, rendered from its inputs, and the dark server wrapper. */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startMap, replacePhone } from "../../lib/household/state";
import { finishRecheck, setStopped } from "../../lib/recheck/schedule";
import { RecheckView, type RecheckViewProps } from "../../components/recheck/YearlyRecheckCard";
import { yearlyRecheckData } from "../../lib/recheck/load";
import { RECHECK_COPY } from "../../lib/recheck/copy";
import { readFileSync } from "node:fs";
import styles from "../../components/recheck/recheck.module.css";

const map = startMap({ adults: [], children: ["11-12"], older: [] }, "2027-01-15");
const noop = () => {};
const view = (over: Partial<RecheckViewProps>) => renderToStaticMarkup(<RecheckView map={map} record={null} today="2028-01-15" changed={[]}
  email={null} emailOn={false} pending={false} note="" emailNote="" actions={{ done: noop, stop: noop, resume: noop, toggleEmail: noop, saveEmail: noop }} {...over} />);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, " ");

describe("yearly re-check card", () => {
  it("shows the four-part bundle when due, with done and one-click stop", () => {
    const html = view({ changed: [{ path: "/guides/parcel-texts", title: "Parcel texts", raisedOn: "2027-06-01" }] });
    for (const s of [RECHECK_COPY.intro, RECHECK_COPY.phoneCheck, RECHECK_COPY.plan, RECHECK_COPY.changed, RECHECK_COPY.agreement, RECHECK_COPY.privacy]) {
      expect(text(html)).toContain(s);
    }
    expect(html).toContain('href="/library/first-phone"');
    expect(html).toContain('href="/library/family-agreement"');
    expect(html).toContain('href="/guides/parcel-texts"');
    expect(html).toContain("Done for this year");
    expect(html).toContain("Stop these reminders");
  });
  it("shows only the next date when not due, and nothing of the bundle", () => {
    const html = view({ record: finishRecheck(map, null, "2028-01-15"), today: "2028-02-01" });
    expect(text(html)).toContain("Next one: 15 January 2029.");
    expect(html).not.toContain("Done for this year");
  });
  it("waits out the window after a change and says when", () => {
    const swapped = replacePhone(map, "p2", "iphone", "2028-01-20");
    const html = view({ map: swapped, record: finishRecheck(map, null, "2028-01-15"), today: "2028-01-21" });
    expect(text(html)).toContain("Next one: 14 February 2028.");
  });
  it("a stopped card offers to turn it back on and nothing else", () => {
    const html = view({ record: setStopped(null, true) });
    expect(text(html)).toContain(RECHECK_COPY.stopped);
    expect(html).toContain("Turn them back on");
    expect(html).not.toContain("Done for this year");
  });
  it("offers the email only when signed in, unticked by default, and never without a sender unless it is already on", () => {
    expect(view({})).not.toContain('type="checkbox"');
    const offered = view({ email: { available: true, on: false } });
    expect(text(offered)).toContain(RECHECK_COPY.email);
    expect(offered).not.toMatch(/checked=""/);
    expect(view({ email: { available: false, on: false } })).not.toContain('type="checkbox"');
    // Already on and the sender is off: it can still be turned off.
    const on = view({ email: { available: false, on: true }, emailOn: true });
    expect(on).toMatch(/type="checkbox" checked=""/);
    expect(on).not.toMatch(/disabled=""[^>]*type="checkbox"|type="checkbox"[^>]*disabled=""/);
  });
  it("shows no price, buy link or Plus", () => {
    expect(view({ email: { available: true, on: true } })).not.toMatch(/data-kw-buy|£|Plus|checkout|pricing/i);
  });
});

describe("dark server wrapper", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("renders nothing while the flag is off", async () => {
    vi.stubEnv("KEEPWISE_YEARLY_RECHECK", "0");
    expect(await yearlyRecheckData()).toBeNull();
    vi.stubEnv("KEEPWISE_YEARLY_RECHECK", "1");
    vi.stubEnv("NODE_ENV", "production");
    expect(await yearlyRecheckData()).toBeNull();
  });
});

describe("yearly re-check card: browser walk (18 Dec)", () => {
  it("keeps the email choice a normal checkbox with a 44px row, not the site's uppercase form label and full-width input", () => {
    const html = view({ email: { available: true, on: false } });
    const label = html.match(/<label[^>]*>/)?.[0] ?? "";
    expect(label).toMatch(/text-transform:none/);
    expect(label).toMatch(/min-height:44px/);
    expect(label).toContain(`class="${styles.choice}"`);
    expect(readFileSync("components/recheck/recheck.module.css", "utf8")).toMatch(/\.choice input\[type="checkbox"\] \{[^}]*width: 24px/);
  });
  it("gives each bundle link a tap target at least 44px tall", () => {
    const html = view({ changed: [{ path: "/guides/parcel-texts", title: "Parcel texts", raisedOn: "2027-06-01" }] });
    const links = html.match(/<a [^>]*>/g) ?? [];
    expect(links.length).toBe(4);
    for (const a of links) expect(a).toMatch(/min-height:44px/);
  });
});
