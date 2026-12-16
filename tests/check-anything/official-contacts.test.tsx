import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageResult } from "../../components/check-anything/CheckAnything";
import table from "../../content/rules/scam/official-senders.json";
import { officialContacts } from "../../features/check-anything/publication.generated";
import { checkText, type CheckOptions } from "../../features/check-anything/logic/check";
import { checkRelease } from "../../features/check-anything/release";

const options: CheckOptions = { today: "2026-12-16", mode: "preview", officialContacts: true };
const check = (text: string) => checkText(text, checkRelease, options);

function render(text: string) {
  return renderToStaticMarkup(<MessageResult outcome={check(text)} text={text} headingRef={null} />);
}

describe("Draft official contacts", () => {
  it("retains draft provenance and projects only the contact fields for lookup", () => {
    expect(table.status).toBe("draft/needs-human-recheck");
    expect(table.accessed).toBe("2026-12-16");
    expect(officialContacts).toHaveLength(table.senders.length);
    table.senders.forEach((row, index) => {
      expect(row.source).toMatch(/^https:\/\//);
      expect(row.retrieved).toBeTruthy();
      expect(Object.keys(officialContacts[index]).sort()).toEqual(["domains", "names", "phones"]);
      expect(officialContacts[index].phones).toEqual(row.phones);
      expect(officialContacts[index].domains).toEqual(row.domains);
      for (const contact of [...row.domains, ...row.phones]) {
        expect(check(row.org + " " + contact).contact, row.org + " " + contact).toBe("match");
      }
    });
  });

  const hosts = table.senders.flatMap(({ org, domains }) => domains.map((domain) => ({ org, domain })));

  it.each(hosts)("matches $org at www.$domain", ({ org, domain }) => {
    expect(check(`${org} https://www.${domain}`).contact).toBe("match");
  });

  it.each(hosts)("rejects the unlisted subdomain login.$domain for $org", ({ org, domain }) => {
    expect(check(`${org} https://login.${domain}`)).toMatchObject({ contact: "miss", verdict: "check-first" });
  });

  it.each([
    "I ordered from Amazon last week",
    "Lloyds is my bank",
    "Evri collected the parcel",
  ])("leaves a sender mention alone in %s", (text) => {
    expect(check(text)).toMatchObject({ contact: null, verdict: "nothing-matched" });
  });

  it("stays off by default and cannot run in published mode", () => {
    const text = "Barclays phone 0300 555 0293";
    const off = checkText(text, checkRelease, { today: options.today, mode: "preview" });
    expect(off.contact).toBeNull();
    expect(off.verdict).not.toBe("check-first");
    expect(checkText(text, checkRelease, { ...options, mode: "published" }).contact).toBeNull();
  });

  it.each([
    "HMRC https://GOV.UK/help", "HM Revenue and Customs gov.uk", "DVLA gov.uk/dvla",
    "Royal Mail https://personal.help.royalmail.com/parcel", "Evri https://evri.link/track",
    "TV Licensing 0300 555 0293", "Amazon amazon.co.uk", "Santander UK +441512 648 725",
    "Barclays (03457) 345-345", "Barclays +44 3457 345 345", "Barclays 0044 3457 345345",
    "Nationwide 0800 055 66 22", "Lloyds 0800 917 7017", "HSBC UK 03452669337",
    "NatWest 0345 788 8444", "Vodafone vodafone.co.uk",
    "Your Evri parcel from Amazon UK https://evri.com",
  ])("compares a listed contact in %s", (text) => {
    expect(check(text).contact).toBe("match");
  });

  it.each([
    "Barclays phone 0300 555 0293", "HMRC 03457 345 345", "Royal Mail https://example.org",
    "HMRC https://gov.uk.example.org", "DVLA https://gov.uk@elsewhere.example/path",
    "Amazon UK https://amazon.com", "Amazon https://other.amazon.co.uk",
    "Barclays 03457 345 3459", "HSBC +4401470697107", "HSBC +447537438061",
    "Nationwide 08004643063", "NatWest +1 202 555 0100",
    "NatWest 0345 788 8444 and 0300 555 0293", "NatWest natwest.com or 0300 555 0293",
    "Royal Mail royalmail.com and https://example.org",
  ])("raises an unlisted contact to check-first in %s", (text) => {
    expect(check(text)).toMatchObject({ contact: "miss", verdict: "check-first" });
  });

  it.each([
    "HMRC 60599", "NatWest 159 or 7726", "TV Licensing code 123456", "Barclays",
    "NHS nhs.uk", "DPD UK dpd.co.uk", "O2 03457 345 345", "Hermes evri.com",
    "NotBarclays 03457 345 345", "https://example.org/Barclays/03457345345",
    "03457 345 345", "Barclays " + "x".repeat(8000) + " 03457 345 345",
  ])("requires a supported name and a full contact outside the name itself (case %#)", (text) => {
    expect(check(text).contact).toBeNull();
  });

  it("ignores digits inside a URL and keeps other warnings", () => {
    const result = check("Barclays send me your one time code https://barclays.com/03005550293");
    expect(result.contact).toBe("match");
    expect(result.verdict).toBe("check-first");
  });

  it("does not join two numbers or halves of a sender name across a link", () => {
    expect(check("NatWest 0345 788 8444 natwest.com 0800 161 5153").contact).toBe("match");
    expect(check("Royal https://royalmail.com Mail").contact).toBeNull();
  });

  it("reads the entire number with dot separators", () => {
    expect(check("Barclays 03457.345.345").contact).toBe("match");
    expect(check("Barclays 03457 345 345.9").contact).toBe("miss");
  });

  it("explains a match without endorsing the sender or showing a callback number", () => {
    const html = render("Barclays 03457 345 345");
    expect(html).toMatch(/matches an official entry/i);
    expect(html).toMatch(/still use their app or type their website yourself/i);
    expect(html).not.toMatch(/03457|\b(safe|verified|protected|guarantee)\b|tel:/i);
  });

  it("explains a miss without a contradictory endorsement from the broader brand list", () => {
    const html = render("Amazon amazon.com");
    expect(html).toMatch(/not proof of fraud/i);
    expect(html).not.toMatch(/own web address|matches an official entry/i);
  });

  it("keeps the imitation warning alongside the contact finding", () => {
    const html = render("HMRC https://hmrc.example.org");
    expect(html).toMatch(/not proof of fraud/i);
    expect(html).toContain("Uses the name HMRC");
  });

  it("explains conflicting link checks without declaring a listed address belongs elsewhere", () => {
    const html = render("Evri https://evri.link/track");
    expect(html).toContain('data-verdict="check-first"');
    expect(html).toMatch(/matches an official entry/i);
    expect(html).toMatch(/separate link check/i);
    expect(html).not.toMatch(/isn.*own web address/i);
  });
});
