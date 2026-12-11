import { brand } from "./brand";
import { verificationComplete } from "./privacy-verification";

const detail = (value: string | undefined) => value?.trim() || "to be confirmed";
export const legal = {
  name: detail(process.env.NEXT_PUBLIC_LEGAL_NAME),
  address: detail(process.env.NEXT_PUBLIC_LEGAL_ADDRESS),
  icoNumber: detail(process.env.NEXT_PUBLIC_ICO_NUMBER),
  vatLine: process.env.NEXT_PUBLIC_VAT_LINE?.trim() || "",
  supportEmail: detail(brand.supportEmail.trim() === "hello@example.com" ? undefined : brand.supportEmail),
  // Ben chose Cloudflare (wrangler.jsonc); the setting stays as an override.
  hostingProvider: process.env.NEXT_PUBLIC_HOSTING_PROVIDER?.trim() || "Cloudflare",
  dataProvider: process.env.NEXT_PUBLIC_DATA_PROVIDER?.trim() || "our database and sign-in provider",
  emailSender: process.env.NEXT_PUBLIC_EMAIL_SENDER?.trim() || "our email sender",
};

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
  return [legal.name, legal.address, legal.supportEmail].every(value => value !== "to be confirmed");
}

// Seller readiness only; provider configuration and launch approval remain separate gates.
export function canSell(): boolean {
  return legalReady();
}
