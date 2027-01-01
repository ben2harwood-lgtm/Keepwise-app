import { PRIVACY_VERIFICATION } from "./privacy-verification";

/**
 * The privacy line on the "opening soon" page. Opening any page sends an internet address, so people are told who gets it and why, also where
 * nothing else is open (Astra roll-106 Q11 J01-6). The facts are the opening privacy notice's own (app/privacy/page.tsx).
 *
 * HELD. The page has no privacy line until the outside check is clean and Ben has signed this one. The change that sets `held` to false
 * records the approval too; tests/holding.test.ts fails otherwise. It also waits until we have checked what protects emails that Zoho handles
 * outside the UK (supportInboxWords, Zoho's signed agreement): those words follow this line on the page (Astra roll-115 Q04 J01-2).
 */
export const HOLDING_PRIVACY = {
  held: true as boolean,
  id: "CLM-1227-073",
  wording: "FRM Systems Ltd runs KeepWise and is responsible for your information. When you open this page, Cloudflare, which runs our website for us, receives your internet address, the page you asked for, the time and some details of your browser. It can work out from your internet address which country you are probably in. We use these to show you the page and to stop attacks. Our legal basis is our legitimate interest in running the site and keeping it secure. We can see some of these records for up to 31 days. Cloudflare may keep its own for longer and may handle them outside the UK. Its standard agreement covers transfers from the UK. For the United States it relies on the UK Extension to the EU-US Data Privacy Framework. Where UK adequacy rules don’t cover a transfer, it uses approved contract terms with the UK Addendum. If you email us, Zoho, which runs our inbox for us, handles your message and may do so outside the UK. We use your email address and message to answer you and deal with any follow-up or complaint. For ordinary questions, our legal basis is our legitimate interest in helping you. For data protection complaints and requests to use your rights, it is our legal duty to deal with them. We remove ordinary messages from our inbox within 12 months of the last one. We keep messages about a complaint, a legal claim or a request to use your rights until it is settled, if that takes longer. After a message leaves the bin, Zoho normally keeps it recoverable for 30 days and removes it from its standard backups after three months. Zoho keeps its records of emails sent and received, which include email addresses, for six months. You can ask for a copy of the protections used. You can ask to see, correct or delete what we hold about you, or ask us to restrict how we use it. To do any of this or to complain, email hello@keepwise.uk. You can also complain to the Information Commissioner’s Office at ico.org.uk.",
  /** Its own paragraph, because the right to object must stand apart from the rest (UK GDPR Article 21(4); Astra roll-128). */
  objection: "You can object to how we use your information when our legal basis is our legitimate interest. That covers showing you this page, keeping it secure and answering ordinary questions. Email hello@keepwise.uk.",
};

export const holdingPrivacyHeld = (): boolean => HOLDING_PRIVACY.held || !PRIVACY_VERIFICATION.supportInboxWords;
