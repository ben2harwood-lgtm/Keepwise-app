export const MAX_ADDRESS_LENGTH = 4096;

const invisible = /[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/u;
const schemePattern = /^[a-z][a-z0-9+.-]*:/i;
const webPrefix = /^https?:\/\//i;
const domain = /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)*[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.?$/;
const bareHostWithPort = /^[^\s/?#:@]+\.[^\s/?#:@]+:\d+(?=[/?#]|$)/u;

const scriptGroups = [
  /\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u,
  /\p{Script=Arabic}/u, /\p{Script=Hebrew}/u, /\p{Script=Devanagari}/u,
  // These scripts commonly appear together in a single Japanese label.
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, /\p{Script=Hangul}/u,
];

export const addressNotes = {
  "missing-scheme": "The address gives no web scheme.",
  http: "The address specifies HTTP.",
  "user-info": "The address contains an @ sign before the host. Text before that sign can be mistaken for the host.",
  "encoded-host": "The supplied host contains percent escapes.",
  "normalised-host": "The address parser rewrote the host. Compare the parsed host below.",
  ip: "The destination is written as an IP address.",
  "international-host": "The host uses international characters or their ASCII encoding (Punycode).",
  "mixed-scripts": "At least one supplied host label mixes writing scripts.",
  "similar-characters": "The supplied host resembles the expected host when common lookalike characters are substituted.",
  "non-standard-port": "The address specifies a different port from the usual port for its scheme.",
} as const;

type Note = keyof typeof addressNotes;

export const hostRelationships = {
  exact: "The parsed host matches the expected host. That doesn't show who runs the site.",
  subdomain: "The parsed host is a subdomain of the expected host.",
  "expected-is-subdomain": "The expected host is a subdomain of the parsed host.",
  "different-with-expected-text": "The expected host appears in the text, but the parsed host is a different host.",
  different: "The parsed host differs from the expected host.",
} as const;

export type AddressResult =
  | { kind: "invalid"; reason: "empty" | "too-long" | "invisible" | "format" }
  | { kind: "unsupported"; scheme: string }
  | {
      kind: "web";
      scheme: "http" | "https" | null;
      host: string;
      suppliedHost: string;
      port: string;
      path: string;
      hasQueryOrFragment: boolean;
      expected: string | null;
      invalidExpected: boolean;
      relationship: keyof typeof hostRelationships | null;
      notes: Note[];
    };

function standardHost(host: string): string {
  return host.toLowerCase().replace(/\.$/, "");
}

function hostFromAuthority(authority: string): string {
  const hostPort = authority.slice(authority.lastIndexOf("@") + 1);
  return hostPort.startsWith("[")
    ? hostPort.slice(0, hostPort.indexOf("]") + 1)
    : hostPort.split(":")[0];
}

function expectedHost(value: string): string | null {
  if (value.length > 253 || invisible.test(value) || /[\s\\/%@:#?\[\]]/u.test(value)) return null;
  try {
    const host = new URL("https://" + value).hostname;
    return domain.test(host) ? standardHost(host) : null;
  } catch {
    return null;
  }
}

function hasMixedScripts(label: string): boolean {
  const letters = Array.from(label).filter((character) => /\p{L}/u.test(character));
  const groups = scriptGroups.filter((script) => letters.some((letter) => script.test(letter)));
  return groups.length > 1 || (groups.length === 1 && letters.some((letter) => !groups[0].test(letter)));
}

// A small, deliberately incomplete set of common Greek and Cyrillic lookalikes.
const lookalikes: Record<string, string> = {
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x",
  "і": "i", "ј": "j", "ѕ": "s", "һ": "h", "ӏ": "l", "ο": "o", "ρ": "p", "ι": "i",
};

function lookalikeForm(value: string): string {
  const normalised = standardHost(value.normalize("NFKC"));
  return Array.from(normalised, (character) => lookalikes[character] ?? character).join("");
}

function compareHost(host: string, expected: string, remainder: string): keyof typeof hostRelationships {
  const actual = standardHost(host);
  if (actual === expected) return "exact";
  if (actual.endsWith("." + expected)) return "subdomain";
  if (expected.endsWith("." + actual)) return "expected-is-subdomain";
  if (actual.includes(expected) || remainder.toLowerCase().includes(expected)) return "different-with-expected-text";
  return "different";
}

export function explainAddress(input: string, expectedInput = ""): AddressResult {
  if (input.length > MAX_ADDRESS_LENGTH) return { kind: "invalid", reason: "too-long" };
  if (invisible.test(input)) return { kind: "invalid", reason: "invisible" };
  const value = input.trim();
  if (!value) return { kind: "invalid", reason: "empty" };

  const prefix = value.match(webPrefix)?.[0];
  const namedScheme = value.match(schemePattern)?.[0].slice(0, -1).toLowerCase();
  if (!prefix && namedScheme && !bareHostWithPort.test(value)) {
    return namedScheme === "http" || namedScheme === "https"
      ? { kind: "invalid", reason: "format" }
      : { kind: "unsupported", scheme: namedScheme };
  }

  const remainder = value.slice(prefix?.length ?? 0);
  const authority = remainder.split(/[/?#]/, 1)[0];
  if (!authority || /\s/u.test(authority) || value.includes("\\")) return { kind: "invalid", reason: "format" };

  let url: URL;
  try {
    url = new URL(prefix ? value : "https://" + value);
  } catch {
    return { kind: "invalid", reason: "format" };
  }
  const host = url.hostname;
  const ip = host.startsWith("[") || /^\d+(?:\.\d+){3}$/.test(host);
  if (!ip && (!domain.test(host) || host.length > 254)) return { kind: "invalid", reason: "format" };

  const scheme = prefix ? (url.protocol === "http:" ? "http" : "https") : null;
  const suppliedHost = hostFromAuthority(authority);
  const expected = invisible.test(expectedInput) ? null : expectedHost(expectedInput.trim());
  const notes: Note[] = [];
  if (!scheme) notes.push("missing-scheme");
  if (scheme === "http") notes.push("http");
  if (authority.includes("@")) notes.push("user-info");
  if (suppliedHost.includes("%")) notes.push("encoded-host");
  if (host !== suppliedHost.toLowerCase()) notes.push("normalised-host");
  if (ip) notes.push("ip");
  if (/[^\x00-\x7f]/u.test(suppliedHost) || /(^|\.)xn--/i.test(host)) notes.push("international-host");
  if (suppliedHost.split(/[.\u3002\uff0e\uff61]/u).some(hasMixedScripts)) notes.push("mixed-scripts");
  if (expected && expected !== standardHost(host) && lookalikeForm(suppliedHost) === expected) {
    notes.push("similar-characters");
  }
  // URL.port drops the default port, even if it was explicit. Preserve it for scheme-free addresses.
  const typedPort = authority.slice(authority.lastIndexOf("@") + 1 + suppliedHost.length + 1);
  const port = scheme ? url.port : typedPort;
  if (scheme && port) notes.push("non-standard-port");

  return {
    kind: "web", scheme, host, suppliedHost, port, path: url.pathname,
    hasQueryOrFragment: value.includes("?") || value.includes("#"),
    expected, invalidExpected: Boolean(expectedInput.trim()) && !expected,
    relationship: expected ? compareHost(host, expected, remainder) : null,
    notes,
  };
}
