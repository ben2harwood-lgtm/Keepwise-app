import { describe, expect, it } from "vitest";
import { registrableDomain } from "../../../features/link-and-qr/logic/domain";
import { readLink as explainAddress } from "../../../features/link-and-qr/logic/sender";
import { UNSURE_MAIN, linkNextStep, reportAddress } from "../../../features/link-and-qr/ui/report";

const lines = (address: string, from = "") => reportAddress(explainAddress(address, from)).lines;

describe("registrable domain", () => {
  it.each([
    ["royalmail-redelivery.co.pay-info.top", "pay-info.top"],
    ["pay-info.top", "pay-info.top"],
    ["bbc.co.uk", "bbc.co.uk"],
    ["news.bbc.co.uk.", "bbc.co.uk"],
    ["www.tax.service.gov.uk", "service.gov.uk"],
    ["assets.publishing.service.gov.uk", "service.gov.uk"],
    ["www.gov.uk", "www.gov.uk"],
    ["gov.uk", "gov.uk"],
    ["www.nhs.uk", "www.nhs.uk"],
    ["portal.st-marys.kent.sch.uk", "st-marys.kent.sch.uk"],
    ["a.b.example.org", "example.org"],
    ["login.example.xyz", "example.xyz"],
    ["www.example.uk", "example.uk"],
    ["royalmail.someone.github.io", "someone.github.io"],
    ["xn--bcher-kva.example", "xn--bcher-kva.example"],
    ["login.xn--80ak6aa92e.com", "xn--80ak6aa92e.com"],
  ])("reads %s as %s", (host, domain) => {
    expect(registrableDomain(host)).toMatchObject({ domain, sure: true });
  });

  it.each(["shop.example.unlisted", "a.shop.co.ke", "www.example.br"])("says it is unsure about %s", (host) => {
    expect(registrableDomain(host)).toMatchObject({ domain: host, sure: false });
    const result = lines(`https://${host}/`);
    // The whole host leads, then the warning that its main part isn't known (Astra roll-109 Q03 J01-3).
    expect(result.slice(0, 2)).toEqual([`This link starts at ${host}.`, UNSURE_MAIN]);
    expect(reportAddress(explainAddress(`https://${host}/`)).details).toContain(`Full host name: ${host}`);
  });

  it("leads with the real destination, then the next step", () => {
    const result = lines("https://royalmail-redelivery.co.pay-info.top/track", "");
    expect(result.slice(0, 2)).toEqual(["This link starts at royalmail-redelivery.co.pay-info.top.", linkNextStep]);
    expect(result).toContain("The words in front of pay-info.top can say anything.");
    expect(result.at(-1)).toBe("That doesn't show who runs the site.");
  });

  it.each(["http://203.0.113.5/pay", "https://[2001:db8::1]/"])("has no domain for the IP address %s", (address) => {
    const result = explainAddress(address);
    expect(result).toMatchObject({ kind: "web", domain: null });
    expect(reportAddress(result).lines[0]).toMatch(/^This link starts at a numbered internet address, not a named site: /);
  });

  it("shows Punycode in its encoded form with a warning", () => {
    const result = lines("https://rоyalmail.com/", "Royal Mail"); // Cyrillic o
    expect(result[0]).toMatch(/^This link starts at xn--.*\.com\.$/);
    expect(result).toContain("The main web address may be a copy of “Royal Mail”, with letters changed or swapped for lookalikes. Fake links often do this.");
    expect(result.join(" ")).not.toContain("Some organisations use an address unlike their name.");
    expect(result.join(" ")).toContain("Some can look like other letters.");
  });
});

