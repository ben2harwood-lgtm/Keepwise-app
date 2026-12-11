import { describe, expect, it } from "vitest";
import { checkLink, checkLinksInText, findLinks } from "../../features/check-anything/logic/links";

const level = (address: string, message = "") => checkLink(address, message)?.level;
const findings = (address: string, message = "") => checkLink(address, message)?.findings ?? [];

describe("Check anything: links", () => {
  it.each([
    "https://royalmail-redelivery.info/track",
    "royalmail.com.parcel-fee.co/pay",
    "http://secure-hmrc-refund.com",
    "https://paypa1.com/login",
    "https://amaz0n-account.co.uk",
    "https://www.royalmial.com",
    "https://evri-parcel.help/fee",
    "https://dvla-vehicle-tax.uk/renew",
    "https://natwest.secure-login.app",
    "https://www.gov.uk-tax-refund.com",
  ])("warns when %s borrows an organisation's name", (address) => {
    expect(level(address)).toBe("warning");
    expect(findings(address).some((f) => f === "brand-name-elsewhere" || f === "brand-lookalike")).toBe(true);
  });

  it.each([
    ["https://www.royalmail.com/track-your-item", "Royal Mail"],
    ["https://www.gov.uk/check-vehicle-tax", "GOV.UK"],
    ["https://www.tax.service.gov.uk/account", "GOV.UK"],
    ["https://www.paypal.com/signin", "PayPal"],
    ["https://www.amazon.co.uk/gp/your-account", "Amazon"],
    ["https://www.nhs.uk/nhs-app/", "the NHS"],
    ["https://www.evri.com/track-a-parcel", "Evri"],
  ])("recognises %s as the organisation's own address without calling it safe", (address, brand) => {
    const result = checkLink(address);
    expect(result?.level).toBe("official");
    expect(result?.brand).toBe(brand);
  });

  it("does not flag ordinary sites that merely contain a short name", () => {
    expect(level("https://www.pineapple-recipes.co.uk")).toBe("unknown");
    expect(level("https://www.lloydspharmacy.com")).toBe("unknown");
    expect(level("https://www.skyscanner.net")).toBe("unknown");
    expect(level("https://www.bbc.co.uk/news")).toBe("unknown");
  });

  it("explains tricks in the shape of an address", () => {
    expect(findings("https://www.barclays.co.uk@evil.example/login")).toContain("user-info");
    expect(findings("http://192.168.10.4/pay")).toContain("ip-address");
    expect(findings("https://bit.ly/3abcXYZ")).toContain("shortener");
    expect(level("https://bit.ly/3abcXYZ")).toBe("check");
    expect(findings("https://xn--pypal-4ve.com")).toContain("lookalike-characters");
    expect(findings("https://pаypal.com")).toContain("lookalike-characters"); // Cyrillic а
  });

  it("notes when the message names an organisation but the link goes elsewhere", () => {
    const result = checkLink("https://track-parcels.example", "Royal Mail: your parcel is waiting.");
    expect(result?.findings).toContain("mentioned-brand-elsewhere");
    expect(result?.brand).toBe("Royal Mail");
    expect(result?.level).toBe("check");
  });

  it("finds links in text, but not email addresses, prices or file names", () => {
    const text = "Pay £1.45 at https://rm-fee.example/x. Email help@royalmail.com or open photo.jpg, then www.evri-fee.co.uk.";
    expect(findLinks(text).map((l) => l.text)).toEqual(["https://rm-fee.example/x", "www.evri-fee.co.uk"]);
    const { links } = checkLinksInText(text);
    expect(text.slice(links[0].start, links[0].end)).toBe("https://rm-fee.example/x");
  });

  it("reads every link in a message of normal length, and says when it had to stop", () => {
    const thirty = Array.from({ length: 30 }, (_, i) => `site${i}.example`).join(" ");
    expect(findLinks(thirty)).toHaveLength(30);
    const many = Array.from({ length: 250 }, (_, i) => `s${i}.uk`).join(" ");
    expect(checkLinksInText(many).truncated).toBe(true);
  });

  it("reads the whole address when text before an @ poses as the host (Codex review)", () => {
    const [link] = findLinks("Sign in: paypal.com:443@evil.example/login");
    expect(link.text).toBe("paypal.com:443@evil.example/login");
    const result = checkLink(link.text);
    expect(result?.host).toBe("evil.example");
    expect(result?.findings).toContain("user-info");
    expect(result?.level).toBe("warning");
    expect(findLinks("paypal.com@evil.example/login")[0].text).toBe("paypal.com@evil.example/login");
    expect(findLinks("Email john.smith@gmail.com or help@royalmail.com")).toEqual([]);
  });

  it("keeps explicit links to IP addresses written without dots (Codex review)", () => {
    expect(findLinks("Go to https://[2001:db8::1]/login now")).toHaveLength(1);
    expect(checkLink("https://[2001:db8::1]/login")?.findings).toContain("ip-address");
    expect(findLinks("Visit https://[2001:db8::1]").map((l) => l.text)).toEqual(["https://[2001:db8::1]"]);
    expect(findLinks("Visit https://[2001:db8::1].").map((l) => l.text)).toEqual(["https://[2001:db8::1]"]);
    expect(findLinks("(see https://bit.ly/abc).").map((l) => l.text)).toEqual(["https://bit.ly/abc"]);
    expect(findLinks("Go to https://2130706433/ now")).toHaveLength(1);
    expect(checkLink("https://2130706433/")?.findings).toContain("ip-address");
  });

  it("reads hosts with international letters and full-width dots whole (Codex review)", () => {
    expect(findLinks("Log in at pаypal.com today").map((l) => l.text)).toEqual(["pаypal.com"]);
    expect(checkLink("pаypal.com")?.level).toBe("warning");
    const joined = findLinks("Open paypal.com\u3002evil.example now");
    expect(joined).toHaveLength(1);
    const result = checkLink(joined[0].text);
    expect(result?.host).toBe("paypal.com.evil.example");
    expect(result?.level).not.toBe("official");
  });
});

describe("links: combining marks (Codex review of 3d7318a)", () => {
  it("reads the whole host and never certifies the official-looking part", async () => {
    const { checkLinksInText } = await import("../../features/check-anything/logic/links");
    for (const text of ["Log in at paypal.coḿ.evil.example now", "Log in at payṕal.com now", "https://paypal.coḿ.evil.example/login"]) {
      const { links } = checkLinksInText(text);
      expect(links.length, text).toBeGreaterThan(0);
      for (const link of links) {
        expect(link.findings, text).not.toContain("official");
        expect(link.level, text).toBe("warning");
      }
    }
  });
});
