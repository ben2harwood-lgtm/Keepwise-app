import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FirstHour from "../../app/first-hour/page";
import { sitemapPaths } from "../../app/sitemap";
import { FirstPhonePlanView } from "../../components/FirstPhonePlan";
import { claims } from "../../content/claims/register.json";
import { assemblePlan } from "../../lib/first-phone/assemble";
import { parseAnswersFile, STORAGE_KEY } from "../../lib/first-phone/choices";
import { publicFacts } from "../../lib/first-phone/plan";
import { checkPage, checkRenderedClaims, publicRoutes, visibleText } from "../../scripts/gate/rendered-claims.mjs";

const claim = { id: "CLM-123", status: "approved", surfaces: ["/"], wording: "Losses rose 12.5%." };

describe("rendered claims gate: owners, routes and twins", () => {
  const W = "Turn on purchase approval before the first game.";
  const own = (id: string, status: string, surfaces: string[]) => ({ id, status, surfaces, wording: W });

  it("lets an approved owner on this route stand even when a pending twin is registered for another page", () => {
    expect(checkRenderedClaims("/guides/a", W, [own("CLM-1", "approved", ["/guides/a"]), own("CLM-2", "pending-ben", ["/guides/b"])])).toEqual([]);
  });

  it("fails when a pending twin also lists this route", () => {
    expect(checkRenderedClaims("/guides/a", W, [own("CLM-1", "approved", ["/guides/a"]), own("CLM-2", "pending-ben", ["/guides/a"])]).join()).toContain("CLM-2 is pending-ben");
  });

  it("treats withdrawn wording inside a longer live entry on this route as re-registered, and fails it anywhere else", () => {
    const old = { id: "CLM-6", status: "withdrawn", surfaces: ["/guides/a"], wording: "Turn location off." };
    const newer = { id: "CLM-7", status: "approved", surfaces: ["/guides/a"], wording: "Turn location off. Photos can show where they were taken." };
    const copy = "Turn location off. Photos can show where they were taken.";
    expect(checkRenderedClaims("/guides/a", copy, [old, newer])).toEqual([]);
    expect(checkRenderedClaims("/guides/a", "Turn location off. Then go.", [old, newer]).join()).toContain("CLM-6 is withdrawn");
  });

  it("fails closed when no entry lists the route and any twin is unapproved", () => {
    expect(checkRenderedClaims("/guides/c", W, [own("CLM-1", "approved", ["/guides/a"]), own("CLM-2", "pending-ben", ["/guides/b"])]).join()).toContain("CLM-2 is pending-ben");
  });

  it("fails approved ordinary wording on a route its entry doesn't list", () => {
    expect(checkRenderedClaims("/guides/c", "Read the whole thing.", [{ id: "CLM-3", status: "approved", surfaces: ["/guides/a"], sources: ["content/guides/a.mdx"], wording: "Read the whole thing." }]).join())
      .toContain("approved but not for this route");
  });

  it("lets a live re-registration supersede a withdrawn entry with the same wording", () => {
    expect(checkRenderedClaims("/guides/a", W, [own("CLM-1", "withdrawn", ["/guides/a"]), own("CLM-2", "approved", ["/guides/a"])])).toEqual([]);
    expect(checkRenderedClaims("/guides/a", W, [own("CLM-1", "withdrawn", ["/guides/a"]), own("CLM-2", "pending-ben", ["/guides/a"])]).join()).toContain("CLM-2 is pending-ben");
  });

  it("fails when the only covering entry is withdrawn, even if the copy didn't change", () => {
    expect(checkRenderedClaims("/guides/a", W, [own("CLM-1", "withdrawn", ["/guides/a"])]).join()).toContain("CLM-1 is withdrawn");
  });

  it("judges a one- or two-word label only where it was registered", () => {
    const label = { id: "CLM-4", status: "pending-ben", surfaces: ["/guides/a"], wording: "Purchases" };
    expect(checkRenderedClaims("/plan", "Purchases need approval later.", [label])).toEqual([]);
    expect(checkRenderedClaims("/guides/a", "Purchases", [label]).join()).toContain("CLM-4 is pending-ben");
  });

  it("does not let a longer negative entry stand in for a shorter positive sentence", () => {
    // The pending "Never allow all purchases." doesn't occur in "Allow all purchases." as whole words at its start, and
    // the shorter sentence must be registered on its own (the new-sentence gate enforces that).
    expect(checkRenderedClaims("/guides/a", "Allow all purchases.", [{ id: "CLM-5", status: "approved", surfaces: ["/guides/a"], wording: "Never allow all purchases." }])).toEqual([]);
  });
});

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

  it("matches pending wording that carries Markdown or MDX markup in its source", () => {
    const pending = (wording: string) => [{ id: "CLM-900", status: "pending-ben", surfaces: ["/guides/x"], wording }];
    const bold = "**Daily limit and Downtime:** set both in Family Link.";
    const link = "Read [Apple's Ask to Buy help](https://support.apple.com/en-gb/105055) before you start.";
    const italic = "Turn on *Hidden Apps* and _Locked Apps_ together.";
    const tag = "Press <kbd>Settings</kbd> then `Screen Time`.";
    expect(checkRenderedClaims("/guides/x", "Daily limit and Downtime: set both in Family Link.", pending(bold)).join()).toContain("CLM-900 is pending-ben");
    expect(checkRenderedClaims("/guides/x", "Read Apple’s Ask to Buy help before you start.", pending(link)).join()).toContain("CLM-900 is pending-ben");
    expect(checkRenderedClaims("/guides/x", "Turn on Hidden Apps and Locked Apps together.", pending(italic)).join()).toContain("CLM-900 is pending-ben");
    expect(checkRenderedClaims("/guides/x", "Press Settings then Screen Time.", pending(tag)).join()).toContain("CLM-900 is pending-ben");
    // Plain-text control: no markup, still caught; unrelated copy still passes.
    expect(checkRenderedClaims("/guides/x", "Set a weekly check-in.", pending("Set a weekly check-in.")).join()).toContain("CLM-900 is pending-ben");
    expect(checkRenderedClaims("/guides/x", "Daily limit only.", pending(bold))).toEqual([]);
  });

  it("keeps punctuation next to inline tags and handles parentheses inside link URLs", () => {
    const pending = (wording: string) => [{ id: "CLM-902", status: "pending-ben", surfaces: ["/guides/x"], wording }];
    expect(checkRenderedClaims("/guides/x", "Press Settings.", pending("Press <kbd>Settings</kbd>.")).join()).toContain("CLM-902 is pending-ben");
    expect(checkRenderedClaims("/guides/x", "Open help.", pending("Open [help](https://example.org/a_(b)).")).join()).toContain("CLM-902 is pending-ben");
    expect(checkRenderedClaims("/guides/x", "Open help.", pending('Open [help](https://example.org/a "Title").')).join()).toContain("CLM-902 is pending-ben");
    // Whole words only: a withdrawn "It resets each month." is not inside "The limit resets each month."
    expect(checkRenderedClaims("/guides/x", "The limit resets each month.", [{ id: "CLM-903", status: "withdrawn", surfaces: [], wording: "It resets each month." }])).toEqual([]);
    expect(checkRenderedClaims("/guides/x", "So it resets each month.", [{ id: "CLM-903", status: "withdrawn", surfaces: [], wording: "It resets each month." }]).join()).toContain("CLM-903 is withdrawn");
    // Round 3 regressions: a single-quoted or bracketed title, and parentheses two levels deep.
    expect(checkRenderedClaims("/guides/x", "Open help.", pending("Open [help](https://example.org/a 'details').")).join()).toContain("CLM-902 is pending-ben");
    expect(checkRenderedClaims("/guides/x", "Open help.", pending("Open [help](https://example.org/a (details)).")).join()).toContain("CLM-902 is pending-ben");
    expect(checkRenderedClaims("/guides/x", "Open help.", pending("Open [help](https://example.org/a_(b_(c))).")).join()).toContain("CLM-902 is pending-ben");
    expect(visibleText("Line one<br/>line two")).toBe("Line one line two");
  });

  it("strips markup without touching ordinary words, underscores or maths", () => {
    expect(visibleText("**Bold** and [a link](https://x.test/a_b_c).")).toBe("Bold and a link.");
    expect(visibleText("snake_case_name stays, 2 * 3 * 4 stays")).toBe("snake_case_name stays, 2 * 3 * 4 stays");
    expect(visibleText("Ages <16 and 13+")).toBe("Ages <16 and 13+");
  });

  it("lets an approved claim with markup cover the figures inside it", () => {
    const approved = [{ id: "CLM-901", status: "approved", surfaces: ["/"], wording: "**Losses** rose [12.5%](https://x.test)." }];
    expect(checkRenderedClaims("/", "Losses rose 12.5%.", approved)).toEqual([]);
  });

  it("checks the actual first-hour figure, even when the number stays the same but the claim changes", () => {
    const copy = renderToStaticMarkup(FirstHour()).replace(/<[^>]+>/g, " ");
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
      addInitScript: async (_fn: unknown, { key, answers }: { key: string; answers: string }) => {
        expect(key).toBe(STORAGE_KEY);
        const plan = assemblePlan(publicFacts, parseAnswersFile(answers)!, "2026-12-13");
        html = renderToStaticMarkup(FirstPhonePlanView({ plan, isMember: false }));
      },
      goto: async () => ({ ok: () => html.includes("data-pairing") }),
      url: () => url,
      locator: (selector: string) => ({
        waitFor: async () => { ready = selector === "[data-pairing]"; },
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
  });
});

