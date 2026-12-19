import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SQL_FILES } from "../scripts/local-stack/config.mjs";
import { eventDigest, madeUpEvent, membershipPence } from "../scripts/local-stack/made-up-event.mjs";
import { eventHash, parseBillingEvent } from "../lib/billing/fulfilment";
import { checkoutConfig } from "../lib/checkout";
import { offer } from "../lib/pricing";

/**
 * KW-A8, fast suite (no database is loaded here). Holds the command-line made-up events to the app's
 * own event shape and price, and holds the price to one place. The real database run is `npm run test:db`.
 */
const ROOT = join(__dirname, "..");
const intent = { id: "12345678-1234-4234-8234-123456789abc", tier: "system", amount_pence: offer.systemPence,
  currency: "GBP", created_at: "2026-11-11T09:30:00.123456+00:00" };

describe("KW-A8 made-up events match what the app accepts", () => {
  it.each(["paid", "refunded"] as const)("a made-up %s event passes the app's own parser with the same digest", (kind) => {
    const event = madeUpEvent(kind, intent);
    const parsed = parseBillingEvent(event, Date.parse("2026-11-11T10:00:00Z"));
    expect(parsed).toEqual(event);
    expect(eventDigest(event)).toBe(eventHash(parsed));
    expect(madeUpEvent(kind, intent)).toEqual(event); // a repeat is the identical event
  });
  it("the command line reads the membership price from the one setting", () => {
    expect(membershipPence()).toBe(offer.systemPence);
    expect(membershipPence()).toBe(checkoutConfig("system").amountPence);
  });
});

describe("KW-A8 the price lives in one place", () => {
  it("lists the complete hosted SQL install with the notice and billing dependencies in order", () => {
    const notes = readFileSync(join(ROOT, "docs/launch/HOSTED_SETUP_NOTES.md"), "utf8");
    const hosted = [...notes.matchAll(/^\d+\. `(supabase\/[^\x60]+\.sql)`/gm)].map(match => match[1]);
    expect([...hosted].sort()).toEqual([...SQL_FILES].sort());
    for (const files of [hosted, SQL_FILES]) {
      let previous = -1;
      for (const name of ["kws_start_now", "kwn_confirmation", "kwn_ack", "kwn_cancellation",
        "kwn_cancellation_dates", "kws_gift", "kws_family_plans"]) {
        const index = files.indexOf(`supabase/migrations/${name}.sql`);
        expect(index, name).toBeGreaterThan(previous);
        previous = index;
      }
    }
  });
  it("the SQL files exist, in order, and the last word on amounts is a bound, not a price", () => {
    for (const file of SQL_FILES) expect(existsSync(join(ROOT, file)), file).toBe(true);
    expect(SQL_FILES.indexOf("supabase/migrations/kwa8_intent_amount.sql"))
      .toBeGreaterThan(SQL_FILES.indexOf("supabase/migrations/kw005_billing_events.sql"));
    const sql = readFileSync(join(ROOT, "supabase/migrations/kwa8_intent_amount.sql"), "utf8").replace(/--.*$/gm, "");
    expect(sql).toContain("drop function kw005_create_intent(uuid, text, text)");
    expect(sql).toContain("check (amount_pence between 100 and 100000)");
    // The one old number left is the lookup that finds and removes the July fixed-amount rule.
    expect(sql.replace("like '%4900%'", "")).not.toMatch(/\b(4900|2900|7900)\b/);
    expect(offer.systemPence).toBeGreaterThanOrEqual(100);
    expect(offer.renewalPence).toBeLessThanOrEqual(100000);
  });
  it("the app passes its own price when it creates an intent", () => {
    const src = readFileSync(join(ROOT, "lib/checkout.ts"), "utf8");
    expect(src).toMatch(/kw005_create_intent[\s\S]{0,160}amount: checkoutConfig\(tier\)\.amountPence/);
  });
});

describe("KW-A8 the local test stack is development only", () => {
  it("every script in scripts/local-stack loads the production refusal first", () => {
    expect(readFileSync(join(ROOT, "scripts/local-stack/config.mjs"), "utf8")).toMatch(/NODE_ENV === "production"[\s\S]{0,200}process\.exit\(1\)/);
    for (const file of ["start.mjs", "stack.mjs", "stand-in.mjs", "billing-event.mjs", "made-up-event.mjs"]) {
      const firstImport = readFileSync(join(ROOT, "scripts/local-stack", file), "utf8").match(/^import .*$/m)?.[0] ?? "";
      expect(firstImport, file).toContain('"./config.mjs"');
    }
  });
  it("app code cannot import the made-up event scripts and only the gated adapter knows the local key", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        const rel = join(dir, entry.name);
        if (entry.isDirectory()) walk(rel);
        else if (/\.(ts|tsx|mjs|js)$/.test(entry.name)) {
          const source = readFileSync(join(ROOT, rel), "utf8");
          if (/scripts\/local-stack|billing-event|made-up-event/.test(source) ||
              (source.includes("local-stack-service-role-key") && rel !== join("lib", "billing", "local.ts"))) {
            offenders.push(rel);
          }
        }
      }
    };
    for (const dir of ["app", "lib", "components"]) walk(dir);
    expect(offenders).toEqual([]);
  });
});
