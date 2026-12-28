const consulted = "2026-12-28";
const reviewBy = "2027-03-28";

/** Preview displays only the references and dates it needs. Authoring records stay outside runtime imports. */
export const previewSources = [
  {
    id: "t12-chromeos-update-policy", title: "Google’s automatic-update policy for the listed Chromebook models",
    url: "https://support.google.com/chrome/a/answer/6220366?hl=en-GB", consulted, reviewBy, sourceUpdated: null,
  },
  {
    id: "t12-chromeos-update-schedule", title: "Google’s device update schedule guide",
    url: "https://support.google.com/chromebook/answer/9367166?hl=en-GB", consulted, reviewBy, sourceUpdated: null,
  },
  {
    id: "t12-chromeos-extended-updates", title: "Google’s extended-update conditions for school and work Chromebooks",
    url: "https://support.google.com/chrome/a/answer/14328032", consulted, reviewBy, sourceUpdated: null,
  },
  {
    id: "t12-chromebook-extended-updates-help", title: "Google’s extended updates help for Chromebook users",
    url: "https://support.google.com/chromebook/answer/14514725", consulted, reviewBy, sourceUpdated: null,
  },
  {
    id: "t12-google-family-link", title: "Google’s Chromebook account controls and ChromeOS minimum",
    url: "https://support.google.com/chromebook/answer/7680868?hl=en-GB", consulted, reviewBy, sourceUpdated: null,
  },
  {
    id: "t12-cloudflare-router", title: "Cloudflare’s home-router DNS documentation",
    url: "https://developers.cloudflare.com/1.1.1.1/setup/router/", consulted, reviewBy, sourceUpdated: "2026-05-01",
  },
  {
    id: "t12-cloudflare-resolver", title: "Cloudflare’s domain-filtering scope",
    url: "https://developers.cloudflare.com/1.1.1.1/setup/#1111-for-families", consulted, reviewBy, sourceUpdated: "2026-05-06",
  },
] as const;

export const [chromePolicy, chromeSchedule, adminExtendedUpdates, extendedUpdates, familyLink, routerDoc, resolverDoc] = previewSources;
