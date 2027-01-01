import { availability } from "../components/marketing/product";
import { displayItems } from "../components/marketing/served";
import { approved } from "./household/copy";
import { canSell, libraryRequirements, paymentMethod, supplyLimits } from "./legal";
import { offer, wholeOffer } from "./offer";
import { syncDisclosed } from "./sync/switch";
import { wordingSignedOff } from "./trust/claims";

/** "copy" names an approval of its own, as components/household/HouseholdGlance.tsx asks for the dashboard. */
type Line = { needs: keyof typeof availability; copy?: "dashboard"; name: string; what: string };
export type OfferLine = { name: string; what: string; href?: string };

/** Who can buy, and what they need. The same words as checkout and the terms. */
export const buyerNeeds = [supplyLimits, libraryRequirements, paymentMethod];

/** Only what a visitor or member can open in this release. */
const open = (lines: readonly Line[]): OfferLine[] =>
  displayItems(lines.filter(({ copy }) => !copy || approved(copy)).map(({ needs, ...line }) => ({ ...line, ...availability[needs] })), true)
    .map(({ item, href }) => ({ name: item.name, what: item.what, href }));

/** The whole offer as it stands today, or null while any line it would show still waits for sign-off. */
export function wholeOfferToday() {
  // The seller must be named beside the price. The words say one adult signs in, so they stop once sharing has been open.
  if (!canSell() || syncDisclosed()) return null;
  const { title, lede, helpLead, freeButton, memberIntro, yearTitle, oneAdult } = wholeOffer;
  const free = open(wholeOffer.free);
  const member = open(wholeOffer.member);
  const year = open(wholeOffer.year);
  // Every sentence the new layout adds goes in this list. Nothing may be added to the page after the check.
  const lines = [title, lede, helpLead, freeButton, memberIntro, yearTitle, oneAdult, offer.isnt, ...buyerNeeds,
    ...[...free, ...member, ...year].flatMap(({ name, what }) => [name, what])];
  if (!wordingSignedOff(lines, "/pricing")) return null;
  return { title, lede, helpLead, freeButton, free, memberIntro, member, yearTitle, year, oneAdult, isnt: offer.isnt };
}
