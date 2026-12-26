import { availability } from "../components/marketing/product";
import { displayItems } from "../components/marketing/served";
import { comparison, offer, pricingComparisonEnabled, wholeOffer } from "./offer";
import { syncLive } from "./sync/switch";
import { wordingSignedOff } from "./trust/claims";

type Line = { needs: keyof typeof availability; name: string; what: string };
export type OfferLine = { name: string; what: string; href?: string };

/** Only what a visitor or member can open in this release. */
const open = (lines: readonly Line[]): OfferLine[] =>
  displayItems(lines.map(({ needs, ...line }) => ({ ...line, ...availability[needs] })), true)
    .map(({ item, href }) => ({ name: item.name, what: item.what, href }));

/** The whole offer as it stands today, or null while any line it would show still waits for sign-off. */
export function wholeOfferToday() {
  const { title, lede, memberIntro, setUpName, yearTitle, oneAdult } = wholeOffer;
  const free = open(wholeOffer.free);
  const member = open(wholeOffer.member);
  const year = open(wholeOffer.year);
  // While adults can share a plan, this line would be wrong.
  const single = syncLive() ? null : oneAdult;
  // offer.isnt is signed off for the home page. It needs its own sign-off here.
  const lines = [title, lede, memberIntro, setUpName, yearTitle, offer.isnt, ...(single ? [single] : []),
    ...[...free, ...member, ...year].flatMap(({ name, what }) => [name, what])];
  if (!wordingSignedOff(lines, "/pricing")) return null;
  // The first-phone plan itself is free, so membership lists only what it adds to it.
  const [, steps, pack] = offer.youGet;
  const know: string[] = single ? [single, offer.isnt] : [offer.isnt];
  const setUp: OfferLine = { name: setUpName, what: [pricingComparisonEnabled() && comparison.guided, steps, pack].filter(Boolean).join(" ") };
  return { title, lede, free, memberIntro, member: [...member, setUp], yearTitle, year, know };
}
