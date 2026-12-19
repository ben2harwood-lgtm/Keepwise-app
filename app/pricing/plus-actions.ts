"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { appOrigin, newFlowNonce, validEmail } from "../../lib/auth/policy";
import { getDb } from "../../lib/db";
import { senderSettings } from "../../lib/notices/provider";
import { plusCopy, showPlusPanel } from "../../lib/plus-interest";

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
async function ownOrigin() {
  const origin = appOrigin();
  return origin && (await headers()).get("origin") === origin;
}

export async function registerInterest(form: FormData) {
  if (!showPlusPanel() || !(await ownOrigin()) || !(form instanceof FormData)) return null;
  if (["adult", "consent", "email"].some(field => form.getAll(field).length !== 1) ||
      form.get("adult") !== plusCopy.adult || form.get("consent") !== plusCopy.consent) return null;
  const email = form.get("email");
  if (!validEmail(email) || /[<>,;]/.test(email)) return null;
  const settings = senderSettings();
  const db = getDb();
  if (!settings || !db) return null;
  const token = newFlowNonce();
  const { data, error } = await db.rpc("kw_plus_register", {
    address: email.toLowerCase(), consent: plusCopy.consent, sender: settings.from, receipt: digest(token),
  });
  return !error && data === true ? token : null;
}

export async function withdrawInterest(token: string) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token) || !(await ownOrigin())) return false;
  const db = getDb();
  if (!db) return false;
  const { data, error } = await db.rpc("kw_plus_withdraw", { receipt: digest(token) });
  return !error && data === true;
}
