import { describe, expect, it } from "vitest";
import { explainAddress, MAX_ADDRESS_LENGTH } from "../../../features/link-and-qr/logic/address";
import { describeQrPayload } from "../../../features/link-and-qr/logic/qr-payload";

describe("inert address explanation", () => {
  it("normalises case and a final DNS dot for exact comparison", () => {
    expect(explainAddress("https://CluB.Example./events", "club.example")).toMatchObject({
      kind: "web", host: "club.example.", expected: "club.example", relationship: "exact", path: "/events", notes: [],
    });
  });

  it.each([
    ["https://events.club.example/", "subdomain"],
    ["https://club.example/", "expected-is-subdomain", "events.club.example"],
    ["https://club.example.other.example/", "different-with-expected-text"],
    ["https://notclub.example/", "different-with-expected-text"],
    ["https://elsewhere.example/club.example", "different-with-expected-text"],
    ["https://elsewhere.example/", "different"],
  ])("explains label boundaries and incidental text in %s", (address, relationship, expected = "club.example") => {
    expect(explainAddress(address, expected)).toMatchObject({ kind: "web", relationship });
  });

  it("shows the actual host when credentials resemble the expected host", () => {
    const result = explainAddress("https://club.example:fictional-secret@elsewhere.example/?code=private#key", "club.example");
    expect(result).toMatchObject({
      kind: "web", host: "elsewhere.example", relationship: "different-with-expected-text",
      hasQueryOrFragment: true, notes: ["user-info"],
    });
    expect(JSON.stringify(result)).not.toMatch(/fictional-secret|code=private|#key/);
  });

  it("exposes literal mixed scripts, a focused confusable match and Punycode", () => {
    const result = explainAddress("https://сlub.example/", "club.example"); // Cyrillic small es
    expect(result).toMatchObject({
      kind: "web", host: "xn--lub-3ed.example", suppliedHost: "сlub.example", relationship: "different",
      notes: ["normalised-host", "international-host", "mixed-scripts", "similar-characters"],
    });
    expect(explainAddress("https://xn--lub-3ed.example/", "club.example")).toMatchObject({
      kind: "web", relationship: "different", notes: ["international-host"],
    });
    expect(explainAddress("https://bücher.example/", "bücher.example")).toMatchObject({
      kind: "web", relationship: "exact", notes: ["normalised-host", "international-host"],
    });
  });

  it("detects encoded hosts, IPv4 shorthand and IPv6 without a network request", () => {
    expect(explainAddress("https://%63lub.example", "club.example")).toMatchObject({
      host: "club.example", relationship: "exact", notes: ["encoded-host", "normalised-host"],
    });
    expect(explainAddress("http://0x7f000001:8080")).toMatchObject({
      host: "127.0.0.1", port: "8080", notes: ["http", "normalised-host", "ip", "non-standard-port"],
    });
    expect(explainAddress("https://[2001:db8::1]:443")).toMatchObject({
      host: "[2001:db8::1]", port: "", notes: ["ip"],
    });
  });

  it("keeps a schemeless port without assuming HTTPS", () => {
    expect(explainAddress("club.example:443/events", " https://club.example ")).toMatchObject({
      kind: "web", scheme: null, port: "443", expected: null, invalidExpected: true, notes: ["missing-scheme"],
    });
  });

  it.each(["https:///club.example", "//club.example", "https://bad..example", "https://bad_host.example",
    "https://club.example\\other.example", "https:club.example", "https://club.example:99999",
    "https://club.example%40elsewhere.example"])("rejects ambiguous or malformed input %s", (address) => {
    expect(explainAddress(address)).toEqual({ kind: "invalid", reason: "format" });
  });

  it.each(["https://club.exa\u202Emple/", "https://club.\u034Fexample/", "https://club.exa\nmple/"])(
    "rejects hidden Unicode or control characters in %s", (address) => {
      expect(explainAddress(address)).toEqual({ kind: "invalid", reason: "invisible" });
    },
  );

  it.each(["javascript", "data", "file", "intent", "mailto", "ftp"])("reports %s as unsupported", (scheme) => {
    expect(explainAddress(scheme + ":fictional")).toEqual({ kind: "unsupported", scheme });
  });

  it("bounds empty and oversized inputs", () => {
    expect(explainAddress("  ")).toEqual({ kind: "invalid", reason: "empty" });
    expect(explainAddress("x".repeat(MAX_ADDRESS_LENGTH + 1))).toEqual({ kind: "invalid", reason: "too-long" });
  });
});

describe("QR payload preview", () => {
  it.each([
    ["WIFI:T:WPA;S:Example;P:fictional-secret;;", "Wi-Fi configuration"],
    ["upi:fictional-payment", "Payment request"],
    ["mailto:person@example.invalid", "Email"],
    ["tel:12345", "Telephone call"],
    ["SMSTO:12345:example", "Text message"],
    ["otpauth://totp/Example?secret=fictional", "Authenticator set-up"],
    ["BEGIN:VCARD\nFN:Fictional Person\nEND:VCARD", "Contact card"],
  ])("describes the action without reflecting its arguments", (value, label) => {
    expect(describeQrPayload(value)).toEqual({ kind: "action", label });
  });

  it("shows only an inert description or text for other payloads", () => {
    expect(describeQrPayload("https://club.example/events", "club.example")).toMatchObject({
      kind: "address", address: { host: "club.example", relationship: "exact" },
    });
    expect(describeQrPayload("made.up:123")).toEqual({
      kind: "address", address: { kind: "unsupported", scheme: "made.up" },
    });
    expect(describeQrPayload("Fictional\u202E text")).toEqual({ kind: "text", text: "Fictional U+202E  text" });
    expect(describeQrPayload(" ")).toEqual({ kind: "empty" });
  });
});
