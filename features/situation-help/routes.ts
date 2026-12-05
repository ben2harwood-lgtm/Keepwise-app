const google = "https://support.google.com/accounts/answer/";
const consulted = "2026-11-27";

export const emergencyHref = "/emergency";

function route(label: string, url: string) {
  return { label, url, consulted };
}

export const accountRoutes = {
  "google-signed-in": route("Google Account · Review unfamiliar account activity", google + "6294825?hl=en-GB"),
  "google-locked-out": route("Google Account · Recover sign-in access", google + "7682439?hl=en-GB"),
  apple: route("Apple Account · Security and recovery options", "https://support.apple.com/en-us/102560"),
};

export const deviceRoutes = {
  apple: route("Apple Find My · Locate or mark a device as lost", "https://support.apple.com/en-us/101593"),
  android: route("Google Find Hub · Locate or mark a device as lost", "https://support.google.com/android/answer/6160491?hl=en-GB"),
};

export const regions = ["england-wales-ni", "scotland", "outside-uk"] as const;
export type Region = (typeof regions)[number];

export function fraudRoutes(region: Region | "", situation: "message" | "money") {
  if (region === "" || region === "outside-uk") return [];
  if (situation === "message") return [route("GOV.UK · Report a suspicious message", "https://www.gov.uk/report-suspicious-emails-websites-phishing/report-internet-scams-and-phishing")];
  return region === "scotland"
    ? [route("Police Scotland · Reporting routes including 101", "https://www.scotland.police.uk/contact-us/how-to-report-a-crime/")]
    : [route("Report Fraud · England, Wales and Northern Ireland", "https://www.reportfraud.police.uk/should-i-report-to-report-fraud/")];
}

export const bankGuidance = route("Stop! Think Fraud · Contacting your bank or payment provider", "https://stopthinkfraud.campaign.gov.uk/reporting-fraud/");

export const followUpRoutes = [
  accountRoutes["google-signed-in"],
  accountRoutes.apple,
  route("FCA · Recovery scams after investment fraud", "https://www.fca.org.uk/consumers/recovery-room-scams"),
];
