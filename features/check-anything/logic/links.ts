import { explainAddress } from "../../link-and-qr/logic/address";
import { BRANDS, isListedImitationException, isOfficialFor, isShortener, isUserHosted, officialBrand, type Brand } from "./brands";

/**
 * Finds web addresses in pasted text and describes them from their text alone. Nothing is fetched,
 * opened, resolved or sent: this module has no network access and the checks read only the characters.
 */
/** Enough for any message within the 8,000-character limit. Beyond it, the result says the check was incomplete. */
export const MAX_LINKS = 200;

export type LinkLevel = "warning" | "check" | "official" | "unknown";

export type LinkFinding =
  | "redirects-elsewhere" // the address passes you on to a different site
  | "brand-name-elsewhere" // uses an organisation's name but is not its address
  | "brand-lookalike" // spelt to look like an organisation's address
  | "user-info" // text before an @ can pose as the host
  | "lookalike-characters" // mixed writing systems or international encoding
  | "ip-address"
  | "shortener"
  | "chat-redirect"
  | "user-hosted" // anyone can publish a page on this site
  | "hidden-characters" // invisible characters or backslashes inside the address
  | "unreadable-address" // an explicit web address that cannot be read as written
  | "mentioned-brand-elsewhere" // the message names an organisation, the link goes elsewhere
  | "not-encrypted"
  | "unusual-port"
  | "risky-host-words" // the address itself is built from words scam sites favour ("secure-refund-claim")
  | "cheap-domain-ending" // an ending that costs pennies and is common on throwaway scam sites
  | "official";

export interface LinkResult {
  /** The address as written in the text. */
  text: string;
  start: number;
  end: number;
  /** The host the address would actually go to, as a browser parses it. */
  host: string;
  level: LinkLevel;
  findings: LinkFinding[];
  /** The organisation named or imitated, when there is one. */
  brand: string | null;
}

