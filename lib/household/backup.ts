"use client";
import { MAX_MEMBER_FILE_CHARS, parseBackupFile, type MemberBackup } from "../member/state";
import type { MemberSchema } from "../member/types";
import { currentAccount, verifyAccount } from "./browser-privacy";

// Allow for UTF-8 and base64. The decrypted file still has the original strict size and field checks.
export const MAX_DOWNLOAD_BYTES = 4 * MAX_MEMBER_FILE_CHARS + 256;

async function backupCrypto(account: ReturnType<typeof currentAccount>) {
  const { fromBase64, toBase64 } = await import("../sync/crypto");
  if (currentAccount() !== account) throw new Error("Account changed");
  const raw = fromBase64(account.backup, 32);
  if (!raw) throw new Error("Invalid account");
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  return { key, fromBase64, toBase64 };
}

/** An account-bound envelope. No account identifier in the file and no plaintext preview before verification. */
export async function sealBackup(backup: MemberBackup) {
  const account = await verifyAccount();
  const { key, toBase64 } = await backupCrypto(account);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(backup));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
  if (currentAccount() !== account) throw new Error("Account changed");
  return JSON.stringify({ version: 1, iv: toBase64(iv), data: toBase64(new Uint8Array(encrypted)) });
}

const previews = new WeakMap<MemberBackup, ReturnType<typeof currentAccount>>();
export function belongsToAccount(backup: MemberBackup) {
  return previews.get(backup) === currentAccount();
}

export async function openBackup(text: string, schema: MemberSchema) {
  if (text.length > MAX_DOWNLOAD_BYTES) return null;
  try {
    const account = await verifyAccount();
    const file = JSON.parse(text);
    if (file?.version !== 1 || Object.keys(file).length !== 3) return null;
    const { key, fromBase64 } = await backupCrypto(account);
    const iv = fromBase64(file.iv, 12);
    const data = fromBase64(file.data);
    if (!iv || !data) return null;
    const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    if (currentAccount() !== account) return null;
    const parsed = parseBackupFile(new TextDecoder().decode(bytes), schema);
    if (parsed) previews.set(parsed, account);
    return parsed;
  } catch { return null; }
}
