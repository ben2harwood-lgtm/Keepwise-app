/**
 * Organisations whose names scam messages often borrow, with the web addresses they actually use.
 * Deliberately short and UK-first. A host counts as official when it is one of the listed domains or sits
 * below one. Being official says only who runs the address, never that a message using it is genuine.
 * Recheck this list monthly (owner: the Check anything lane, docs/LANES.md).
 */
export interface Brand {
  readonly name: string;
  /** Lower-case name parts looked for inside a web address, e.g. "royalmail". */
  readonly tokens: readonly string[];
  /** Phrases that name the organisation in message text, matched as whole words. */
  readonly mentions: readonly string[];
  readonly domains: readonly string[];
}

export const BRANDS_CHECKED_ON = "2026-12-07";

export const BRANDS: readonly Brand[] = [
  { name: "Royal Mail", tokens: ["royalmail", "royal-mail"], mentions: ["royal mail"], domains: ["royalmail.com", "royalmail.co.uk", "royalmailgroup.com"] },
  { name: "Post Office", tokens: ["postoffice"], mentions: ["post office"], domains: ["postoffice.co.uk"] },
  { name: "Parcelforce", tokens: ["parcelforce"], mentions: ["parcelforce"], domains: ["parcelforce.com"] },
  { name: "Evri", tokens: ["evri", "myhermes"], mentions: ["evri", "hermes"], domains: ["evri.com", "myhermes.co.uk"] },
  { name: "DPD", tokens: ["dpd"], mentions: ["dpd"], domains: ["dpd.co.uk", "dpd.com", "dpdlocal.co.uk"] },
  { name: "DHL", tokens: ["dhl"], mentions: ["dhl"], domains: ["dhl.com", "dhl.co.uk"] },
  { name: "Yodel", tokens: ["yodel"], mentions: ["yodel"], domains: ["yodel.co.uk"] },
  { name: "FedEx", tokens: ["fedex"], mentions: ["fedex"], domains: ["fedex.com"] },
  { name: "GOV.UK", tokens: ["govuk", "gov-uk", "gov.uk"], mentions: ["gov.uk", "govuk"], domains: ["gov.uk"] },
  { name: "HMRC", tokens: ["hmrc"], mentions: ["hmrc"], domains: ["gov.uk"] },
  { name: "DVLA", tokens: ["dvla"], mentions: ["dvla"], domains: ["gov.uk"] },
  { name: "the NHS", tokens: ["nhs"], mentions: ["nhs"], domains: ["nhs.uk", "nhs.net"] },
  { name: "Patient Access", tokens: ["patient access", "patientaccess"], mentions: ["patient access", "patientaccess"], domains: ["patientaccess.com"] },
  { name: "TV Licensing", tokens: ["tvlicensing", "tv-licensing", "tvlicence", "tv-licence"], mentions: ["tv licensing", "tv licence"], domains: ["tvlicensing.co.uk"] },
  { name: "Amazon", tokens: ["amazon", "amzn"], mentions: ["amazon"], domains: ["amazon.co.uk", "amazon.com", "amzn.to", "amzn.eu", "amazon.de", "amazon.fr", "amazon.es", "amazon.it"] },
  { name: "PayPal", tokens: ["paypal"], mentions: ["paypal"], domains: ["paypal.com", "paypal.me"] },
  { name: "Apple", tokens: ["apple", "appleid", "icloud"], mentions: ["apple", "icloud", "apple id"], domains: ["apple.com", "apple.co", "icloud.com", "me.com"] },
  { name: "Microsoft", tokens: ["microsoft", "office365", "outlook", "msft"], mentions: ["microsoft", "outlook", "office 365"], domains: ["microsoft.com", "live.com", "outlook.com", "office.com", "office365.com", "microsoftonline.com", "sharepoint.com", "onedrive.com"] },
  { name: "Google", tokens: ["google", "gmail"], mentions: ["google", "gmail"], domains: ["google.com", "google.co.uk", "gmail.com", "googlemail.com", "googleusercontent.com", "googleapis.com", "youtube.com"] },
  { name: "RingGo", tokens: ["ringgo"], mentions: ["ringgo"], domains: ["ringgo.co.uk", "myringgo.co.uk"] },
  { name: "Netflix", tokens: ["netflix"], mentions: ["netflix"], domains: ["netflix.com"] },
  { name: "WhatsApp", tokens: ["whatsapp"], mentions: ["whatsapp"], domains: ["whatsapp.com", "wa.me"] },
  { name: "Facebook", tokens: ["facebook"], mentions: ["facebook"], domains: ["facebook.com", "fb.com", "meta.com"] },
  { name: "Instagram", tokens: ["instagram"], mentions: ["instagram"], domains: ["instagram.com"] },
  { name: "eBay", tokens: ["ebay"], mentions: ["ebay"], domains: ["ebay.co.uk", "ebay.com"] },
  { name: "Barclays", tokens: ["barclays"], mentions: ["barclays"], domains: ["barclays.co.uk", "barclays.com"] },
  { name: "HSBC", tokens: ["hsbc"], mentions: ["hsbc"], domains: ["hsbc.co.uk", "hsbc.com"] },
  { name: "Lloyds Bank", tokens: ["lloyds", "lloydsbank"], mentions: ["lloyds"], domains: ["lloydsbank.com", "lloydsbank.co.uk", "lloydsbankinggroup.com"] },
  { name: "NatWest", tokens: ["natwest"], mentions: ["natwest"], domains: ["natwest.com"] },
  { name: "Santander", tokens: ["santander"], mentions: ["santander"], domains: ["santander.co.uk", "santander.com"] },
  { name: "Nationwide", tokens: ["nationwide"], mentions: ["nationwide"], domains: ["nationwide.co.uk"] },
  { name: "Halifax", tokens: ["halifax"], mentions: ["halifax"], domains: ["halifax.co.uk", "halifax-online.co.uk"] },
  { name: "Monzo", tokens: ["monzo"], mentions: ["monzo"], domains: ["monzo.com", "monzo.me"] },
  { name: "Starling Bank", tokens: ["starling", "starlingbank"], mentions: ["starling"], domains: ["starlingbank.com"] },
  { name: "Revolut", tokens: ["revolut"], mentions: ["revolut"], domains: ["revolut.com", "revolut.me"] },
  { name: "TSB", tokens: ["tsb"], mentions: ["tsb"], domains: ["tsb.co.uk"] },
  { name: "First Direct", tokens: ["firstdirect"], mentions: ["first direct"], domains: ["firstdirect.com"] },
  { name: "Virgin Money", tokens: ["virginmoney"], mentions: ["virgin money"], domains: ["virginmoney.com"] },
  { name: "British Gas", tokens: ["britishgas"], mentions: ["british gas"], domains: ["britishgas.co.uk"] },
  { name: "Octopus Energy", tokens: ["octopusenergy"], mentions: ["octopus energy"], domains: ["octopus.energy", "octopusenergy.com"] },
  { name: "EDF", tokens: ["edfenergy"], mentions: ["edf"], domains: ["edfenergy.com"] },
  { name: "Vodafone", tokens: ["vodafone"], mentions: ["vodafone"], domains: ["vodafone.co.uk", "vodafone.com"] },
  { name: "Virgin Media", tokens: ["virginmedia"], mentions: ["virgin media"], domains: ["virginmedia.com"] },
  { name: "Sky", tokens: [], mentions: [], domains: ["sky.com", "sky.co.uk"] },
  { name: "Roblox", tokens: ["roblox"], mentions: ["roblox"], domains: ["roblox.com"] },
  { name: "Steam", tokens: ["steampowered", "steamcommunity"], mentions: ["steam"], domains: ["steampowered.com", "steamcommunity.com"] },
  { name: "Epic Games", tokens: ["epicgames"], mentions: ["epic games", "fortnite"], domains: ["epicgames.com", "fortnite.com"] },
  { name: "TikTok", tokens: ["tiktok"], mentions: ["tiktok"], domains: ["tiktok.com"] },
  { name: "Snapchat", tokens: ["snapchat"], mentions: ["snapchat"], domains: ["snapchat.com"] },
];

