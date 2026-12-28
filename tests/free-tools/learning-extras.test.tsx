import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FirstHourPage from "../../app/first-hour/page";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import styles from "../../components/free-tools/FreeTools.module.css";
import { urgentLine } from "../../lib/safety/line-fixes";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

/** These read the older pages, word for word. The rebuilt ones have the same rules in tests/safety/help-pages.test.tsx. */
vi.mock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => true }));
vi.mock("../../lib/safety/help-page-lines", async (original) => ({ ...(await original<object>()), helpPageLinesHeld: () => true }));

const pages = {
  "/first-hour": renderToStaticMarkup(<FirstHourPage />),
};
const text = (html: string) => html.replace(/<\/?(?:a|span)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

describe.each(Object.entries(pages))("%s easy-read version", (_route, html) => {
  it("applies the larger type and line spacing to the body containing the instructions", () => {
    const instructions = parsePage(html).querySelector(`#easy-read.${styles.easyRead} .${styles.panelBody} li`);
    expect(instructions).toBeTruthy();
    const css = readFileSync(join(__dirname, "../../components/free-tools/FreeTools.module.css"), "utf8");
    const body = css.match(/\.easyRead\s+\.panelBody\s*\{([^}]+)\}/)?.[1] ?? "";
    expect(body).toMatch(/font-size:\s*1\.375rem;/);
    expect(body).toMatch(/line-height:\s*1\.9;/);
  });
  it("is linked from the top of the page, with the approved words as its link and title", () => {
    const page = parsePage(html);
    expect(page.querySelector('a[href="#easy-read"]').text).toBe("Short steps, in this order.");
    expect(page.querySelector("#easy-read-title").text).toBe("Short steps, in this order.");
    expect(page.querySelector("#easy-read").text).toContain("Do one at a time. It is not your fault.");
  });
  it("leaves out the month-later, practice and adult notes until Ben has approved every line of them", () => {
    expect(text(html)).not.toMatch(/Look again in a month|Say the steps back|A note for the adult helping|After the five steps/);
  });
});

describe("first hour keeps its order in the easy-read version", () => {
  const page = parsePage(pages["/first-hour"]);
  const lists = page.querySelectorAll("#easy-read h3 + ul").map(
    (list: typeof page) => list.querySelectorAll("li").map((item: typeof page) => item.text.trim()),
  );
  it("starts with 999, before any step", () => {
    const easy = text(pages["/first-hour"].split('id="easy-read"')[1]);
    expect(easy.indexOf(urgentLine())).toBeGreaterThanOrEqual(0);
    expect(easy.indexOf("call 999")).toBeLessThan(easy.indexOf("1. Stop all contact"));
  });
  it("repeats the approved 21 Dec bank lines word for word, in the page's order", () => {
    const approved = [
      "Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.",
      "If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.",
      "159 connects you to your own bank and covers most UK current accounts. If it doesn't work for your bank or phone, use the number on your card or statement. Your phone provider sets the call charge. 159 will never call you. Don't use a number a caller gives you. The sooner the bank knows, the more it may be able to do.",
    ];
    for (const line of approved) expect(page.querySelector("#bank").text).toContain(line);
    expect(lists[1].slice(0, 3)).toEqual(approved);
    expect(text(pages["/first-hour"])).not.toMatch(/wait five minutes|back of your card/);
  });
  it("repeats the full device precautions before changing email and bank passwords", () => {
    const disconnect = "Can someone see or control your screen? Disconnect that device from the internet now: turn off its Wi-Fi and mobile data, or unplug its network cable. Then use a different phone if you can.";
    const removeApp = "If you installed an app because someone asked you to, remove it. Don't use online banking on that device until it has been checked.";
    expect(page.querySelector("#stop").text).toContain(disconnect);
    expect(page.querySelector("#secure").text).toContain(removeApp);
    expect(lists[0][0]).toMatch(/^Did you let them control your phone or computer\? Did you install an app.*disconnect that device from the internet now: turn off its Wi-Fi and mobile data, or unplug its network cable\.$/);
    expect(lists[2].join(" ")).toMatch(/installed an app.*remove it.*Do not use online banking on that device until it has been checked.*another device you trust.*Change your email password first.*Then your bank password/);
  });
  it("goes stop, bank, passwords, evidence, report", () => {
    const easy = text(pages["/first-hour"].split('id="easy-read"')[1]);
    const order = ["1. Stop all contact", "2. Call your bank", "3. Secure your accounts", "4. Write down what happened", "5. Report it"].map((h) => easy.indexOf(h));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it("keeps the under-18 image warning before the evidence lines and never promises money back", () => {
    const easy = text(pages["/first-hour"].split('id="easy-read"')[1]);
    expect(easy.indexOf("Never screenshot, save or send a nude or sexual picture or video of anyone under 18.")).toBeGreaterThan(-1);
    expect(easy.indexOf("sexual picture or video of anyone under 18")).toBeLessThan(easy.indexOf("Write down the time"));
    expect(easy).toContain("We can't tell you whether you'll get money back.");
    expect(easy).toContain("Police Scotland on 101");
  });
});

describe("the new components store and send nothing", () => {
  it("has no storage, network or analytics calls", () => {
    const src = readFileSync(join(__dirname, "../../components/free-tools/LearningExtras.tsx"), "utf8");
    expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|sendBeacon|XMLHttpRequest|track\(|Analytics|useState/);
  });
});
