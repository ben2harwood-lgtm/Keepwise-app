import { explainAddress, type AddressResult } from "./address";
import { registrableDomain, type Domain } from "./domain";

/**
 * Reads a link together with the optional "Who should this be from?" box: where the link really goes (its
 * registrable domain) and where a plain name such as "Royal Mail" turns up in it.
 *
 * Built on top of explainAddress, never inside it: address.ts is pinned by the scam checker's sealed run
 * (tests/check-anything/sealed-logic.test.ts), so it stays byte for byte as sealed.
 */

const invisible = /[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/u;
const webPrefix = /^https?:\/\//i;
const dots = /[.\u3002\uff0e\uff61]/u;

/** Where a name such as "Royal Mail" turns up: in the registrable domain, only elsewhere in the link, or nowhere. */
export type NamePlace = "main" | "elsewhere" | "absent" | "unsure" | "copy";

type Web = Extract<AddressResult, { kind: "web" }>;

export type LinkResult =
  | Exclude<AddressResult, { kind: "web" }>
  | { kind: "invalid"; reason: "not-a-link" }
  | (Web & {
      /** Null for an IP address, which has no domain. */
      domain: Domain | null;
      name: { text: string; place: NamePlace } | null;
      /** A link shortener or an address carrying another address: it may send you on somewhere else. */
      redirect: boolean;
    });

/** Letters and numbers only, so "Royal Mail", "royal-mail" and "RoyalMail" read the same. */
function squash(value: string): string {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

function namesIn(value: string): string[] {
  const forms = value.includes("&") ? [value.replace(/&/g, " and "), value.replace(/&/g, " ")] : [value];
  return forms.map(squash).filter((form) => form.length >= 2);
}

/** Short names must stand alone ("ee" is inside many words); longer ones may run into other words. */
function mentions(part: string, needles: string[]): boolean {
  const words = part.split(/[^\p{L}\p{M}\p{N}]+/u).map(squash);
  return needles.some((needle) => needle.length >= 5 ? squash(part).includes(needle) : words.includes(needle));
}

function readable(value: string): string {
  return value.replace(/(?:%[0-9a-f]{2})+/gi, (run) => { try { return decodeURIComponent(run); } catch { return run; } });
}

// Common lookalikes: other alphabets' letters, and letter pairs or digits that read as another letter.
const lookalikeLetters: Record<string, string> = {
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "i", "ј": "j", "ѕ": "s", "һ": "h",
  "ӏ": "l", "ԁ": "d", "ԛ": "q", "ԝ": "w", "ο": "o", "ρ": "p", "ι": "i", "α": "a", "ν": "v", "τ": "t", "κ": "k",
  "0": "o", "1": "l", "i": "l", "|": "l", "5": "s", "3": "e", "4": "a", "7": "t", "8": "b", "9": "g",
};

/** A rough "looks the same" form: lookalike letters folded, "rn" read as "m", "vv" as "w", "cl" as "d". */
function skeleton(value: string): string {
  const folded = Array.from(value.normalize("NFKC").toLowerCase(), (c) => lookalikeLetters[c] ?? c).join("");
  return squash(folded.replace(/rn/g, "m").replace(/vv/g, "w").replace(/cl/g, "d"));
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** True when the owner's part of the address looks like the name without being it ("rnicrosoft", "pаypal"). */
function looksLikeCopy(needles: string[], main: string): boolean {
  const shape = skeleton(main);
  if (!shape) return false;
  return needles.some((needle) => {
    const target = skeleton(needle);
    if (target.length < 4) return false;
    if (shape.includes(target)) return true;
    return distance(shape, target) <= (target.length >= 8 ? 2 : 1);
  });
}

const SHORTENERS = new Set((
  "bit.ly tinyurl.com t.co goo.gl ow.ly is.gd buff.ly rebrand.ly cutt.ly shorturl.at tiny.cc rb.gy lnkd.in t.ly " +
  "s.id qrco.de tr.im v.gd bl.ink short.io shorte.st adf.ly linktr.ee"
).split(" "));
// An address inside the address: "?url=https://…", "?q=http…", "/redirect/https%3A%2F%2F…".
const carriedAddress = /(?:[?&#][\w.-]*=|\/)\s*(?:https?(?::|%3a)|www\.|%2f%2f)/i;

function placeName(needles: string[], domain: Domain | null, suppliedHost: string, remainder: string): NamePlace {
  const authority = remainder.split(/[/?#]/, 1)[0];
  const elsewhere = [authority.slice(0, Math.max(0, authority.lastIndexOf("@"))), remainder.slice(authority.length)].map(readable);
  const host = readable(suppliedHost).replace(/[\u3002\uff0e\uff61]/gu, ".").replace(/\.$/, "");
  if (domain && !domain.sure) return mentions([host, ...elsewhere].join("/"), needles) ? "unsure" : "absent";
  const labels = host.split(".");
  const start = domain ? Math.max(0, labels.length - domain.labels) : labels.length;
  const main = labels.slice(start, start + (domain?.nameLabels ?? 0)).join(".");
  if (main && mentions(main, needles)) return "main";
  if (main && looksLikeCopy(needles, main)) return "copy";
  return mentions([labels.slice(0, start).join("."), ...elsewhere].join("/"), needles) ? "elsewhere" : "absent";
}

export function readLink(input: string, fromInput = ""): LinkResult {
  // The optional box takes a web address (with or without "https://" and a path) or a plain name.
  const from = invisible.test(fromInput) ? "" : fromInput.trim();
  const fromHost = from.replace(webPrefix, "").replace(/[/?#].*$/u, "");
  const isAddress = !/\s/u.test(from) && dots.test(fromHost);
  const needles = !isAddress && !/[/@:\\]/u.test(from) && from.length <= 253 ? namesIn(from) : [];

  const result = explainAddress(input, isAddress ? fromHost : "");
  if (result.kind === "invalid" && result.reason !== "format") return result;
  const value = input.trim();
  const prefix = value.match(webPrefix)?.[0];
  // A name on its own ("Royal Mail", "DVLA") is not a link. Say so, instead of reading it as a host.
  if (!prefix && !/[./:@\[\u3002\uff0e\uff61]/u.test(value) && /\p{L}/u.test(value)) return { kind: "invalid", reason: "not-a-link" };
  if (result.kind !== "web") return result;

  const ip = result.notes.includes("ip");
  const domain = ip ? null : registrableDomain(result.host);
  const remainder = value.slice(prefix?.length ?? 0);
  // Letters from other alphabets in the address: never say a name is simply "not there".
  const foreign = result.notes.includes("international-host") || result.notes.includes("mixed-scripts");
  const place = needles.length ? placeName(needles, domain, result.suppliedHost, remainder) : null;
  const authority = remainder.split(/[/?#]/, 1)[0];
  return {
    ...result,
    domain,
    name: place ? { text: from, place: foreign && (place === "absent" || place === "unsure") ? "copy" : place } : null,
    redirect: Boolean(domain && SHORTENERS.has(domain.domain)) || carriedAddress.test(remainder.slice(authority.length)),
    invalidExpected: Boolean(fromInput.trim()) && !result.expected && !needles.length,
  };
}