/** Real sites whose names happen to contain an organisation's name. Not checked against any organisation. */
export const NOT_IMITATIONS: readonly string[] = ["lloydspharmacy.com", "applebees.com", "skyscanner.net", "outlookindia.com"];

/** Link shorteners hide where a link goes. Listed, not exhaustive. */
export const SHORTENERS: readonly string[] = [
  "bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "rb.gy", "shorturl.at", "tiny.cc", "ow.ly", "rebrand.ly",
  "t.ly", "s.id", "shorturl.me", "bl.ink", "goo.su", "v.gd", "qrco.de", "linktr.ee", "short.gy", "tiny.one", "lnk.at", "bit.do",
  // Organisations' own shorteners still hide where the link goes.
  "goo.gl", "forms.gle", "amzn.to", "amzn.eu", "fb.me", "apple.co", "youtu.be", "lnkd.in", "wa.link",
];

/** Sites where anyone can publish a page, so the address says nothing about who made it. Listed, not exhaustive. */
export const USER_HOSTED: readonly string[] = [
  "sites.google.com", "docs.google.com", "drive.google.com", "storage.googleapis.com", "googleusercontent.com",
  "firebaseapp.com", "web.app", "github.io", "gitlab.io", "netlify.app", "vercel.app", "pages.dev", "workers.dev",
  "wixsite.com", "weebly.com", "blogspot.com", "wordpress.com", "square.site", "glitch.me", "ngrok.io", "ngrok-free.app",
  "onrender.com", "herokuapp.com", "azurewebsites.net", "web.core.windows.net", "blob.core.windows.net",
  "s3.amazonaws.com", "amazonaws.com", "r2.dev", "notion.site", "carrd.co", "typedream.app", "framer.website",
  "forms.office.com", "1drv.ms", "sharepoint.com", "dropbox.com", "dl.dropboxusercontent.com", "telegra.ph",
];

export function isUserHosted(host: string): boolean {
  return USER_HOSTED.some((domain) => host === domain || host.endsWith("." + domain));
}

export function isOfficialFor(host: string, brand: Brand): boolean {
  return brand.domains.some((domain) => host === domain || host.endsWith("." + domain));
}

export function isListedImitationException(host: string): boolean {
  return NOT_IMITATIONS.some((domain) => host === domain || host.endsWith("." + domain));
}

export function officialBrand(host: string): Brand | null {
  return BRANDS.find((brand) => isOfficialFor(host, brand)) ?? null;
}

/** Shorteners run by the organisation whose content they share: a cue worth noting, but ordinary in a friendly message. */
const FIRST_PARTY_SHORTENERS: readonly string[] = ["youtu.be", "forms.gle", "amzn.to", "amzn.eu", "apple.co", "fb.me", "lnkd.in", "goo.gl"];
export function isFirstPartyShortener(host: string): boolean {
  return FIRST_PARTY_SHORTENERS.some((domain) => host === domain || host.endsWith("." + domain));
}

export function isShortener(host: string): boolean {
  return SHORTENERS.some((domain) => host === domain || host.endsWith("." + domain));
}
