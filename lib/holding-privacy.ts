/**
 * The privacy line on the "opening soon" page. Opening any page sends an internet address, so people are told who gets it and why, also where
 * nothing else is open (Astra roll-106 Q11 J01-6). The facts are the opening privacy notice's own (app/privacy/page.tsx).
 *
 * HELD. The page has no privacy line until the outside check is clean and Ben has signed this one. The change that sets `held` to false
 * records the approval too; tests/holding.test.ts fails otherwise.
 */
export const HOLDING_PRIVACY = {
  held: true as boolean,
  id: "CLM-1227-073",
  wording: "FRM Systems Ltd runs KeepWise. When you open this page, Cloudflare, which runs our website for us, receives your internet address, the page you asked for, the time and some details of your browser. We use them to show you the page and to stop attacks, which is our legitimate interest. We can see some of these records for up to 31 days. Cloudflare may keep its own for longer and may use computers outside the UK. To ask for your information, object or complain, email hello@keepwise.uk. You can also complain to the Information Commissioner’s Office at ico.org.uk.",
};
