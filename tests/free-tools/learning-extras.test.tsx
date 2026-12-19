import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import CodeWordPage from "../../app/code-word/page";
import FamilyPactPage from "../../app/family-pact/page";
import FirstHourPage from "../../app/first-hour/page";

const pages = {
  "/first-hour": renderToStaticMarkup(<FirstHourPage />),
  "/code-word": renderToStaticMarkup(<CodeWordPage />),
  "/family-pact": renderToStaticMarkup(<FamilyPactPage />),
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

describe.each(Object.entries(pages))("%s learning extras", (_route, html) => {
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