describe("matching a plain name", () => {
  it.each([
    ["https://royalmail-redelivery.co.pay-info.top/", "Royal Mail", "elsewhere"],
    ["https://pay-info.top/royal-mail/fee", "Royal Mail", "elsewhere"],
    ["https://pay-info.top/?c=Royal%20Mail", "royal mail", "elsewhere"],
    ["https://royalmail.com@pay-info.top/", "Royal Mail", "elsewhere"],
    ["https://pay-info.top/", "Royal Mail", "absent"],
    ["https://www.royalmail-fees.co.uk/", "Royal Mail", "main"],
    ["https://m-and-s.example/", "M&S", "main"],
    ["https://marksandspencer.example/", "Marks & Spencer", "main"],
    ["https://www.nhs.uk/", "NHS", "main"],
    ["https://ee.pay-info.top/", "EE", "elsewhere"],
    ["https://coffee.example/", "EE", "absent"],
    ["https://dvla.gov.uk.pay-info.top/", "DVLA", "elsewhere"],
    ["https://royalmail.example.unlisted/", "Royal Mail", "unsure"],
    ["https://pаypal.com/", "PayPal", "copy"], // Cyrillic a
    ["https://rnicrosoft.com/", "Microsoft", "copy"],
    ["https://royalrnail.co.uk/", "Royal Mail", "copy"],
    ["https://paypa1.com/login", "PayPal", "copy"],
    ["https://pay-info.top/", "PayPal", "absent"],
  ])("places the name for %s", (address, name, place) => {
    expect(explainAddress(address, name)).toMatchObject({
      kind: "web", name: { place }, expected: null, relationship: null, invalidExpected: false,
    });
  });

  it("accepts Royal Mail without an error and asks the parent to check the real address", () => {
    const result = lines("https://royalmail-redelivery.co.pay-info.top/", "Royal Mail");
    expect(result).toContain("“Royal Mail” is in this link, but not in the main web address. Fake links often do this.");
    expect(result).toContain("Check their real web address yourself.");
    expect(result).not.toContain("Enter a name, such as Royal Mail, or a web address.");
  });

  it("explains a name typed in the link box", () => {
    for (const name of ["Royal Mail", "DVLA"]) expect(explainAddress(name)).toEqual({ kind: "invalid", reason: "not-a-link" });
  });

  it("never calls a link safe, genuine or verified", () => {
    for (const [address, from] of [["https://royalmail.com/", "Royal Mail"], ["https://royalmail.com/", "royalmail.com"],
      ["https://pay-info.top/", "royalmail.com"]]) {
      const report = reportAddress(explainAddress(address, from));
      expect([...report.lines, ...report.details].join(" ")).not.toMatch(/\bsafe\b|genuine|verified/i);
      expect(report.lines).toContain("That doesn't show who runs the site.");
    }
  });
});

describe("lookalikes, public bodies and redirects", () => {
  it.each([["https://pаypal.com", "PayPal"], ["https://rnicrosoft.com", "Microsoft"], ["https://royalrnail.co.uk", "Royal Mail"]])(
    "never reassures about the lookalike %s", (address, name) => {
      const result = lines(address, name).join(" ");
      expect(result).toContain(`may be a copy of “${name}”`);
      expect(result).not.toContain("Some organisations use an address unlike their name.");
    });

  it("doesn't say anyone can register a gov.uk or nhs.uk address", () => {
    for (const [address, name, ending] of [["https://www.dvla.gov.uk/", "DVLA", "gov.uk"], ["https://www.nhs.uk/", "NHS", "nhs.uk"]]) {
      const result = lines(address, name);
      expect(result).toContain(`“${name}” is in the main web address. Registration is restricted for addresses ending in ${ending}, but that doesn’t confirm who runs this site. Check it is the one you expect.`);
      expect(result.join(" ")).not.toContain("Anyone can register");
    }
    expect(lines("https://royalmail-fees.co.uk/", "Royal Mail")).toContain("“Royal Mail” is in the main web address. Anyone can register an address with a name in it.");
  });

  it.each(["https://tinyurl.com/abc", "https://bit.ly/x1", "https://www.google.com/url?q=https://pay-info.top/", "https://example.com/out?url=https%3A%2F%2Fpay-info.top"])(
    "says %s may send you somewhere else", (address) => {
      const result = lines(address);
      // bit.ly has an ending this tool doesn't list, so it says it can't tell the site; the redirect line still follows.
      expect(result[0]).toMatch(/^This link starts at /);
      expect(result).toContain("It may send you on to another site, and we can't see where.");
    });

  it("doesn't flag an ordinary link as a redirect", () => {
    expect(lines("https://www.royalmail.com/track-your-item")).not.toContain("It may send you on to another site, and we can't see where.");
  });

  it("names the whole host when it can't tell which site, and says the start can say anything", () => {
    const result = lines("https://paypal.com.account-verify.ly/", "PayPal");
    expect(result.slice(0, 2)).toEqual(["This link starts at paypal.com.account-verify.ly.", UNSURE_MAIN]);
  });

  it("names a hosting company's whole host first, never only its ending (Astra roll-109 Q03 J01-3)", () => {
    const result = lines("https://royalmail-refunds.s3.amazonaws.com/index.html");
    expect(result[0]).toBe("This link starts at royalmail-refunds.s3.amazonaws.com.");
    expect(result[0]).not.toBe("This link starts at amazonaws.com.");
  });
});
