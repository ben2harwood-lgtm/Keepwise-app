import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import CodeWordPage from "../../app/code-word/page";
import FamilyPactPage from "../../app/family-pact/page";
import FirstHourPage from "../../app/first-hour/page";
import { ImmediateSteps } from "../../app/first-hour/ImmediateSteps";
import { pendingPrecautions } from "../../app/first-hour/pending-precautions";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import styles from "../../components/free-tools/FreeTools.module.css";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

const pages = {
  "/first-hour": renderToStaticMarkup(<FirstHourPage />),
  "/code-word": renderToStaticMarkup(<CodeWordPage />),
  "/family-pact": renderToStaticMarkup(<FamilyPactPage />),
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

describe.each(Object.entries(pages))("%s learning extras", (_route, html) => {
  it("applies the larger type and line spacing to the body containing the instructions", () => {
    const instructions = parsePage(html).querySelector(`#easy-read.${styles.easyRead} .${styles.panelBody} li`);
    expect(instructions).toBeTruthy();
    const css = readFileSync(join(__dirname, "../../components/free-tools/FreeTools.module.css"), "utf8");
    const body = css.match(/\.easyRead\s+\.panelBody\s*\{([^}]+)\}/)?.[1] ?? "";
    expect(body).toMatch(/font-size:\s*1\.375rem;/);
    expect(body).toMatch(/line-height:\s*1\.9;/);
  });
  it("has a return hook with if-then checks, an easy-read version and an adult note", () => {
    const t = text(html);
    expect(t).toContain("Look again in a month");
    expect(t).toMatch(/If [^.]+, then /);
    expect(t).toContain("We store nothing and send no reminder");
    expect(html).toContain('id="easy-read"');
    expect(html).toContain('href="#easy-read"');
    expect(t).toContain("A note for the adult helping");
    expect(t).toContain("If they get it wrong:");
    expect(t).toContain("When to stop:");
  });
  it("repeats the course disclosure wording and the Childline number", () => {
    const t = text(html);
    expect(t).toContain("Thank you for telling me. We can stop. Let's find someone who can help.");
    expect(t).toContain("0800 1111");
  });
});

describe("first hour keeps its order in the easy-read version", () => {
  const page = parsePage(pages["/first-hour"]);
  const lists = page.querySelectorAll("#easy-read h3 + ul").map(
    (list: typeof page) => list.querySelectorAll("li").map((item: typeof page) => item.text.trim()),
  );
  it("puts the full landline warning before both ways to call the bank", () => {
    const warning = "On a landline, wait five minutes or use a different phone, because the line can stay connected to the scammer.";
    expect(page.querySelector("#bank").text).toContain(warning);
    expect(lists[1].slice(0, 3)).toEqual([warning, "Call the number on the back of your card.", "Or call 159."]);
  });
  it("repeats the full device precautions before changing email and bank passwords", () => {
    const disconnect = "If you let someone control your computer or phone, turn off its Wi-Fi or mobile data now.";
    const removeApp = "If you installed an app because someone asked you to, remove it. Don't use online banking on that device until it has been checked.";
    expect(page.querySelector("#stop").text).toContain(disconnect);
    expect(page.querySelector("#secure").text).toContain(removeApp);
    expect(lists[0]).toContain(disconnect);
    expect(lists[2].slice(0, 3)).toEqual([removeApp, "Change your email password first.", "Then your bank password."]);
  });
  it("goes stop, bank, passwords, evidence, report", () => {
    const easy = text(pages["/first-hour"].split('id="easy-read"')[1]);
    const order = ["1. Stop", "2. Call your bank", "3. Change your passwords", "4. Write down what happened", "5. Report it"].map((h) => easy.indexOf(h));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it("keeps the under-18 image warning before the evidence lines and never promises money back", () => {
    const easy = text(pages["/first-hour"].split('id="easy-read"')[1]);
    expect(easy.indexOf("sexual picture of anyone under 18")).toBeLessThan(easy.indexOf("Write down the time"));
    expect(easy).toContain("We can't say if you will get money back.");
    expect(easy).toContain("Police Scotland on 101");
  });
});

describe("first-hour easy-read draft awaiting Ben", () => {
  const draft = renderToStaticMarkup(<ImmediateSteps {...pendingPrecautions} />);
  const steps = parsePage(draft).querySelectorAll("h3 + ul").map(
    (list: { text: string }) => list.text.replace(/\s+/g, " "),
  );
  it("warns landline callers before either bank number", () => {
    expect(steps[1]).toMatch(/landline.*use a different phone or wait five minutes.*scammer may still be on the line.*Call the number on the back of your card.*Or call 159/);
  });
  it("disconnects a compromised device and protects replacement passwords", () => {
    expect(steps[0]).toMatch(/control your phone or computer.*install.*app.*turn off Wi-Fi and mobile data.*now/);
    expect(steps[2]).toMatch(/installed an app.*remove it.*Do not use online banking on that device until it has been checked.*another device you trust.*Change your email password first.*Then your bank password/);
  });
  it("still flags all six draft instructions if rendered", () => {
    const problems = checkRenderedClaims("/first-hour", text(draft), claims);
    expect(problems).toHaveLength(6);
    for (const id of ["CLM-3053", "CLM-3054", "CLM-3055", "CLM-3056", "CLM-3057", "CLM-3058"]) {
      expect(problems.join("\n")).toContain(id + " is pending-ben");
    }
  });
});

describe("the new components store and send nothing", () => {
  it("has no storage, network or analytics calls", () => {
    const src = readFileSync(join(__dirname, "../../components/free-tools/LearningExtras.tsx"), "utf8");
    expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|sendBeacon|XMLHttpRequest|track\(|Analytics|useState/);
  });
  it("starts the code word and pact pages with a recall prompt before the tool", () => {
    expect(pages["/code-word"].indexOf("Before you start")).toBeLessThan(pages["/code-word"].indexOf("Try it once, together"));
    expect(pages["/family-pact"].indexOf("Before you start")).toBeLessThan(pages["/family-pact"].indexOf("Start here"));
  });
});
