// Match prose, record IDs and Markdown link targets with the same spelling rules.
function words(value: string): string {
  return value.replace(/%[0-9a-f]{2}/gi, (hex) => String.fromCharCode(parseInt(hex.slice(1), 16)))
    .normalize("NFKC").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z0-9]+/g, " ");
}

export function supersededOrder(value: string): string | null {
  const s = words(value)
    .replace(/\b(?:0?4(?:th)? dec(?:ember)?(?: 2026)?|2026 12 04|0?4 12 2026)\b/g, "4 dec");
  // The historical snapshots linked in the gate guide also count as citations.
  if (/\b757114f[0-9a-f]* (?:app terms page|lib offer)\b/.test(s)) return "manual repurchase";
  if (/\b(?:a53c598|eb60665)[0-9a-f]* docs launch subscriptions\b/.test(s)) return "January access";
  if (/\bben(?: s)? switch on steps\b/.test(s)) return "BEN_SWITCH_ON_STEPS";
  if (/\b(?:manual(?:ly)? (?:re ?purchase|renewal)|renew by buying again|does not renew by itself)\b/.test(s)
    || /\b4 dec (?:keep ?wise )?master\b/.test(s)
    || /\bmaster(?: plan| order| brief)?(?: rev 3 2)?(?: dated)? 4 dec\b/.test(s)) {
    return "4 Dec master / manual repurchase";
  }
  if (/\b(?:christmas jan(?:uary)?|founding access start|(?:0?4|18)(?:th)? jan(?:uary)? 2027|2027 01 (?:04|18))\b/.test(s)
    || /\b(?:christmas|jan(?:uary)?)(?: 202[67])? (?:founding )?access\b/.test(s)
    || /\baccess (?:(?:starts|opens|from|at|on|in|until|after|before) ){0,3}(?:christmas|(?:(?:0?4|18)(?:th)? )?jan(?:uary)?)\b/.test(s)) {
    return "Christmas / January access";
  }
  return null;
}

const sensitive = {
  emergency: /\b(?:emergency|emergencies|signpost|999)\b/,
  safeguarding: /\b(?:safeguarding|child safety|child protection|online harms)\b/,
  legal: /\b(?:legal|terms|privacy|refunds?|cancellation)\b/,
  payment: /\b(?:payments?|billing|checkout|stripe|pricing|subscriptions?|renewals?)\b/,
};

export type WordingArea = keyof typeof sensitive;
export const wordingAreas = Object.keys(sensitive) as WordingArea[];

export function sensitiveAreas(value: string): WordingArea[] {
  const s = words(value);
  return wordingAreas.filter((area) => sensitive[area].test(s));
}
