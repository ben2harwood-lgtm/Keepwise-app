import { claims } from "../../content/claims/register.json";
import { claimText } from "../../scripts/approved-wording.mjs";

const plain = (words: string) => words.replace(/<Tel n="([^"]+)" \/>/g, "$1").replace(/&apos;/g, "'").replace(/\s+/g, " ").trim();

/**
 * The lines Ben hasn't approved in full. One claim can hold a line sentence by sentence, and a sentence that already
 * shows on a live page has a claim of its own, so this takes away every approved sentence and looks for words left over.
 */
export function unapproved(lines: readonly string[], register: readonly { status: string; approvedBy?: string | null }[] = claims) {
  const approved = register.filter((claim) => claim.status === "approved" && claim.approvedBy === "Ben")
    .flatMap((claim) => claimText(claim as never) as string[]).map(plain).filter((words) => /\w/.test(words)).sort((a, b) => b.length - a.length);
  return lines.filter((line) => {
    let left = ` ${plain(line)} `;
    for (const words of approved) left = left.split(` ${words} `).join("  ");
    return /\w/.test(left);
  });
}
