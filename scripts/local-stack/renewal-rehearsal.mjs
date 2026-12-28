/** Isolated, synthetic-only rehearsal. No provider, sends, existing accounts or reset. */
import { PG_PORT, KEYS } from "./config.mjs";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { madeUpEvent, madeUpSessionId, MADE_UP_PRICE_ID } from "./made-up-event.mjs";

const DAY = 86_400_000;

/** @param {Record<string, string | undefined>} env */
export function rehearsalBoundary(env = process.env) {
  if (![undefined, "development", "test"].includes(env.NODE_ENV) || env.VERCEL_ENV ||
      env.MEMBERSHIP_ACCESS_DAYS !== "365" || env.LIBRARY_PREVIEW === "1") {
    throw new Error("Renewal rehearsal requires local development, MEMBERSHIP_ACCESS_DAYS=365 and no library preview.");
  }
  for (const key of ["APP_URL", "NEXT_PUBLIC_APP_URL", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"]) {
    if (!env[key]) continue;
    const url = new URL(env[key]);
    if (url.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
        url.username || url.password || url.search || url.hash) throw new Error(`${key} must be loopback-only HTTP.`);
  }
}

export function syntheticFixture(email) {
  if (!/^renewal-rehearsal-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}@example\.test$/.test(email)) {
    throw new Error("Only a fresh renewal-rehearsal UUID at example.test is allowed.");
  }
  return email;
}

/** Same fake hand-off already used by the local PostgreSQL checkout tests; never fetch this URL. */
export async function rehearsalCheckout(intent) {
  const id = madeUpSessionId(intent.id);
  return { id, url: `https://checkout.stripe.com/c/pay/${id}`, intentId: intent.id,
    tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency };
}

/**
 * io supplies the real app checkout/event/access functions and the local database adapter.
 * The first capture is historical; only access reads advance their clock.
 * Only the fresh unpaid first intent is backdated to admit its historical capture.
 * chooseRenewal is an explicit adult choice, called only after access has closed.
 * @param {any} io @param {(expired: any) => Promise<boolean>} chooseRenewal
 * @param {Record<string, string | undefined>} env
 */
export async function renewalRehearsal(io, chooseRenewal, env = process.env) {
  rehearsalBoundary(env);
  const email = syntheticFixture(`renewal-rehearsal-${randomUUID()}@example.test`);
  const adult = await io.createAdult(email); // insert/sign-in a NEW fixture; never look up an input account
  if (adult.email !== email || adult.hasPaidPurchase || adult.isAdmin) throw new Error("Fixture must be a new synthetic adult.");
  const firstAt = Date.now() - 365 * DAY - 60_000;
  const first = await io.checkout("system", adult, firstAt);
  const purchaseEvent = madeUpEvent("paid", { ...first, created_at: new Date(firstAt).toISOString() });
  await io.apply(purchaseEvent);
  const purchased = await io.read(adult.id, firstAt);
  await io.report("1. Synthetic purchase completed", purchased);
  await io.report("2. Access open; actual end date", purchased);
  if (!purchased.open || !purchased.endsAt) throw new Error("First purchase did not open access.");
  const end = Date.parse(purchased.endsAt);
  const expired = await io.read(adult.id, end);
  await io.report("3. At the end date: access closed; renewal available", expired);
  if (expired.open || !expired.renewalAvailable) throw new Error("Expiry boundary was not closed and renewable.");
  if (!await chooseRenewal(expired)) return { email, purchased, expired, renewed: null };
  const renewal = await io.checkout("stay-current", expired.adult);
  const unpaid = await io.read(adult.id, Date.now());
  await io.report("4. Renewal chosen; unpaid checkout leaves access closed", unpaid);
  if (unpaid.open) throw new Error("Unpaid renewal opened access.");
  const renewalEvent = madeUpEvent("paid", renewal);
  await io.apply(renewalEvent);
  const renewed = await io.read(adult.id, Date.now());
  await io.report("5. Renewal paid; access restored; actual new end date", renewed);
  if (!renewed.open || Date.parse(renewed.endsAt) !== Date.parse(renewalEvent.capturedAt) + 365 * DAY) {
    throw new Error("Renewal did not restore exactly the existing 365-day period from payment.");
  }
  return { email, purchased, expired, unpaid, renewed, purchaseEvent, renewalEvent, renewal };
}

