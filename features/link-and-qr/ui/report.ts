import type { addressNotes, hostRelationships } from "../logic/address";
import type { LinkResult, NamePlace } from "../logic/sender";

/** The next step for any link, shown straight after where it goes. */
export const linkNextStep = "If you weren't expecting it, don't open it. Go to the organisation's site or app yourself.";

const addressErrors = {
  empty: "Paste a link to check.",
  "too-long": "This address is too long to inspect here.",
  invisible: "The address contains hidden characters or line breaks.",
  format: "This address could not be read. Copy the whole link and try again.",
  "not-a-link": "That looks like a name, not a link. Paste the link here, and put the name in the box below.",
} as const;

// Plain words for what the address logic found. They live here, not in address.ts, because the scam checker's
// sealed run pins that file byte for byte (tests/check-anything/sealed-logic.test.ts).
type Note = Exclude<keyof typeof addressNotes, "ip">; // An IP address is already said in the first line.
const shown = (note: keyof typeof addressNotes): note is Note => note !== "ip";
const notes: Record<Note, string> = {
  "missing-scheme": "The address does not specify http:// or https://.",
  http: "The address uses HTTP, which on its own isn’t encrypted.",
  "user-info": "The link has an @ sign in it. Words before that sign are not where the link goes.",
  "encoded-host": "Part of the web address is written in code.",
  "normalised-host": "Your browser reads this address differently from how it is written.",
  "international-host": "The address uses letters or codes from outside plain English. Some can look like other letters.",
  "mixed-scripts": "The address may mix letters from different alphabets.",
  "similar-characters": "It looks like the address you gave because some letters look alike.",
  "non-standard-port": "The link uses an unusual connection number.",
};

const relationships: Record<keyof typeof hostRelationships, string> = {
  exact: "The site name matches the one you gave. The rest of the address may be different.",
  subdomain: "This link adds something in front of the web address you gave.",
  "expected-is-subdomain": "This link leaves out part of the web address you gave. It may lead to a different site.",
  "different-with-expected-text": "The web address you gave appears in this link, but the link goes somewhere else.",
  different: "This link does not go to the web address you gave.",
};

/** CLM-3888: never let a match, or anything else here, read as the site being genuine. */
export const EXACT_HOST_LIMIT = "That doesn't show who runs the site.";

const namePlaces: Record<NamePlace, (name: string) => string> = {
  main: (name) => `“${name}” is in the main web address. Anyone can register an address with a name in it.`,
  elsewhere: (name) => `“${name}” is in this link, but not in the main web address. Fake links often do this.`,
  absent: (name) => `“${name}” is not in the main web address. Some organisations use an address unlike their name.`,
  unsure: (name) => `“${name}” is in this link. We can't tell if it is in the main web address.`,
  copy: (name) => `The main web address may be a copy of “${name}”, with letters changed or swapped for lookalikes. Fake links often do this.`,
};

/** gov.uk, nhs.uk and the like: not anyone can register these, so the "anyone can" line would be false. Approval can be
 * delegated below the ending, so this never says who runs the site (Astra roll-73 Q02 J01-4). */
const restrictedMain = (name: string, ending: string) =>
  `“${name}” is in the main web address. Registration is restricted for addresses ending in ${ending}, but that doesn’t confirm who runs this site. Check it is the one you expect.`;

// Warnings a parent should see at once. The other notes sit with the address details.
const warnings = ["user-info", "international-host", "mixed-scripts", "similar-characters", "non-standard-port", "http"] as const;

/** When the suffix list can't settle where the main address starts. */
export const UNSURE_MAIN = "We can't tell which part of this is the site’s main web address, and words at the start can say anything.";

export type Report = { lines: string[]; details: string[] };

export function reportAddress(result: LinkResult): Report {
  if (result.kind === "invalid") return { lines: [addressErrors[result.reason]], details: [] };
  if (result.kind === "unsupported") {
    return { lines: [`This is not a normal web link. It starts with “${result.scheme}:”.`, linkNextStep], details: [] };
  }
  const host = result.host.replace(/\.$/, "");
  const main = result.domain?.domain ?? host;
  const front = result.domain?.sure ? host.slice(0, -main.length).replace(/\.$/, "") : "";
  const unsure = Boolean(result.domain && !result.domain.sure);
  // Every link may pass you on, so the first line says where it starts, never where it ends up. It names the whole host,
  // never only the part we take to be the main address: a hosting company's ending (amazonaws.com) would otherwise stand
  // in for a stranger's site (Astra roll-109 Q03 J01-3).
  const lead = !result.domain
    ? `This link starts at a numbered internet address, not a named site: ${host}`
    : `This link starts at ${host}.`;
  const isWarning = (note: string) => (warnings as readonly string[]).includes(note);
  const name = result.name;
  // The whole host name, on show and not only under the details, whenever words come before the main address: a hosting
  // company's ending (amazonaws.com) can hide a stranger's name in front of it (Astra roll-96 Q07 J01-4).
  const fullHost = `Full host name: ${result.host}`;
  return {
    lines: [
      // An IP address ends the line without a full stop, so the stop isn't read as part of the number.
      lead,
      ...(unsure ? [UNSURE_MAIN] : []),
      ...(result.redirect ? ["It may send you on to another site, and we can't see where."] : []),
      linkNextStep,
      ...(front && front !== "www" ? [`The words in front of ${main} can say anything.`] : []),
      ...(name ? [
        name.place === "main" && result.domain?.restricted
          ? restrictedMain(name.text, result.domain.restricted)
          : namePlaces[name.place](name.text),
        "Check their real web address yourself.",
      ] : []),
      ...(result.relationship ? [relationships[result.relationship]] : []),
      // Straight after a match, so the match is never read as the site being genuine.
      ...(result.relationship === "exact" ? [EXACT_HOST_LIMIT] : []),
      ...(result.invalidExpected ? ["Enter a name, such as Royal Mail, or a web address."] : []),
      ...result.notes.filter(shown).filter(isWarning).map((note) => notes[note]),
      ...(result.relationship === "exact" ? [] : [EXACT_HOST_LIMIT]),
    ],
    details: [
      fullHost,
      ...(result.suppliedHost !== result.host ? [`As typed: ${result.suppliedHost}`] : []),
      ...(result.scheme ? [`Starts with: ${result.scheme.toUpperCase()}`] : []),
      ...(result.port ? [`Port: ${result.port}`] : []),
      ...(result.path !== "/" ? [`Page: ${result.path}`] : []),
      ...(result.hasQueryOrFragment ? ["The address includes extra parameters or a page fragment. Their contents are hidden."] : []),
      ...(result.expected ? [`Address you gave: ${result.expected}`] : []),
      ...result.notes.filter(shown).filter((note) => !isWarning(note)).map((note) => notes[note]),
      "We can't tell who sent it, where it may redirect or what happens if it is used.",
    ],
  };
}
