import { officialContacts } from "../publication.generated";
import { mentionsName, type LinkResult } from "./links";

// Draft/needs-human-recheck. Keep off until Team 5 has checked every entry.
export const OFFICIAL_CONTACTS_ENABLED = false;

export type ContactComparison = "match" | "miss" | null;

// Read whole phone-like runs outside URLs, never a short code or a substring of a longer number.
const PHONE = /(?<![\p{L}\p{N}+])(?:\+|0)[\d(). \t\u00a0-]*\d(?![\p{L}\p{N}])/gu;

function phoneKey(value: string): string {
  return value.replace(/[. \t\u00a0-]/g, "").replace(/^(?:\+44|0044)(?:\(0\))?(?=[1-9])/, "0").replace(/[()]/g, "");
}

/** A single unlisted contact wins. A match never cancels a separate warning. */
export function compareContacts(text: string, links: LinkResult[]): ContactComparison {
  // A space alone could join two phone numbers on opposite sides of a URL.
  let prose = "";
  let from = 0;
  for (const link of links) {
    prose += text.slice(from, link.start) + " | ";
    from = link.end;
  }
  prose += text.slice(from);
  const words = prose.toLowerCase().replace(/\s+/g, " ");
  const named = officialContacts.filter((row) => mentionsName(words, row.names));
  if (!named.length) return null;

  // Only exact hosts from the pack count, even where the older brand heuristic accepts subdomains.
  if (links.some(({ host }) => !named.some((row) => row.domains.includes(host)))) return "miss";
  let matched = links.length > 0;
  for (const [raw] of prose.matchAll(PHONE)) {
    const number = phoneKey(raw);
    if (number.replace(/\D/g, "").length < 10) continue;
    if (!named.some((row) => row.phones.some((phone) => phoneKey(phone) === number))) return "miss";
    matched = true;
  }
  return matched ? "match" : null;
}
