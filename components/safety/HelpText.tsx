import React from "react";
import { plain, type Block } from "../../lib/safety/help-pages";
import { Dial, withStops } from "./Dial";

/** Words that open an official page, or a card on /emergency. A line keeps its exact words; only what a tap does changes. */
const LINKS: Record<string, string> = {
  "Can't speak or hear?": "#no-voice",
  "Get urgent help now": "#distress",
  "Get blackmail help now": "#child-threatened",
  "Get picture help": "#image-shared",
  "get bullying help": "#bullying",
  "Get help privately": "#support-options",
  "get help privately first": "#support-options",
  "Other ways to get help": "#support-options",
  "worried about a child": "#worried",
  "grooming help": "#grooming",
  "missing child help": "#missing",
  "bullying help": "#bullying",
  "harmful content help": "#platform",
  "See what to say when you call": "#when-you-call",
  "Worried about forced marriage? Get help here": "https://www.gov.uk/stop-forced-marriage",
  "Forced Marriage Unit": "https://www.gov.uk/stop-forced-marriage",
  "Worried about another adult's money? Get help here": "#another-adult",
  "Follow step 1 first": "/first-hour#stop",
  "safe calling advice in step 2": "/first-hour#bank",
  "See reporting numbers": "/first-hour#report",
  "What to do in the first hour after a scam": "/first-hour",
  "Cyberbullying: what to do first": "/guides/cyberbullying",
  "code word and callback rule": "/code-word",
  "Report Remove": "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/",
  "Take It Down": "https://takeitdown.ncmec.org/",
  "StopNCII": "https://stopncii.org/",
  "Check the Revenge Porn Helpline's opening times": "https://revengepornhelpline.org.uk/",
  "CEOP": "https://www.ceop.police.uk/ceop-reporting/",
  "www.iwf.org.uk/report/": "https://www.iwf.org.uk/report/",
  "Report Harmful Content for": "https://reportharmfulcontent.com/",
  "Report Fraud online": "https://www.reportfraud.police.uk/",
  "NSPCC Helpline": "https://www.nspcc.org.uk/",
  "999bsl.co.uk": "https://999bsl.co.uk/",
  "Childline chat": "https://www.childline.org.uk/get-support/1-2-1-counsellor-chat/",
  "report@phishing.gov.uk": "mailto:report@phishing.gov.uk",
  "85258": "sms:85258",
};
/** The children's services page of each nation, only in the line that lists them. */
const NATIONS: Record<string, string> = {
  England: "https://www.gov.uk/report-child-abuse-to-local-council",
  Scotland: "https://www.mygov.scot/report-child-protection-concern",
  Wales: "https://www.gov.wales/report-suspected-abuse-neglect-or-harm-child-or-young-person",
  "Northern Ireland": "https://www.nidirect.gov.uk/publications/gateway-service-teams-contact-details",
};

/** The same for an adult at risk. Checked 28 December 2026. */
const ADULT_NATIONS: Record<string, string> = {
  England: "https://www.nhs.uk/social-care-and-support/help-from-social-services-and-charities/abuse-and-neglect-adults-at-risk/",
  Wales: "https://www.gov.wales/safeguarding-adults-reporting-suspected-abuse-neglect-or-harm",
  Scotland: "https://www.careinfoscotland.scot/topics/your-rights/adult-support-and-protection/further-information/",
  "Northern Ireland": "https://www.nidirect.gov.uk/articles/who-contact-if-you-suspect-abuse-exploitation-or-neglect",
};

/**
 * Numbers that dial. Left as plain words: 159 and 7726, 101 where another number replaces it or the reader enters it in the Relay UK app, 999 where the reader texts it
 * or taps it in another app, and the textphone numbers.
 */
const NUMBERS = ["(?<!text |Tap )999(?! BSL)", "(?<!instead of |, not |18001 |enter )101", "111", "116 123", "0300 123 2040", "0300 426 0101", "028 9065 0222",
  "0345 6000 459", "0800 1111", "0808 800 5000", "0808 808 8000", "0808 2000 247", "0808 168 9111", "0800 027 1234", "0808 80 10 800", "0808 802 1414", "020 7008 0151", "020 7008 5000", "0800 197 9995"];
const escape = (words: string) => words.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const splitter = (links: Record<string, string>) => new RegExp(
  `(${[...Object.keys(links).sort((a, b) => b.length - a.length).map((words) => `(?<!\\w)${escape(words)}(?!\\w)`), ...NUMBERS.map((n) => `\\b${n}\\b`)].join("|")})`);

/** The page a line is on. A link to a card on another page needs that page's address, and one to this page doesn't. */
export type HelpPage = "/emergency" | "/first-hour" | "/topics/online-harms";
const address = (to: string, page: HelpPage) => {
  const full = to.startsWith("#") ? `/emergency${to}` : to;
  return full.startsWith(`${page}#`) ? full.slice(page.length) : full;
};

/** One line, word for word, with its numbers and links made tappable. `links` adds words that are links only in this line. */
export function HelpText({ line, page, tel, links = {} }: { line: string; page: HelpPage; tel?: string; links?: Record<string, string> }) {
  const all = { ...LINKS, ...(line.startsWith("Find children's social services") ? NATIONS : line.startsWith("Find adult safeguarding services") ? ADULT_NATIONS : {}), ...links };
  // The apps' own page has no `tel` style, and allows no inline ones.
  return withStops(line.split(splitter(all)), (part) => Boolean(tel) && !all[part]).map(({ part, after }, i) => {
    if (i % 2 === 0) return part;
    return all[part] ? <a key={i} href={address(all[part], page)}>{part}</a> : <Dial key={i} n={part} className={tel} after={after} />;
  });
}

/** One paragraph of help. `as` is "li" in the short steps. */
export function HelpBlock({ block, page, tel, as: Tag = "p", links, className }: { block: Block; page: HelpPage; tel?: string; as?: "p" | "li"; links?: Record<string, string>; className?: string }) {
  const words = (line: string) => <HelpText line={line} page={page} tel={tel} links={links} />;
  if (typeof block === "string") return <Tag className={className}>{words(block)}</Tag>;
  if ("heading" in block) return <h4>{block.heading}</h4>;
  if ("lead" in block) return <Tag className={className}><strong>{words(block.lead)}</strong> {words(block.rest)}</Tag>;
  if ("strong" in block) return <Tag className={className}><strong>{words(block.strong)}</strong></Tag>;
  return <Tag id={block.id} className={className}>{words(plain(block))}</Tag>;
}
