import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cloudflare's free plan stops a request after 50 outgoing calls, and a run stopped there loses what it was doing. A run
 * counts every call it makes, to the database, Stripe or the email provider, and starts nothing it may not be able to finish.
 */
export const RUN_REQUESTS = 45;

/**
 * The only places a run's own calls may go: payments, Apple's subscriptions and email (Astra roll-83 Q02 J01-7). The
 * database has its own client, so it isn't one of them.
 */
const PLACES = ["https://api.stripe.com", "https://api.storekit.apple.com", "https://api.storekit-sandbox.apple.com", "https://api.resend.com"];

export class RequestBudget {
  used = 0;
  constructor(readonly limit = RUN_REQUESTS) {}
  /** Whether this many more calls fit. */
  room(calls: number) { return this.used + calls <= this.limit; }
  spend() { this.used += 1; }

  /** The same database client, with each query counted as it is started. */
  db(client: SupabaseClient): SupabaseClient {
    const spend = () => this.spend();
    return new Proxy(client, { get(target, name) {
      const value = Reflect.get(target, name, target);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        if (name === "rpc" || name === "from") spend();
        return value.apply(target, args);
      };
    } });
  }

  /** Every try counts, also one that fails. Nothing goes anywhere but PLACES. */
  fetch(fetcher: typeof fetch = fetch): typeof fetch {
    return (async (...args: Parameters<typeof fetch>) => {
      this.spend();
      const to = args[0] instanceof Request ? args[0].url : String(args[0]);
      if (!URL.canParse(to) || !PLACES.includes(new URL(to).origin)) throw new Error("unexpected_destination");
      return fetcher(...args);
    }) as typeof fetch;
  }
}
