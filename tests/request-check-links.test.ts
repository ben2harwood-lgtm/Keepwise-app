import { afterEach, describe, expect, it, vi } from "vitest";
import { addressNotes, hostRelationships, MAX_ADDRESS_LENGTH } from "../features/link-and-qr/logic/address";
import { MAX_INPUT_CHARACTERS } from "../features/request-check/logic/analyse";
import { explainMessageLinks, extractLinkSpans } from "../features/request-check/logic/links";
import { sliceTextSpan } from "../features/request-check/logic/text-span";

afterEach(() => vi.unstubAllGlobals());

describe("KW157 local message links", () => {
  it("keeps original UTF-16 spans, including repeated links, without surrounding punctuation", () => {
    const message = "📩 (HTTPS://Club.example/a(b)), “www.club.example”\nclub.example:8443/pay! www.club.example.";
    expect(extractLinkSpans(message).map(span => sliceTextSpan(message, span))).toEqual([
      "HTTPS://Club.example/a(b)", "www.club.example", "club.example:8443/pay", "www.club.example",
    ]);
  });

  it("does not extract email domains, unsupported actions, decimals or nested URL parameters", () => {
    const message = "a.b@club.example mailto:me@club.example javascript:alert(1) ftp://club.example £1.99 [redacted]";
    expect(explainMessageLinks(message)).toEqual([]);
    expect(explainMessageLinks("https://outer.example/?next=https://inner.example")).toMatchObject([
      { kind: "web", host: "outer.example", relationship: null },
    ]);
  });

  it("reads the destination of a Markdown link and keeps IP literals intact", () => {
    const links = explainMessageLinks("[details](https://[2001:db8::1]) or 192.0.2.1:8080", "not a host");
    expect(links).toMatchObject([
      { host: "[2001:db8::1]", invalidExpected: true, relationship: null },
      { host: "192.0.2.1", port: "8080", explanations: expect.arrayContaining([addressNotes.ip]) },
    ]);
  });

  it("compares the destination even when a Markdown label looks like the expected host", () => {
    expect(explainMessageLinks("[club.example](https://other.example)", "club.example")).toMatchObject([
      { host: "other.example", relationship: "different" },
    ]);
  });

  it("compares both destinations of adjacent Markdown links", () => {
    const message = "[one](https://club.example/a)[two](https://other.example/b)";
    const links = explainMessageLinks(message, "club.example");
    expect(links).toMatchObject([
      { host: "club.example", relationship: "exact" },
      { host: "other.example", relationship: "different" },
    ]);
    expect(links.map(span => sliceTextSpan(message, span))).toEqual([
      "https://club.example/a", "https://other.example/b",
    ]);
  });

  it("keeps three adjacent Markdown destinations in order, including balanced parentheses", () => {
    const message = "[one](https://club.example/a)[two](https://other.example/b(c))[three](https://third.example/d)";
    expect(extractLinkSpans(message).map(span => sliceTextSpan(message, span))).toEqual([
      "https://club.example/a", "https://other.example/b(c)", "https://third.example/d",
    ]);
  });

  it("keeps a ) inside a plain-text URL and stops a Markdown link before following text", () => {
    const message = "See (details) https://club.example/a)b or [two](https://other.example/b)today.";
    expect(extractLinkSpans(message).map(span => sliceTextSpan(message, span))).toEqual([
      "https://club.example/a)b", "https://other.example/b",
    ]);
  });

  it("does not expose a username as a scheme on ambiguous scheme-free links", () => {
    expect(explainMessageLinks("//private:secret@club.example")).toMatchObject([
      { kind: "invalid", reason: "format" },
    ]);
    expect(JSON.stringify(explainMessageLinks("//private:secret@club.example"))).not.toContain("private");
  });

  it("uses the supplied comparison host for Unicode lookalikes, deceptive suffixes and subdomains", () => {
    const links = explainMessageLinks("сlub.example https://club.example.other.example //pay.club.example", "club.example");
    expect(links).toMatchObject([
      { kind: "web", host: expect.stringMatching(/^xn--/), relationship: "different",
        explanations: expect.arrayContaining([addressNotes["mixed-scripts"], addressNotes["similar-characters"]]) },
      { host: "club.example.other.example", relationship: "different-with-expected-text",
        explanations: expect.arrayContaining([hostRelationships["different-with-expected-text"]]) },
      { host: "pay.club.example", scheme: null, relationship: "subdomain" },
    ]);
  });

  it("only returns host details and explanations, never credentials, paths, query or fragment text", () => {
    const message = "private-message http://club.example:secret@other.example:8080/private-path?code=token#fragment";
    const links = explainMessageLinks(message, "club.example");
    expect(links).toMatchObject([{ host: "other.example", scheme: "http", port: "8080",
      explanations: expect.arrayContaining([addressNotes["user-info"], addressNotes.http]) }]);
    expect(JSON.stringify(links)).not.toMatch(/private-message|secret|private-path|token|fragment|http:\/\//);
  });

  it("preserves invalid results instead of showing a valid-looking prefix", () => {
    const long = "https://club.example/" + "a".repeat(MAX_ADDRESS_LENGTH);
    expect(explainMessageLinks(`https://clu\u200bb.example https://bad..example ${long}`)).toMatchObject([
      { kind: "invalid", reason: "invisible" },
      { kind: "invalid", reason: "format" },
      { kind: "invalid", reason: "too-long" },
    ]);
    expect(extractLinkSpans("a".repeat(MAX_INPUT_CHARACTERS) + " club.example")).toEqual([]);
  });

  it("never fetches, opens or loads checked addresses, even through an image or iframe", () => {
    const forbidden = vi.fn(function () { throw new Error("Unexpected network or DOM access"); });
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("self", globalThis);
    for (const name of ["fetch", "XMLHttpRequest", "Image", "HTMLImageElement", "HTMLIFrameElement", "open"]) {
      vi.stubGlobal(name, forbidden);
    }
    vi.stubGlobal("document", { createElement: forbidden, createElementNS: forbidden, write: forbidden });
    vi.stubGlobal("navigator", { sendBeacon: forbidden });

    expect(explainMessageLinks("https://сlub.example/a.png?key=private www.club.example //other.example", "club.example"))
      .toMatchObject([{ kind: "web" }, { kind: "web" }, { kind: "web" }]);
    expect(forbidden).not.toHaveBeenCalled();
  });
});
