import { brand } from "./brand";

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

export function legalReady(): boolean {
  return [legal.name, legal.address, legal.supportEmail].every(value => value !== "to be confirmed");
}

// Seller readiness only; provider configuration and launch approval remain separate gates.
export function canSell(): boolean {
  return legalReady();
}
