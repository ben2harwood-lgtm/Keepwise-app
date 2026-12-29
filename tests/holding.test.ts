import { SUBSCRIPTION_BILLING_READY } from "../lib/account-release.mjs";
import { correctionsHeld } from "../lib/opening-holds";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { HOLDING_PRIVACY, holdingPrivacyHeld } from "../lib/holding-privacy";
import { PRIVACY_VERIFICATION } from "../lib/privacy-verification";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLDING_COPY, holdingHtml, holdingOn } from "../lib/holding";
import { middleware } from "../middleware";
import { cookiesOf } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("adult");

// These tests are about the setting and the release. tests/opening-holds.test.ts covers corrections that still wait.
vi.mock("../lib/opening-holds", async original => ({ ...(await original<object>()), correctionsHeld: () => [], codeWordWaits: () => false, helpWaits: () => false }));

const visit = (path: string, headers: Record<string, string> = {}, method = "GET", origin = "https://keepwise.uk") =>
  middleware(new NextRequest(origin + path, { method, headers: { host: new URL(origin).host, ...headers } }));
const kind = async (response: Response) => response.headers.get("x-middleware-next") === "1" ? "site"
  : response.status === 404 ? "closed" : (await response.text()).includes("KeepWise is opening soon") ? "holding" : response.status;

beforeEach(() => {
  for (const key of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) vi.stubEnv(key, "");
  vi.stubEnv("KEEPWISE_RELEASE", "r0m"); vi.stubEnv("KEEPWISE_HOLDING", "1"); vi.stubEnv("KEEPWISE_READY", "1");
});
afterEach(() => vi.unstubAllEnvs());

