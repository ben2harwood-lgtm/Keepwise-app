import { helpPagesHeld } from "../../lib/safety/help-pages-held";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FirstHour from "../../app/first-hour/page";
import { sitemapPaths } from "../../app/sitemap";
import { FirstPhonePlanView } from "../../components/FirstPhonePlan";
import { claims } from "../../content/claims/register.json";
import { assemblePlan } from "../../lib/first-phone/assemble";
import { parseAnswersFile } from "../../lib/first-phone/choices";
import { publicFacts } from "../../lib/first-phone/plan";
import { checkPage, checkRenderedClaims, CRASH_COPY, publicRoutes } from "../../scripts/gate/rendered-claims.mjs";

const claim = { id: "CLM-123", status: "approved", surfaces: ["/"], wording: "Losses rose 12.5%." };

describe("rendered claims gate", () => {
  it("covers the public sitemap including generated pages beyond gate samples", () => {
    const pages = sitemapPaths(true);
    const generated = [...pages, "/library", "/account", "/api/billing/local", "/sitemap.xml", "/research"];
    const routes = publicRoutes(Object.fromEntries(generated.map((path) => [path, {}])));
    expect(routes).toEqual(expect.arrayContaining([...pages, "/plan", "/sign-in", "/checkout/system"]));
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes.filter((route: string) => /^\/(library|account|api|research|admin|skins|sitemap\.xml)\b/.test(route))).toEqual([]);
  });

  it.each(["pending-ben", "withdrawn"])("finds %s wording anywhere, including JSX entities and line breaks", (status) => {
    const emergency = claims.find((c) => c.id === "CLM-007")!;
    const copy = "We don’t monitor,\n investigate, or intervene.";
    expect(checkRenderedClaims("/elsewhere", copy, [{ ...emergency, status }]).join()).toContain(`/elsewhere: CLM-007 is ${status}`);
    expect(checkRenderedClaims("/elsewhere", "Unrelated copy.", [{ ...emergency, status }])).toEqual([]);
  });

  it.each([
    ["bold and italics", "**If** a friend gets a _strange_ message, **then** I warn them.", "If a friend gets a strange message, then I warn them."],
    ["a link", "Report it to [the bank](https://example.test/a_(b)) today.", "Report it to the bank today."],
    ["HTML", '<h2>Call</h2>\n <p><strong>Ring <a href="tel:101">101</a></strong>, then wait.</p>', "Call\n\nRing 101, then wait."],
  ])("finds pending wording registered with %s", (_name, wording, copy) => {
    expect(checkRenderedClaims("/guides/x", copy, [{ ...claim, wording, status: "pending-ben" }]).join()).toContain("CLM-123 is pending-ben");
    expect(checkRenderedClaims("/guides/x", copy, [{ ...claim, wording }])).toEqual([]);
  });

  it.each(["lines", "fixedParts", "scenes", "copy"])("finds the other wording a pending claim holds in %s, unless an approved claim has it too", (field) => {
    const held = { ...claim, id: "CLM-124", wording: "Something else entirely.", status: "pending-ben", [field]: ["Open the app", "Ask them to open the app."] };
    const copy = "First, open the app. Ask them to open the app.";
    expect(checkRenderedClaims("/guides/x", copy, [held])).toEqual(['/guides/x: CLM-124 is pending-ben: "ask them to open the app."']);
    expect(checkRenderedClaims("/guides/x", copy, [held, { ...claim, wording: "First, open the app. Ask them to open the app." }])).toEqual([]);
  });

  it("checks the actual first-hour figure, even when the number stays the same but the claim changes", () => {
    // Held or not, the figure is checked against its claim on /first-hour: its own approved words pass, and the same
    // figure in changed words fails.
    const real = claims.find((c) => c.id === "CLM-008")!.wording;
    expect(real).toContain("lost £576.4 million");
    expect(checkRenderedClaims("/first-hour", real, claims)).toEqual([]);
    expect(checkRenderedClaims("/first-hour", real.replace("lost £", "saved £"), claims).join()).toContain("£576.4 million");
    const copy = renderToStaticMarkup(FirstHour()).replace(/<[^>]+>/g, " ");
    // The rebuilt page (lib/safety/help-pages-held.ts) leaves the figure out on purpose, so there it must not come back unnoticed.
    if (!helpPagesHeld()) {
      expect(copy).not.toMatch(/£576\.4|million/);
      expect(checkRenderedClaims("/first-hour", copy + " Families lost £576.4 million more.", claims).join()).toContain("£576.4 million");
      expect(checkRenderedClaims("/first-hour", copy, claims)).toEqual([]);
      return;
    }
    expect(copy).toContain("£576.4 million");
    expect(checkRenderedClaims("/first-hour", copy, claims)).toEqual([]);
    expect(checkRenderedClaims("/first-hour", copy.replace("lost £", "saved £"), claims).join()).toContain("£576.4 million");
  });

  it("requires approved wording around each occurrence on this surface", () => {
    const copy = "Losses rose\u00a012.5%.";
    expect(checkRenderedClaims("/", copy + " " + copy, [claim])).toEqual([]);
    expect(checkRenderedClaims("/", copy + " We saved 12.5%.", [claim])).toHaveLength(1);
    expect(checkRenderedClaims("/pricing", copy, [claim]).join()).toContain("unregistered percentage");
    expect(checkRenderedClaims("/", copy, [{ ...claim, status: "pending-ben" }]).join()).toContain("pending-ben");
  });

  it.each(["72 per cent", "£2bn", "4 million", "1 in 4", "3 out of every 5", "2 times more"])(
    "flags an unregistered statistic of %s", (figure) => {
      expect(checkRenderedClaims("/start", figure, []).join()).toContain("/start: unregistered");
    },
  );

  it("does not flag ordinary ages, dates, prices or time limits", () => {
    expect(checkRenderedClaims("/", "Ages 8–10. £79 on 12 December 2026. 14 days.", [])).toEqual([]);
  });

  it.each(["KeepWise keeps your family safe.", "You're fully protected.", "Expert-reviewed.", "We detect scams.", "Our scam detector.", "Results guaranteed."])(
    "rejects a forbidden product claim without a register entry: %s", (copy) => {
      expect(checkRenderedClaims("/", copy, []).join()).toContain("forbidden claim");
    },
  );

  it("distinguishes disclaimers and instructions from promises", () => {
    const copy = "We don't detect scams. It isn't a guarantee. Check they are safe. PIN-protected controls.";
    expect(checkRenderedClaims("/", copy, [])).toEqual([]);
    expect(checkRenderedClaims("/", copy + " We detect scams.", [])).toHaveLength(1);
  });

  it("supplies usable fictional answers before visiting /plan and checks the assembled plan", async () => {
    const url = "http://localhost:3100/plan";
    let html = "";
    let ready = false;
    const page = {
      goto: async (to: string) => { expect(to).toBe("http://localhost:3100/start"); return { ok: () => true }; },
      waitForURL: async (to: string) => { expect(to).toBe(url); expect(html).toContain("data-pairing"); },
      url: () => url,
      locator: (selector: string) => ({
        waitFor: async () => { ready = selector === "[data-pairing]"; },
        setInputFiles: async ({ buffer }: { buffer: Buffer }) => {
          const plan = assemblePlan(publicFacts, parseAnswersFile(buffer.toString())!, "2026-12-13");
          html = renderToStaticMarkup(FirstPhonePlanView({ plan, isMember: false, sales: true }));
        },
        innerText: async () => ready ? html.replace(/<[^>]+>/g, " ") : "",
      }),
    };
    expect(await checkPage(page, url, "/plan", claims)).toEqual([]);
  });

  it("checks the rendered body and fails closed on missing, redirected or empty pages", async () => {
    const base = "http://localhost:3100";
    const run = (copy: string, status = 200, path = "/") => checkPage({
      goto: async () => ({ ok: () => status === 200, status: () => status }),
      url: () => base + path,
      locator: (selector: string) => ({ innerText: async () => selector === "body" ? copy : "" }),
    }, base, "/", []);
    expect((await run("Up 42%.")).join()).toContain("42%");
    expect((await run("Error", 500)).join()).toContain("HTTP 500");
    expect((await run("Sign in", 200, "/sign-in")).join()).toContain("landed on");
    expect((await run("  ")).join()).toContain("empty");
    expect((await run("This page couldn\u2019t load\nA server error occurred. Reload to try again.")).join()).toContain("crashed");
    // The words come from Next. If an upgrade changes them, change CRASH_COPY too.
    expect(readFileSync("node_modules/next/dist/client/components/builtin/app-error.js", "utf8")).toContain(CRASH_COPY);
    expect(readFileSync("node_modules/next/dist/client/components/builtin/global-error.js", "utf8")).toContain(CRASH_COPY);
  });
});
