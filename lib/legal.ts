import { brand } from "./brand";
import { verificationComplete } from "./privacy-verification";
import { syncLive as sharingLive, syncDisclosed } from "./sync/switch";

const detail = (value: string | undefined) => value?.trim() || "to be confirmed";
export const legal = {
  name: detail(process.env.NEXT_PUBLIC_LEGAL_NAME),
  companyNumber: detail(process.env.NEXT_PUBLIC_COMPANY_NUMBER),
  registeredIn: process.env.NEXT_PUBLIC_REGISTERED_IN?.trim() || "England and Wales",
  registeredOffice: detail(process.env.NEXT_PUBLIC_REGISTERED_OFFICE),
  address: detail(process.env.NEXT_PUBLIC_LEGAL_ADDRESS),
  // The ICO registration must be in the selling company's name.
  icoNumber: detail(process.env.NEXT_PUBLIC_ICO_NUMBER),
  vatLine: process.env.NEXT_PUBLIC_VAT_LINE?.trim() || "",
  supportEmail: detail(brand.supportEmail.trim() === "hello@example.com" ? undefined : brand.supportEmail),
  // Ben chose Cloudflare (wrangler.jsonc); the setting stays as an override.
  hostingProvider: process.env.NEXT_PUBLIC_HOSTING_PROVIDER?.trim() || "Cloudflare",
  dataProvider: process.env.NEXT_PUBLIC_DATA_PROVIDER?.trim() || "our database and sign-in provider",
  emailSender: process.env.NEXT_PUBLIC_EMAIL_SENDER?.trim() || "our email sender",
};

/** Plain text shared by the website, printable receipts and both email formats. */
export const sellerDisclosure = `${legal.name}, registered in ${legal.registeredIn} under company number ${legal.companyNumber}. `
  + `Registered office: ${legal.registeredOffice}. Trading address: ${legal.address}. Email: ${legal.supportEmail}.`
  + (legal.vatLine ? ` ${legal.vatLine}` : "");

/**
 * The privacy notice's retention periods and transfer safeguards stay provisional, and the notice stays a draft,
 * until every provider check is recorded in lib/privacy-verification.ts (a reviewed PR; there is no setting).
 */
export function privacyChecked(): boolean {
  return verificationComplete();
}

/** The privacy notice leaves Draft only with seller details, the ICO registration and every provider check recorded. */
export function privacyNoticeReady(): boolean {
  return legalReady() && legal.icoNumber !== "to be confirmed" && privacyChecked();
}

export function legalReady(): boolean {
  return [legal.name, legal.companyNumber, legal.registeredIn, legal.registeredOffice, legal.address, legal.supportEmail]
    .every(value => value !== "to be confirmed");
}

// Seller readiness only; provider configuration and launch approval remain separate gates.
export function canSell(): boolean {
  return legalReady();
}

/** Household sharing is described on the legal pages while it is live or paused (lib/sync/switch.ts). */
export function syncLive(): boolean { return syncDisclosed(); }
/** Automatic deletion is switched on: the job secret is set AND RETENTION_ERASE=1 (set only with the monthly erase schedule). */
export function retentionRunning(secret: string | undefined = process.env.RETENTION_JOB_SECRET,
  erase: string | undefined = process.env.RETENTION_ERASE): boolean {
  return (secret ?? "").length >= 32 && erase === "1";
}
/** Sharing is actually on (not paused): for wording that only holds while it runs. */
export function sharingOn(): boolean { return sharingLive(); }
