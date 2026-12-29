import { readLink, type LinkResult } from "./sender";

const representableActions = {
  wifi: "Wi-Fi configuration",
  "dpp": "Wi-Fi set-up",
  tel: "Telephone call",
  sms: "Text message",
  smsto: "Text message",
  mailto: "Email",
  "upi": "Payment request",
  "bitcoin": "Payment request",
  "lightning": "Lightning request",
  "ethereum": "Ethereum transaction request",
  "payto": "Payment request",
  "otpauth": "Authenticator set-up",
  vcard: "Contact card",
} as const;

export type QrPayload =
  | { kind: "address"; address: LinkResult }
  | { kind: "action"; label: string }
  | { kind: "text"; text: string }
  | { kind: "empty" };

export function describeQrPayload(payload: string, expected = ""): QrPayload {
  const value = payload.trim();
  if (!value) return { kind: "empty" };
  if (/^https?:/i.test(value) || /^\/\//.test(value)) {
    return { kind: "address", address: readLink(payload, expected) };
  }
  const scheme = value.match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase();
  if (/^begin:vcard(?:\r?\n|$)/i.test(value)) return { kind: "action", label: representableActions.vcard };
  if (scheme && Object.prototype.hasOwnProperty.call(representableActions, scheme)) {
    return { kind: "action", label: representableActions[scheme as keyof typeof representableActions] };
  }
  if (scheme) return { kind: "address", address: { kind: "unsupported", scheme } };
  const text = payload.replace(/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, (character) => {
    return " U+" + character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0") + " ";
  });
  return { kind: "text", text };
}