/** Node 24's type stripping loads the existing app modules; resolve their extensionless imports locally. */
export async function appFunctions() {
  const { registerHooks } = await import("node:module");
  const { existsSync, readFileSync } = await import("node:fs");
  const hook = registerHooks({ resolve(specifier, context, next) {
    if (specifier.startsWith(".") && context.parentURL?.startsWith(new URL("../../lib/", import.meta.url).href)) {
      const ts = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(ts)) return next(ts.href, context);
    }
    if (["next/headers", "next/cache"].includes(specifier)) return next(`${specifier}.js`, context);
    return next(specifier, context);
  }, load(url, context, next) {
    // The app imports named fields from its JSON files, as its bundler allows. Node offers only the whole file.
    if (!url.startsWith(new URL("../../lib/", import.meta.url).href) || !url.endsWith(".json")) return next(url, context);
    const data = JSON.parse(readFileSync(new URL(url), "utf8"));
    const fields = Array.isArray(data) ? [] : Object.keys(data).filter((name) => /^[a-z]\w*$/i.test(name) && name !== "default");
    return { format: "module", shortCircuit: true, source: `const data = ${JSON.stringify(data)};\nexport default data;\n${fields.map((name) => `export const ${name} = data.${name};`).join("\n")}` };
  } });
  try {
    const [checkout, session, membership, billing] = await Promise.all([
      import("../../lib/checkout.ts"), import("../../lib/auth/session.ts"),
      import("../../lib/membership.ts"), import("../../lib/billing/fulfilment.ts"),
    ]);
    return { ...checkout, ...session, ...membership, ...billing };
  } finally { hook.deregister(); }
}

async function main() {
  rehearsalBoundary();
  if (process.argv.slice(2).join(" ") !== "--renew") throw new Error("Usage: MEMBERSHIP_ACCESS_DAYS=365 node scripts/local-stack/renewal-rehearsal.mjs --renew (explicitly choose a synthetic renewal)");
  const app = await appFunctions();
  const [{ startStack }, { createClient }, { mkdtemp, mkdir }, path] = await Promise.all([
    import("./stack.mjs"), import("@supabase/supabase-js"), import("node:fs/promises"), import("node:path"),
  ]);
  const root = path.join(process.cwd(), ".local-stack", "renewal-rehearsal");
  await mkdir(root, { recursive: true });
  const dir = await mkdtemp(path.join(root, "run-"));
  const stack = await startStack({ dir, pgPort: PG_PORT, apiPort: 0, appUrl: "http://localhost:3999" });
  try {
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false, autoRefreshToken: false } });
    const store = app.identityStore(db);
    let fixture;
    const result = await renewalRehearsal({
      async createAdult(email) {
        // A new subject and unique email: conflicts fail instead of claiming an existing account.
        fixture = await app.ensureAdultIdentity({ id: randomUUID(), email }, store);
        if (!fixture) throw new Error("Could not insert fresh fixture.");
        return { id: fixture.id, email, isAdmin: false, hasPaidPurchase: false, isCurrent: false };
      },
      async checkout(tier, adult, historicalAt) {
        await app.prepareCheckout(tier, app.databaseCheckoutIo(db, adult, rehearsalCheckout, MADE_UP_PRICE_ID));
        const row = await db.from("billing_intents").select("*").eq("user_id", fixture.id).eq("tier", tier).single();
        if (row.error) throw row.error;
        if (historicalAt !== undefined) {
          await stack.sql("update billing_intents set created_at=$3 where id=$1 and user_id=$2 and paid_at is null",
            [row.data.id, fixture.id, new Date(historicalAt).toISOString()]);
          row.data.created_at = new Date(historicalAt).toISOString();
        }
        return row.data;
      },
      apply: (event) => app.persistBillingEvent(db, app.parseBillingEvent(event)),
      async read(id, now) {
        if (id !== fixture.id) throw new Error("Foreign fixture refused.");
        const token = `local.${Buffer.from(JSON.stringify({ exp: Math.ceil(Date.now() / 1000) + 3600 })).toString("base64url")}.fixture`;
        const session = await app.resolveAdultSession(token, {
          verify: async () => ({ id: fixture.auth_subject, email: fixture.email }), findAdult: store.find,
          async accessRows() {
            const purchases = await db.from("purchases").select("*").eq("user_id", id);
            const renewals = await db.from("billing_intents").select("*").eq("user_id", id).eq("tier", "stay-current");
            if (purchases.error || renewals.error) throw new Error("Fixture access read failed.");
            return { purchases: purchases.data, subscriptions: [], renewals: renewals.data };
          },
        }, now);
        if (session.status !== "authenticated") throw new Error(`Fixture read: ${session.status}`);
        const adult = session.user;
        return { adult, at: new Date(now).toISOString(), endsAt: adult.accessEndsAt,
          open: adult.hasPaidPurchase && app.accessOpen(adult.accessEndsAt, now),
          renewalAvailable: app.renewalOpen(adult.accessEndsAt, now) };
      },
      report: (step, state) => console.log(`${step}: ${JSON.stringify(state)}`),
    }, async () => true);
    console.log(`Synthetic adult: ${result.email}\nRetained isolated fixture: ${dir}`);
  } finally { await stack.stop(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
