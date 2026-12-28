import { describe, expect, it } from "vitest";
import { registrableDomain } from "../../../features/link-and-qr/logic/domain";
import { readLink as explainAddress } from "../../../features/link-and-qr/logic/sender";
import { linkNextStep, reportAddress } from "../../../features/link-and-qr/ui/report";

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
    expect(lines(`https://${host}/`)).toContain("We aren't sure which part of that is the main web address.");
  });

  it("leads with the real destination, then the next step", () => {
    const result = lines("https://royalmail-redelivery.co.pay-info.top/track", "");
    expect(result.slice(0, 2)).toEqual(["This link goes to pay-info.top.", linkNextStep]);
    expect(result).toContain("The words in front of pay-info.top can say anything.");
    expect(result.at(-1)).toBe("That doesn't show who runs the site.");
  });

  it.each(["http://203.0.113.5/pay", "https://[2001:db8::1]/"])("has no domain for the IP address %s", (address) => {
    const result = explainAddress(address);
    expect(result).toMatchObject({ kind: "web", domain: null });
    expect(reportAddress(result).lines[0]).toMatch(/^This link goes to a numbered internet address, not a named site: /);
  });

  it("shows Punycode in its encoded form with a warning", () => {
    const result = lines("https://rоyalmail.com/", "Royal Mail"); // Cyrillic o
    expect(result[0]).toMatch(/^This link goes to xn--.*\.com\.$/);
    expect(result).toContain("“Royal Mail” is not in the main web address. Some organisations use an address unlike their name.");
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
