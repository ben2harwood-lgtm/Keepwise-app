/**
 * Made-up purchase events for the local test stack. Command line only, development only.
 *   node scripts/local-stack/billing-event.mjs paid <email>
 *   node scripts/local-stack/billing-event.mjs refunded <email>
 * It builds a made-up event with made-up ids and applies it through the same three database
 * functions the real purchase path uses. It talks only to the stand-in on this Mac (127.0.0.1).
 */
import { API_URL, KEYS } from "./config.mjs";
import { createClient } from "@supabase/supabase-js";
import { eventDigest, madeUpEvent, madeUpSessionId, MADE_UP_PRICE_ID, membershipPence } from "./made-up-event.mjs";

const stop = (message) => { console.error(message); process.exit(1); };
const [kind, address] = process.argv.slice(2);
if (!["paid", "refunded"].includes(kind) || !address) stop("Usage: node scripts/local-stack/billing-event.mjs paid|refunded <email>");
const email = address.trim().toLowerCase();

const db = createClient(API_URL, KEYS.service, { auth: { persistSession: false, autoRefreshToken: false } });
const must = (result, doing) => {
  if (!result.error) return result.data;
  const down = /fetch failed/i.test(`${result.error.message} ${result.error.details ?? ""}`);
  return stop(down ? `No local test stack at ${API_URL}. Start it first: node scripts/local-stack/start.mjs`
    : `${doing} was refused: ${result.error.message}`);
};

const user = must(await db.from("users").select("id,auth_subject").eq("email", email), "Reading the account")[0];
if (!user?.auth_subject) stop(`No signed-in account for ${email} yet. Sign in through the app first, then run this again.`);

let intent = must(await db.from("billing_intents").select("*").eq("user_id", user.id).eq("tier", "system"), "Reading the purchase")[0];
if (kind === "refunded" && !intent?.paid_at) stop(`Nothing to refund: ${email} has no made-up payment. Run "paid" first.`);
if (!intent) {
  intent = must(await db.rpc("kw005_create_intent", { subject: user.auth_subject, package: "system",
    provider_price: MADE_UP_PRICE_ID, amount: membershipPence() }), "Creating the purchase");
}
must(await db.rpc("kw005_bind_session", { intent: intent.id, provider_session: madeUpSessionId(intent.id) }), "Binding the made-up checkout");
const event = madeUpEvent(kind, intent);
must(await db.rpc("kw005_apply_event", { e: event, digest: eventDigest(event) }), `Applying the made-up ${kind} event`);

const purchase = must(await db.from("purchases").select("status,amount_pence,updates_until").eq("user_id", user.id).eq("tier", "system"), "Reading the result")[0];
console.log(`Sent made-up event ${event.id} through the database functions.`);
console.log(`${email}: membership purchase is now "${purchase?.status ?? "missing"}" (${purchase?.amount_pence ?? "?"} pence, updates until ${purchase?.updates_until ?? "?"}).`);
if (kind === "paid" && purchase?.status === "refunded") console.log("A refund is final for an account. To try a paid unlock again, sign in with another made-up address.");
