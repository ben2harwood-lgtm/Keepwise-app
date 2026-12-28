import type { HandoverDevice, HandoverKind } from "./model";

const consultedOn = "2026-11-27";
/** The three Google pages were read again on 28 Dec 2026 for their source records (content/sources/18). */
const androidConsultedOn = "2026-12-28";

type Guide = { id: string; label: string; href: string; consultedOn: string };

const appleTransfer: Guide = {
  id: "src-apple-transfer-recovery-order",
  label: "Apple guidance for transferring or recycling an iPhone or iPad",
  href: "https://support.apple.com/en-gb/109511",
  consultedOn,
};
const androidAccounts: Guide = {
  id: "handover-android-accounts",
  label: "Google guidance for removing an account from an Android device",
  href: "https://support.google.com/android/answer/7664951?hl=en-GB",
  consultedOn: androidConsultedOn,
};
const androidReset: Guide = {
  id: "handover-android-reset",
  label: "Google’s factory-reset preparation and maker-specific guidance",
  href: "https://support.google.com/android/answer/6088915?hl=en-GB",
  consultedOn: androidConsultedOn,
};
const androidUsers: Guide = {
  id: "handover-android-users",
  label: "Google guidance on separate Android users and guest accounts",
  href: "https://support.google.com/android/answer/2865483?hl=en-GB",
  consultedOn: androidConsultedOn,
};

export function makerGuidance(kind: HandoverKind, device: HandoverDevice) {
  if (kind === "lend") return {
    ownerOnly: false,
    links: device === "android" ? [androidUsers] : [],
    detail: "For a loan, plan how to keep the owner’s accounts separate and how to hand the device back.",
  };
  return {
    ownerOnly: true,
    links: device === "apple" ? [appleTransfer] : device === "android" ? [androidAccounts, androidReset] : [],
    detail: "Read the instructions for your exact model before the owner considers signing out or erasing data. Keep the owner’s copy and working recovery route available first.",
  };
}