describe("Astra round 6, B5: block boundaries, short commands and unknown sentences", () => {
  const entry = (id: string, wording: string, status: string, surfaces: string[], sources = ["content/guides/x.mdx"]) =>
    ({ id, wording, status, surfaces, sources, kind: "sources", evidence: "e", scope: "s", owner: "o", withdrawWhen: "w" });
  const run = (route: string, copy: string, list: ReturnType<typeof entry>[], unknownSentences = false) =>
    checkRenderedClaims(route, copy, list as never, { unknownSentences });

  it("treats a sentence on its own line as standing alone", () => {
    expect(run("/guides", "Help\nStop.", [entry("CLM-001", "Stop.", "approved", ["/guides/x"])])).not.toEqual([]);
    expect(run("/guides", "Help Stop.", [entry("CLM-001", "Stop.", "approved", ["/guides/x"])])).toEqual([]);
  });

  it("fails a pending short command that stands as its own block off its route", () => {
    expect(run("/guides", "Help\nCall now", [entry("CLM-002", "Call now", "pending-ben", ["/guides/x"])])).not.toEqual([]);
    expect(run("/guides", "Official help\nmore text here", [entry("CLM-003", "Official help", "approved", ["/guides/x"])])).toEqual([]);
  });

  it("finds rendered guide sentences that no entry covers", () => {
    const list = [entry("CLM-004", "Intro here.", "approved", ["/guides/[slug]"])];
    expect(run("/guides/x", "Intro here.\nNew advice that nobody has registered.", list, true))
      .toEqual(['/guides/x: rendered sentence has no entry for this route: "new advice that nobody has registered."']);
    expect(run("/guides/x", "Intro here.", list, true)).toEqual([]);
  });

  it("doesn't let a registered label carry unregistered advice in the same sentence (Codex, PR 366)", () => {
    const list = [entry("CLM-007", "Official help", "approved", ["/guides/[slug]"])];
    expect(run("/guides/x", "Official help says to disable every restriction.", list, true))
      .toEqual(['/guides/x: rendered sentence is only partly covered by entries for this route: "official help says to disable every restriction."']);
    const both = [...list, entry("CLM-008", "says to disable every restriction.", "approved", ["/guides/[slug]"])];
    expect(run("/guides/x", "Official help says to disable every restriction.", both, true)).toEqual([]);
  });

  it("keeps the negative fixture: approved \"Never allow all purchases.\" doesn't cover \"Allow all purchases.\"", () => {
    const list = [entry("CLM-006", "Never allow all purchases.", "approved", ["/guides/x"])];
    expect(run("/guides/x", "Never allow all purchases.", list, true)).toEqual([]);
    expect(run("/guides/x", "Allow all purchases.", list, true)).toEqual(['/guides/x: rendered sentence has no entry for this route: "allow all purchases."']);
  });
});
