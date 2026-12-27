// Founding Families codes (Ben's terminal only). Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the shell,
// never in a file or in chat. Codes are shown once here and only their hash is stored.
//   node scripts/founding-codes.mjs create 25 "round 1"   make 25 single-use codes (valid 60 days)
//   node scripts/founding-codes.mjs report                 the free, invited line (counts only)
//   node scripts/founding-codes.mjs list                   grant ids, labels and state, no personal data
//   node scripts/founding-codes.mjs revoke <grant-id>      stop an unused code or end an active grant
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";

const [command, ...args] = process.argv.slice(2);
const url = process.env.SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in this shell first."); process.exit(2); }
// The same rule as lib/supabase-url.ts: the key never leaves over plain http, except to this computer.
if (!/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$)/.test(url)) { console.error("SUPABASE_URL must start with https://."); process.exit(2); }
const db = createClient(url, key, { auth: { persistSession: false } });
const digest = code => createHash("sha256").update(code).digest("hex");
const fail = message => { console.error(message); process.exit(1); };

if (command === "create") {
  const count = Number(args[0]); const label = args[1] ?? null;
  if (!Number.isInteger(count) || count < 1 || count > 50) fail("Give a number from 1 to 50.");
  if (label !== null && (label.length > 40 || /@/.test(label))) fail("Keep the label under 40 characters and leave out email addresses and names.");
  const codes = Array.from({ length: count }, () => randomBytes(16).toString("hex"));
  const { error } = await db.from("kw_founding_grants").insert(codes.map(code => ({ code_hash: digest(code), label })));
  if (error) fail("Could not save the codes. Nothing was made.");
  for (const code of codes) console.log(code.match(/.{4}/g).join("-"));
  console.error(`\n${count} codes made. Each works once and expires in 60 days. They are not stored anywhere else, so copy them now.`);
} else if (command === "report") {
  const { data, error } = await db.rpc("kw_founding_report");
  if (error) fail("Could not read the report.");
  console.log(JSON.stringify(data[0] ?? data, null, 2));
} else if (command === "list") {
  const { data, error } = await db.from("kw_founding_grants")
    .select("id,label,created_at,expires_at,redeemed_at,ends_at,revoked_at").order("created_at");
  if (error) fail("Could not list the grants.");
  for (const g of data) {
    const state = g.revoked_at ? "revoked" : g.redeemed_at ? `active until ${g.ends_at.slice(0, 10)}` : Date.parse(g.expires_at) <= Date.now() ? "expired unused" : "unused";
    console.log(`${g.id}  ${g.label ?? ""}  ${state}`);
  }
} else if (command === "revoke") {
  if (!/^[0-9a-f-]{36}$/.test(args[0] ?? "")) fail("Give the grant id from the list command.");
  const { data, error } = await db.rpc("kw_revoke_founding", { grant_id: args[0] });
  if (error) fail("Could not revoke.");
  console.log(data ? "Revoked." : "Nothing to revoke.");
} else {
  fail("Commands: create <count> [label], report, list, revoke <grant-id>");
}