describe("the quiet opening", () => {
  it.each(["/", "/what-you-get", "/guides", "/topics/scams", "/library", "/start", "/no-such-page"])("shows a visitor the holding page at %s", async (path) => {
    const response = await visit(path);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("vary")).toContain("Cookie");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(await kind(response)).toBe("holding");
  });
  it.each(["/sign-in", "/privacy", "/terms", "/trust", "/account/delete", "/account", "/emergency", "/first-hour", "/code-word",
    "/guides/picture-help", "/emails/unsubscribe", "/founding", "/api/billing/webhook", "/icon.svg",
    "/fonts/manrope-var.woff2"])("keeps %s open", async (path) => {
    const response = await visit(path);
    expect(await kind(response)).toBe("site");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
  });
  it.each([["the iPhone app", { "user-agent": "Safari KeepWiseApp/1 (ios)" }], ["the Android app", { "user-agent": "KeepWiseApp/1 (android)" }],
    ["a signed-in adult", { cookie: `${HERE.current}; ${HERE.session}=a.b.c` }]])("shows %s the real site", async (_, headers) => {
    expect(await kind(await visit("/", headers))).toBe("site");
    expect(await kind(await visit("/what-you-get", headers))).toBe("site");
  });
  it("lets no cache keep a hidden page shown to the app or a member", async () => {
    const known: Record<string, string>[] = [{ "user-agent": "KeepWiseApp/1 (ios)" }, { cookie: `${HERE.current}; ${HERE.session}=a.b.c` }];
    for (const headers of known) {
      for (const path of ["/", "/guides", "/topics/scams", "/what-you-get", "/library"]) {
        expect((await visit(path, headers)).headers.get("cache-control"), path).toBe("no-store");
      }
      for (const path of ["/privacy", "/emergency", "/fonts/manrope-var.woff2"]) {
        expect((await visit(path, headers)).headers.get("cache-control"), path).toBeNull();
      }
    }
    vi.stubEnv("KEEPWISE_HOLDING", "off");
    expect((await visit("/")).headers.get("cache-control")).toBeNull();
  });
  it("judges a request that arrives without its host by the Worker's own address", async () => {
    vi.stubEnv("KEEPWISE_HOLDING", "");
    const bare = () => middleware(new NextRequest("https://internal.invalid/"));
    expect(await kind(await bare())).toBe("site");
    vi.stubEnv("APP_URL", "https://keepwise.uk");
    expect(await kind(await bare())).toBe("holding");
  });
  it.each(["https://keepwise.uk", "https://www.keepwise.uk"])("treats %s as the real site when the holding setting is missing or sales are early", async address => {
    expect(holdingOn(new URL(address).host)).toBe(true);
    for (const value of ["", "off"]) {
      vi.stubEnv("KEEPWISE_HOLDING", value); vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("APP_URL", address);
      // "off" opens the real site on r1 only once live buying is ready in code and no correction is held (this build is ready).
      const opens = value === "off" && SUBSCRIPTION_BILLING_READY && correctionsHeld().length === 0;
      expect(holdingOn(new URL(address).host), value).toBe(!opens);
      expect(holdingOn(null), value).toBe(!opens);
    }
  });
  it("keeps the real address closed while the sales release can't sell yet", async () => {
    vi.stubEnv("KEEPWISE_HOLDING", "off"); vi.stubEnv("APP_URL", "https://keepwise.uk"); vi.stubEnv("KEEPWISE_RELEASE", "r1");
    if (SUBSCRIPTION_BILLING_READY && correctionsHeld().length === 0) {
      // Live buying is ready in code and nothing is held: the sales release opens the real address, pricing included.
      expect(await kind(await visit("/"))).toBe("site");
      expect(await kind(await visit("/pricing"))).toBe("site");
    } else {
      expect(await kind(await visit("/"))).toBe("holding");
      expect(await kind(await visit("/pricing"))).not.toBe("site");
    }
    expect(await kind(await visit("/emergency"))).toBe("site");
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    expect(await kind(await visit("/"))).toBe("site");
    // A rehearsal on another address still opens.
    vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("APP_URL", "https://rehearsal.example");
    expect(await kind(await visit("/", {}, "GET", "https://rehearsal.example"))).toBe("site");
  });
  it.each(["r0", "r0m", "r1"])("sells nothing to anyone in %s", async (release) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    // Gifts already bought stay reachable to their signed-in buyer (Astra roll-96 Q01 J01-3). The POST sells none here: giftSalesAvailable asks holdingOn.
    for (const path of ["/gift", "/api/billing/gift"]) expect(await kind(await visit(path, { cookie: `${HERE.current}; ${HERE.session}=a.b.c` }))).toBe(release === "r0" ? "closed" : "site");
    for (const path of ["/pricing", "/checkout/system", "/api/billing/checkout"]) {
      expect(await kind(await visit(path, { cookie: `${HERE.current}; ${HERE.session}=a.b.c` }))).toBe("closed");
      expect(["closed", "holding"]).toContain(await kind(await visit(path)));
    }
    expect(await kind(await visit("/api/billing/checkout", {}, "POST"))).toBe("closed");
  });
  it.each(["off", " OFF "])("opens keepwise.uk only for the setting %j", async (value) => {
    vi.stubEnv("KEEPWISE_HOLDING", value);
    const response = await visit("/");
    expect(await kind(response)).toBe("site");
    expect(response.headers.get("x-robots-tag")).toBeNull();
  });
  it.each(["", "0", "false", "of", "open"])("stays closed on keepwise.uk when the setting is %j", async (value) => {
    vi.stubEnv("KEEPWISE_HOLDING", value);
    for (const host of ["keepwise.uk", "KEEPWISE.UK:443", "keepwise.uk."]) expect(await kind(await visit("/", { host }))).toBe("holding");
    expect(await kind(await visit("/", {}, "GET", "http://localhost:3000"))).toBe("site"); // Test builds need no setting.
  });
  it("keeps a renewed sign-in on the real site, and signing in, signing out and leaving open", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    expect(await kind(await visit("/plan", { cookie: `${HERE.current}; ${HERE.renew}=${"a".repeat(32)}.x; ${HERE.kept}=${"a".repeat(32)}` }))).toBe("site");
    for (const path of ["/auth/request", "/auth/sign-out", "/auth/sign-out-everywhere", "/auth/delete-account",
      "/api/account/membership", "/api/account/refund", "/api/ops/notices", "/api/ops/retention"]) {
      expect(await kind(await visit(path, {}, "POST"))).toBe("site");
    }
  });
  it("never replaces the preview site, and never lets a preview open the real address", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", ""); vi.stubEnv("KEEPWISE_PREVIEW", "1");
    vi.stubEnv("APP_URL", "https://keepwise-preview.example.workers.dev");
    expect(await kind(await visit("/", { host: "keepwise-preview.example.workers.dev" }))).toBe("site");
    expect(await kind(await visit("/", { host: "keepwise.uk" }))).toBe("holding");
  });
  it("stays closed at every address of the Worker that is set up for keepwise.uk", async () => {
    vi.stubEnv("APP_URL", "https://keepwise.uk"); vi.stubEnv("KEEPWISE_READY", "");
    for (const value of ["", "of", "off"]) {
      vi.stubEnv("KEEPWISE_HOLDING", value);
      for (const host of ["app.keepwise.uk", "keepwise.co.uk", "keepwise.example.workers.dev"]) expect(holdingOn(host), `${value} ${host}`).toBe(true);
    }
  });
  it("offers sign-in only where the release has it", () => {
    expect(holdingHtml()).toContain('href="/sign-in"');
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    expect(holdingHtml()).not.toContain('href="/sign-in"');
  });
  it("offers nothing that an unchecked build at the real address wouldn't open (roll-102 Q06 J01-8)", () => {
    expect(holdingHtml(true).match(/href="(?!\/icon|\/fonts)[^"]+"/g)).toEqual(['href="mailto:hello@keepwise.uk"', 'href="/emergency"']);
  });
  it("says who gets a visitor's details once that line is approved, and not before (roll-106 Q11 J01-6)", async () => {
    const { claims } = JSON.parse(readFileSync("content/claims/register.json", "utf8")) as { claims: { id: string; wording: string; lines?: string[]; status: string }[] };
    const row = claims.find(({ id }) => id === HOLDING_PRIVACY.id)!;
    expect(row).toMatchObject({ wording: HOLDING_PRIVACY.wording, lines: [HOLDING_PRIVACY.objection] });
    if (!HOLDING_PRIVACY.held) expect(row.status).toBe("approved");
    const was = HOLDING_PRIVACY.held, words = PRIVACY_VERIFICATION.supportInboxWords;
    try {
      // Not before we know what protects emails Zoho handles outside the UK, whatever the switch says (roll-115 Q04 J01-2).
      HOLDING_PRIVACY.held = false; PRIVACY_VERIFICATION.supportInboxWords = null;
      expect(holdingPrivacyHeld()).toBe(true);
      expect(holdingHtml()).not.toContain(HOLDING_PRIVACY.wording);
      PRIVACY_VERIFICATION.supportInboxWords = "Made-up words on what protects the inbox.";
      expect(holdingHtml()).toContain(`${HOLDING_PRIVACY.wording} Made-up words on what protects the inbox.`);
      // The right to object stands in a paragraph of its own.
      expect(holdingHtml()).toContain(`>${HOLDING_PRIVACY.objection}</p>`);
      for (const held of [true, false]) { HOLDING_PRIVACY.held = held; for (const urgent of [true, false]) expect(holdingHtml(urgent).includes(HOLDING_PRIVACY.wording)).toBe(!held); }
    } finally { HOLDING_PRIVACY.held = was; PRIVACY_VERIFICATION.supportInboxWords = words; }
  });
  it("shows only the words Ben approved, and loads nothing from elsewhere", () => {
    const register = JSON.parse(readFileSync("content/claims/register.json", "utf8"));
    const rows = (Array.isArray(register) ? register : register.claims) as { id: string; wording: string; status: string; approvedBy?: string }[];
    for (const { id, wording } of Object.values(HOLDING_COPY)) {
      expect(rows.find(row => row.id === id)).toMatchObject({ wording, status: "approved", approvedBy: "Ben" });
    }
    const words = holdingHtml().replace(/<head>[\s\S]*<\/head>/, "").replace(/<[^>]+>/g, "|").split("|").map(s => s.trim()).filter(Boolean);
    expect(words).toEqual(["KeepWise", HOLDING_COPY.heading.wording, HOLDING_COPY.text.wording, ...(holdingPrivacyHeld() ? [] : [`${HOLDING_PRIVACY.wording} ${PRIVACY_VERIFICATION.supportInboxWords}`, HOLDING_PRIVACY.objection]), ...HOLDING_COPY.links.wording.split(" · ")]);
    expect(holdingHtml()).not.toMatch(/<script|https?:\/\/(?!www\.w3\.org)/);
  });
});

describe("one address", () => {
  it.each(["GET", "POST"])("forwards www to keepwise.uk for %s, keeping the path", async (method) => {
    for (const holding of ["1", ""]) {
      vi.stubEnv("KEEPWISE_HOLDING", holding);
      const response = await visit("/sign-in?next=%2Faccount", {}, method, "https://www.keepwise.uk");
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe("https://keepwise.uk/sign-in?next=%2Faccount");
    }
  });
  it("can't be used to forward somewhere else", async () => {
    const response = await visit("//example.com/x", {}, "GET", "https://www.keepwise.uk");
    expect(new URL(response.headers.get("location")!).host).toBe("keepwise.uk");
  });
});