// Combining marks ("a\u0301") belong to the label they sit in, so a host can't end early at an official-looking part.
const LABEL = String.raw`[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]{0,61}[\p{L}\p{M}\p{N}])?`;
const DOT = "[.。．｡]";
// Hosts may use international letters and the full-width dots browsers treat as ".", so read them whole.
const LINK = new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}@._-])(?:https?:\/\/[^\s<>"'()]+|www${DOT}[^\s<>"'()]+|\d{1,3}(?:\.\d{1,3}){3}(?::\d{1,5})?[/?#][^\s<>"'()]*|(?:${LABEL}${DOT})+(?:\p{L}{2,24}|xn--[a-z0-9-]{2,59})(?:${DOT}(?=:\d{1,5}|[/?#]))?(?::\d{1,5})?(?:[/?#][^\s<>"'()]*)?)`, "giu");
// Common words that look like domains in ordinary prose ("e.g", "i.e") are excluded by requiring a known shape.
const TRAILING = /^[.,!?;:'"\])]$/u;
const FILE_LIKE = /\.(?:jpe?g|png|gif|pdf|docx?|xlsx?|txt|zip|mp[34]|mov|heic)$/i;

const DIGIT_LOOKALIKES: Record<string, string> = { "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s" };

function normaliseLabel(label: string): string {
  return Array.from(label.toLowerCase(), (c) => DIGIT_LOOKALIKES[c] ?? c).join("").replace(/rn/g, "m").replace(/vv/g, "w");
}

/** Optimal string alignment distance, capped at 2 (enough for "one character off"). */
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return Math.min(d[a.length][b.length], 2);
}

const TWO_PART_SUFFIXES = new Set(["co.uk", "org.uk", "gov.uk", "ac.uk", "me.uk", "ltd.uk", "plc.uk", "net.uk", "sch.uk", "nhs.uk", "police.uk", "com.au", "co.nz", "co.za", "com.br", "co.in"]);

/** The label someone registers, e.g. "royalmail-redelivery" in www.royalmail-redelivery.co.uk. */
export function registrableLabel(host: string): string {
  const labels = host.split(".");
  const suffixTwo = labels.slice(-2).join(".");
  const index = TWO_PART_SUFFIXES.has(suffixTwo) ? labels.length - 3 : labels.length - 2;
  return labels[Math.max(0, index)] ?? host;
}

function hostParts(host: string): string[] {
  return host.split(".").flatMap((label) => [label, ...label.split("-")]).filter(Boolean);
}

/** The organisation whose name appears inside the host, exactly or as a lookalike. */
export function brandInHost(host: string): { brand: Brand; kind: "name" | "lookalike" } | null {
  if (isListedImitationException(host)) return null;
  const parts = hostParts(host);
  const joined = host.replace(/[.-]/g, "");
  for (const brand of BRANDS) {
    if (isOfficialFor(host, brand)) continue;
    for (const token of brand.tokens) {
      if (token.includes(".")) {
        if (host.includes(token)) return { brand, kind: "name" };
        continue;
      }
      const plain = token.replace(/-/g, "");
      const named = parts.some((part) => part === plain
        || (plain.length >= 4 && part.startsWith(plain)) || (plain.length >= 6 && part.endsWith(plain)))
        || (plain.length >= 6 && joined.includes(plain));
      if (named) return { brand, kind: "name" };
    }
  }
  // Lookalike spellings are judged on the registered name only, never on subdomains such as email. or apply.,
  // and never for an organisation's own address.
  if (officialBrand(host)) return null;
  const label = registrableLabel(host);
  const labelParts = [label, ...label.split("-")].filter(Boolean);
  for (const brand of BRANDS) {
    for (const token of brand.tokens) {
      const plain = token.replace(/[-.]/g, "");
      if (plain.length < 5) continue;
      for (const part of labelParts) {
        const normal = normaliseLabel(part);
        if (normal === plain || (part.length >= 5 && distance(normal, plain) === 1)) return { brand, kind: "lookalike" };
      }
    }
  }
  return null;
}

function mentionedBrands(text: string): Brand[] {
  const lower = text.toLowerCase();
  return BRANDS.filter((brand) => brand.mentions.some((mention) => {
    const at = new RegExp(`(?<![\\p{L}\\p{N}])${mention.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u");
    return at.test(lower);
  }));
}

/** Trims prose punctuation after a link, but keeps a "]" that closes an IPv6 host such as [2001:db8::1]. */
function trimProse(value: string): string {
  let end = value.length;
  while (end > 0 && TRAILING.test(value[end - 1])) {
    const head = value.slice(0, end);
    // Keep the "]" that closes an IPv6 host at the end of the authority, e.g. https://[2001:db8::1].
    if (value[end - 1] === "]" && /(?:\/\/|@)\[[0-9a-f:.]+\](?::\d{1,5})?$/i.test(head.replace(/:\d{1,5}$/, ""))) break;
    end -= 1;
  }
  return value.slice(0, end);
}

// "paypal.com@evil.example/login" or "paypal.com:443@evil.example": text before an @ posing as the host.
const USER_INFO_TAIL = /^@[^\s<>"'()@]+?(?=[\s<>"'()]|$)/u;

const HOST_BREAKER = /^[%\\\p{Cf}\p{M}\u00ad\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u3164\uffa0]$/u;
// "paypal.com_evil.example": a browser reads characters such as "_" or "~" as part of the host, so a host that
// runs on through one of them is not the official-looking part before it.
const HOST_JOINER = /^[_~!$&*+=][^\s<>"'()]/u;
// More generally, any other character (an emoji, a symbol) that runs on into a further dotted label is still part
// of the host a browser reads: "paypal.com💳.evil.example" goes to evil.example (Codex review, 81383bd).
function runsOnIntoHost(rest: string): boolean {
  const run = /^[^\s<>"'()]+/u.exec(rest)?.[0] ?? "";
  return run !== "" && !/^[/?#:@.,;!?…。、，]/u.test(run) && /^[^/?#]*?[.。．｡][\p{L}\p{N}]/u.test(run);
}

export function findLinks(text: string): { start: number; end: number; text: string }[] & { truncated?: boolean } {
  const found: { start: number; end: number; text: string }[] & { truncated?: boolean } = [];
  LINK.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = LINK.exec(text)) !== null) {
    let value = match[0];
    const start = match.index;
    const explicit = /^https?:\/\//i.test(value);
    // "paypal.com:password@other.example/login": anything after a colon up to an "@" is user-info, so the address
    // really goes to the host after the "@" (Codex review, afb05de). Read the whole authority.
    const userInfo = explicit ? null : /^:[^\s<>"'()/?#@]*@[^\s<>"'()]+/u.exec(text.slice(start + value.length));
    if (userInfo) {
      value += userInfo[0];
      LINK.lastIndex = start + value.length;
    } else if (!explicit && text[match.index + value.length] === "@") {
      const tail = USER_INFO_TAIL.exec(text.slice(match.index + value.length))?.[0] ?? "";
      // A port before the @, or a path after the next host, means a disguised link. Otherwise it is an email
      // address, which we do not describe: neither part is a link.
      if (/:\d+$/.test(value) || /[/?#:]/.test(tail.slice(1))) {
        value += tail;
        LINK.lastIndex = match.index + value.length;
      } else {
        LINK.lastIndex = match.index + value.length + tail.length;
        continue;
      }
    }
    // "https://paypal.com(foo)@evil.example": brackets and quotes are valid in user-info, so a "(" or "'" that ends the
    // match inside the authority hides where the address really goes. Read the whole authority (Codex review, e89682c).
    if (explicit && /^[()'"]/.test(text.slice(start + value.length, start + value.length + 1))) {
      const run = /^[^\s<>]+/u.exec(text.slice(start))?.[0] ?? value;
      const authority = run.replace(/^https?:\/\//i, "").split(/[/?#]/)[0];
      if (authority.includes("@") && run.length > value.length) {
        value = run;
        LINK.lastIndex = start + value.length;
      }
    }
    // "https://paypal.com<tab>.evil.example": browsers drop tabs and line breaks inside a web address, so a line that
    // begins with ".label" or "@host" continues the address. A plain line break before ordinary words still ends the link.
    for (;;) {
      const rest = text.slice(start + value.length);
      // A dotted word or an escaped host label ("%2eevil%2eexample") can continue a host before its path.
      const hostOnly = !/[/?#]/.test(value.replace(/^https?:\/\//i, ""));
      const continuation = hostOnly ? String.raw`|[\p{L}\p{N}][\p{L}\p{N}-]*[.\u3002\uff0e\uff61][\p{L}\p{N}]|[\p{L}\p{N}.@-]*%[\da-fA-F]{2}` : "";
      // Full-width dots and "_" join a host too ("https://paypal.com\t_evil.example"; Neon review, PR 312 finding 3), and so
      // does any run of "-" or "_" beside a dot of any kind ("\t---evil.example", "\t-.evil.example", "\t._evil.example").
      const breaks = new RegExp(`^[\\t\\r\\n]+(?=[.\\-_\u3002\uff0e\uff61][\\p{L}\\p{N}]|[\\-_]*[.\u3002\uff0e\uff61][\\-_]*[\\p{L}\\p{N}]|[\\-_]{2,}[\\p{L}\\p{N}][^\\s<>"'()]*[.\u3002\uff0e\uff61][\\p{L}\\p{N}]|@[\\p{L}\\p{N}]|:[^\\s<>"'()/?#@]*@${continuation})`, "u").exec(rest)?.[0];
      const seg = breaks ? /^[^\s<>"'()]+/u.exec(rest.slice(breaks.length))?.[0] : undefined;
      if (!breaks || !seg) break;
      // A new line that starts with a time or number ("10.30am"), an abbreviation ("e.g.") or an address of its own
      // ("www.nhs.uk") is the next line of the message, not the rest of this address (Neon review, PR 312 finding 10).
      if (/[\r\n]/.test(breaks) && /^(?:\d|www\.|(?:e\.g|i\.e|a\.m|p\.m|n\.b)\.|https?:)/i.test(seg)) break;
      value += breaks + seg;
      LINK.lastIndex = start + value.length;
    }
    // "paypal.com%2eevil.example" or "paypal.com\u200b.evil.example": an escape or invisible character right
    // after the matched host would end the match at the official-looking part. Read the whole run instead.
    if (!explicit && (HOST_BREAKER.test(text[start + value.length] ?? "") || HOST_JOINER.test(text.slice(start + value.length, start + value.length + 2))
      || runsOnIntoHost(text.slice(start + value.length)))) {
      value = /^[^\s<>"'()]+/u.exec(text.slice(start))?.[0] ?? value;
      LINK.lastIndex = start + value.length;
    }
    // "💳paypal.com": a symbol right before the host is part of the host a browser reads, so take it in.
    let from = start;
    if (!explicit) {
      const symbols = /[\p{So}\p{Sk}]+$/u.exec(text.slice(0, start))?.[0] ?? "";
      if (symbols) { from = start - symbols.length; value = symbols + value; }
    }
    value = trimProse(value);
    // The dotted-host and file-name heuristics apply only to scheme-free text; explicit web addresses are
    // parsed as written, so dotless IP hosts such as https://[2001:db8::1]/ or https://2130706433/ are kept.
    if (!explicit) {
      // Full stops in Japanese or Chinese text are not dots in a web address: a bare address needs some plain letters or digits.
      if (!/[A-Za-z]/.test(value) && !/\d\.\d/.test(value)) continue;
      if (!/[.\u3002\uff0e\uff61]/u.test(value) || (FILE_LIKE.test(value) && !/^www\./i.test(value))) continue;
      if (/^\d+(?:\.\d+)*$/.test(value)) continue; // a plain number such as 12.50
    }
    if (found.length >= MAX_LINKS) {
      found.truncated = true;
      break;
    }
    found.push({ start: from, end: from + value.length, text: value });
  }
  return found;
}

const RISKY_HOST_WORDS = /(?:^|[.-])(?:verify|verification|secure|security|login|signin|update|account|refund|rebate|claim|redeliver(?:y)?|reschedule|delivery|parcel|track(?:ing)?|payment|billing|unlock|suspend(?:ed)?|confirm|wallet|reward|prize|bonus|giveaway|free|gift|support|helpdesk|recover(?:y)?|fine|penalty|toll)(?=$|[.-]|\d)/i;
const CHEAP_ENDING = /\.(?:top|xyz|icu|live|shop|click|online|site|info|cyou|buzz|rest|sbs|cfd|monster|lol|vip|win|bond|cc|ws|pw|tk|ml|ga|cf|gq|support|help|life|work|link|club|fun|space|store)$/i;
const CHAT_REDIRECT = /^(?:(?:www\.)?(?:wa\.me|t\.me|telegram\.me|signal\.me|m\.me)|(?:api|web)\.whatsapp\.com\/+send)(?:[/?#]|$)/i;
// Endings that are almost only bought for throwaway sites. A made-up hyphenated or multi-part name on one of these is
// how scam pages are named ("parking-fines-uk.cfd", "who-viewed.live"), so it is a warning, not just a check.
const THROWAWAY_ENDING = /\.(?:top|xyz|icu|click|cfd|cyou|buzz|rest|sbs|monster|lol|vip|win|bond|cc|ws|pw|tk|ml|ga|cf|gq|live)$/i;
const PUBLIC_HOST = /(?:^|\.)(?:gov\.uk|nhs\.uk|police\.uk|parliament\.uk|mod\.uk|sch\.uk|ac\.uk)$/i;

/** Reads a path as a person would: valid %xx runs decoded one by one, combining marks and compatibility forms folded away. */
function readPath(value: string): string {
  const decoded = value.replace(/(?:%[0-9a-f]{2})+/gi, (run) => { try { return decodeURIComponent(run); } catch { return run; } });
  return decoded.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
}

const PATH_RISK = /(?:^|-)(?:verify|verification|secure|security|log-?in|sign-?in|update|account|accounts|refund|rebate|claim|redeliver(?:y)?|reschedule|delivery|parcel|payment|billing|unlock|suspend(?:ed)?|confirm|password|reset|portal|bank|tax|support|helpdesk|recover(?:y)?|pass|id)(?=$|-)/;

/** An organisation's name used in the path of a page anyone can publish, with an account or payment word beside it. */
const STRONG_PATH_RISK = /(?:^|-)(?:log-?in|sign-?in|verify|verification|password|reset|unlock|suspended)(?=$|-)/;
const NEWSY_PATH = /(?:^|-)(?:scam|scams|fraud|warning|warns|news|guide|how|tips|advice|report|review|reviews|phishing|beware|spot)(?=$|-)/;

function brandInPath(path: string, strong = false): Brand | null {
  const text = readPath(path);
  const spaced = ` ${text.replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  const squashed = text.replace(/[^\p{L}\p{N}]+/gu, "");
  const slug = text.replace(/[^\p{L}\p{N}]+/gu, "-");
  if (!(strong ? STRONG_PATH_RISK : PATH_RISK).test(slug)) return null;
  // On an ordinary site, a long or news-style slug is an article about the brand, not a page pretending to be it.
  if (strong && (slug.length > 48 || NEWSY_PATH.test(slug))) return null;
  return BRANDS.find((brand) => brand.tokens.some((token) => {
    const bare = token.replace(/[^a-z0-9]/g, "");
    return bare.length >= 5 ? squashed.includes(bare) : new RegExp(`(?<![\\p{L}\\p{N}])${bare}(?![\\p{L}\\p{N}])`, "u").test(spaced);
  })) ?? null;
}

const HAND_ON = /[?&#](?:u|q|url|uri|redirect|redirect_uri|redirect_url|return|returnurl|return_to|next|continue|dest|destination|target|goto|link|to)=((?:https?(?::|%3a)|%2f%2f|\/\/)[^&#\s]*)/gi;
/**
 * True when any hand-on parameter, or one nested inside it ("continue=https%3A%2F%2Fwww.google.com%2Furl%3Fq%3D…"),
 * leads outside the organisation. Nested hand-ons are read a few levels deep; deeper still counts as elsewhere
 * (Neon re-confirm, PR 312 finding 3).
 */
function handsOnElsewhere(host: string, address: string, depth = 0): boolean {
  const values = [
    ...[...address.matchAll(new RegExp(HAND_ON.source, "gi"))].map((handOn) => ({ value: handOn[1], path: false })),
    // A same-site path ("continue=%2Furl%3Fq%3Dhttps%3A%2F%2Fevil.example") stays on the site but can hand on again.
    // Only a hand-on inside it, or a value that decodes to "//host", counts; "next=%2Faccount" stays calm (Neon reviews, PR 312).
    ...[...address.matchAll(new RegExp(ROOT_HAND_ON.source, "gi"))].map((handOn) => ({ value: handOn[1], path: true })),
  ];
  for (const { value, path } of values) {
    const decoded = safeDecode(value);
    if (!path || decoded.startsWith("//")) {
      let other = "";
      try { other = new URL(decoded.replace(/^\/\//, "https://")).hostname.toLowerCase().replace(/\.$/, ""); } catch { other = "?"; }
      if (!sameOrganisation(host, other)) return true;
    }
    // Chains of either kind are followed: absolute into same-site path, path into path, and so on.
    const nested = new RegExp(HAND_ON.source, "i").test(decoded) || new RegExp(ROOT_HAND_ON.source, "i").test(decoded);
    if (nested && (depth >= 3 || handsOnElsewhere(host, decoded, depth + 1))) return true;
  }
  return false;
}
const ROOT_HAND_ON = /[?&#](?:u|q|url|uri|redirect|redirect_uri|redirect_url|return|returnurl|return_to|next|continue|dest|destination|target|goto|link|to)=((?:\/(?!\/)|%2f(?!%2f))[^&#\s]*)/gi;

// A stray "%" ("100%off") makes strict decoding throw; servers still decode the valid escapes around it, so do the same.
// A run with an invalid byte ("%3D%FF%26") is decoded leniently, so its "=" and "&" still show (Neon review, PR 312).
function safeDecode(value: string): string {
  try { return decodeURIComponent(value); } catch {
    return value.replace(/(?:%[0-9a-fA-F]{2})+/g, (run) => {
      try { return decodeURIComponent(run); } catch {
        return new TextDecoder().decode(Uint8Array.from(run.match(/[0-9a-fA-F]{2}/g) ?? [], (hex) => parseInt(hex, 16)));
      }
    });
  }
}
/** The registered domain, e.g. "google.com" for accounts.google.com, "nhs.uk" stays with its own label ("www.nhs.uk"). */
function registrableDomain(host: string): string {
  const labels = host.split(".");
  const lastTwo = labels.slice(-2).join(".");
  // Unlisted two-part endings ("com.mx", "co.jp") too, so two unrelated sites under one never look like one organisation.
  const suffix = TWO_PART_SUFFIXES.has(lastTwo) || /^(?:co|com|org|net|gov|edu|ac|mil|ltd|plc|nhs|police|sch)\.[a-z]{2}$/i.test(lastTwo) ? 3 : 2;
  return labels.slice(-suffix).join(".");
}
/** Two hosts that belong to one organisation: the same registered domain, the same listed organisation, or both public bodies. */
function sameOrganisation(host: string, other: string): boolean {
  if (!other || other === "?" || isUserHosted(other)) return other !== "?" && host.replace(/^www\./, "") === other.replace(/^www\./, "");
  if (registrableDomain(host) === registrableDomain(other)) return true;
  if (PUBLIC_HOST.test(host) && PUBLIC_HOST.test(other)) return true;
  const mine = officialBrand(host);
  return mine !== null && mine === officialBrand(other);
}

export function checkLink(address: string, messageText = ""): LinkResult | null {
  // Browsers ignore some invisible characters and read "\" as "/" in web addresses, so a link can hide behind
  // them. Read the address as a browser would, and say that it was disguised.
  // A percent escape in the host part ("paypal.com%2eevil.example") hides where the address really goes.
  const hidden = /^(?:https?:\/\/)?[^/?#]*[%\p{M}]/iu.test(address) || /^(?!https?:\/\/)[^/?#]*[^\p{L}\p{M}\p{N}.\-。．｡:@%\[\]\p{Cf}\\/?#]/iu.test(address) || /[\p{Cf}\\\t\r\n]/u.test(address) || /[\u00ad\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u3164\uffa0]/u.test(address);
  const cleaned = address.replace(/[\t\r\n\p{Cf}\u00ad\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u3164\uffa0]/gu, "").replace(/\\/g, "/");
  const explicit = /^https?:\/\//i.test(cleaned);
  // Read scheme-free text as a browser would after "https://", so "host:port@other" is not mistaken for a scheme.
  const parsed = explainAddress(explicit ? cleaned : `https://${cleaned}`);
  if (parsed.kind !== "web") {
    // An explicit web address we cannot read is never passed over in silence.
    return explicit || hidden
      ? { text: address, start: 0, end: address.length, host: "", level: "warning", findings: ["unreadable-address"], brand: null }
      : null;
  }
  const host = parsed.host.replace(/\.$/, "");
  const findings: LinkFinding[] = [];
  let brand: string | null = null;
  if (hidden) findings.push("hidden-characters");

  const inHost = brandInHost(host);
  if (inHost) {
    findings.push(inHost.kind === "name" ? "brand-name-elsewhere" : "brand-lookalike");
    brand = inHost.brand.name;
  }
  // A page anyone can publish (or a throwaway site) that puts an organisation's name and an account word in its path
  // ("sites.google.com/view/natwest-secure-login") is using that name, not owned by it.
  if (!inHost && (isUserHosted(host) || CHEAP_ENDING.test(host))) {
    const named = brandInPath(parsed.path);
    if (named) {
      findings.push("brand-name-elsewhere");
      brand = named.name;
    }
  }
  // The same on an ordinary site: "somesite.co.uk/paypal-login" is not PayPal's page.
  if (!inHost && !findings.includes("brand-name-elsewhere") && !isUserHosted(host) && !CHEAP_ENDING.test(host) && !PUBLIC_HOST.test(host)) {
    const named = brandInPath(parsed.path, true);
    if (named && !isOfficialFor(host, named) && !mentionedBrands(messageText).some((m) => m.name === named.name && isOfficialFor(host, m))) {
      findings.push("brand-name-elsewhere");
      brand = named.name;
    }
  }
  // An address that hands you on to another site ("…/signin?return=https://other.example") is only as safe as the other site.
  // Every hand-on parameter counts, so a same-site decoy first ("?to=https://www.google.com&q=https://evil.top") can't
  // hide the real one (Neon review, PR 312 finding 2). A hand-on within the same organisation ("accounts.google.com
  // ?continue=https://mail.google.com") is ordinary sign-in, unless the other site is one where anyone can publish.
  if (handsOnElsewhere(host, cleaned)) findings.push("redirects-elsewhere");
  // "/login/../../..//evil.top": dot-dot steps and a doubled slash after the path hide where it ends up.
  if (/\/(?:\.\.|%2e%2e|\.%2e|%2e\.)(?:\/|$)/i.test(cleaned) || /^[^/]*\/\/[^/]+\/[^?#]*\/\/[^/?#]*\.[a-z]{2,}/i.test(cleaned)) findings.push("redirects-elsewhere");
  if (parsed.notes.includes("user-info")) findings.push("user-info");
  if (parsed.notes.includes("mixed-scripts") || parsed.notes.includes("international-host")) findings.push("lookalike-characters");
  if (parsed.notes.includes("ip")) findings.push("ip-address");
  if (isShortener(host)) findings.push("shortener");
  // A link that only moves the chat to another app or number is how many scams take a conversation private.
  if (CHAT_REDIRECT.test(host + readPath(parsed.path))) findings.push("chat-redirect");
  const userHosted = isUserHosted(host);
  if (userHosted) findings.push("user-hosted");
  const official = userHosted ? null : officialBrand(host);
  const mentioned = mentionedBrands(messageText);
  // A link to the own site of any organisation the message names ("your Evri parcel from Amazon: evri.com") is fine.
  const ownSiteOfNamed = !userHosted && mentioned.some((candidate) => isOfficialFor(host, candidate));
  if (!inHost && !findings.includes("brand-name-elsewhere") && !ownSiteOfNamed) {
    // The message names one organisation but links somewhere that isn't theirs, including another firm's site.
    const named = mentioned.find((candidate) => !isOfficialFor(host, candidate)
      && (!official || official.name !== candidate.name) && !(official && candidate.domains.some((d) => official.domains.includes(d))));
    if (named) {
      findings.push("mentioned-brand-elsewhere");
      brand = named.name;
    }
  }
  if (parsed.scheme === "http") findings.push("not-encrypted");
  if (parsed.notes.includes("non-standard-port")) findings.push("unusual-port");
  // Throwaway scam sites often combine words like "verify", "refund" or "redelivery" in the name, or use
  // endings that cost pennies to register. Either is worth a check; both together are a warning.
  const ownSite = official !== null || ownSiteOfNamed || PUBLIC_HOST.test(host);
  const riskyWords = !ownSite && RISKY_HOST_WORDS.test(host.replace(/\.[^.]+$/, ""));
  const cheapEnding = !ownSite && CHEAP_ENDING.test(host);
  if (riskyWords) findings.push("risky-host-words");
  if (cheapEnding) findings.push("cheap-domain-ending");

  const bareHost = host.replace(/^www\./, "");
  const warning = findings.some((f) => f === "brand-name-elsewhere" || f === "redirects-elsewhere" || f === "brand-lookalike" || f === "user-info"
    || f === "lookalike-characters" || f === "ip-address" || f === "hidden-characters" || f === "unreadable-address")
    // Naming one organisation but linking to a page anyone can make, or to another firm's site, is a warning sign.
    || (findings.includes("mentioned-brand-elsewhere") && (userHosted || official !== null))
    || (findings.includes("risky-host-words") && findings.includes("cheap-domain-ending"))
    || (cheapEnding && THROWAWAY_ENDING.test(host) && (/-/.test(bareHost) || bareHost.split(".").length >= 3));
  let level: LinkLevel;
  if (warning) level = "warning";
  else if (findings.length) level = "check";
  else if (official) {
    level = "official";
    brand = official.name;
    findings.push("official");
  } else level = "unknown";
  return { text: address, start: 0, end: address.length, host, level, findings, brand };
}

export function checkLinksInText(text: string): { links: LinkResult[]; truncated: boolean } {
  const results: LinkResult[] = [];
  // "data:" and "javascript:" addresses carry a page or a script inside the link itself.
  for (const match of text.matchAll(/\b(?:data:[a-z]+\/[a-z0-9.+-]+[;,]|javascript:)\S*/gi)) {
    const start = match.index ?? 0;
    results.push({ text: match[0], start, end: start + match[0].length, host: "", level: "warning", findings: ["unreadable-address"], brand: null });
  }
  const found = findLinks(text);
  // Organisations are "named" by the words of the message, not by the links in it.
  let words = text;
  for (const link of found) words = words.slice(0, link.start) + " ".repeat(link.end - link.start) + words.slice(link.end);
  for (const link of found) {
    const checked = checkLink(link.text, words);
    if (checked) results.push({ ...checked, start: link.start, end: link.end });
  }
  return { links: results, truncated: Boolean(found.truncated) };
}
