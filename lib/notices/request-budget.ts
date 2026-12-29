import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cloudflare's free plan stops a request after 50 outgoing calls, and a run stopped there loses what it was doing. A run
 * counts every call it makes, to the database, Stripe or the email provider, and starts nothing it may not be able to finish.
 */
export const RUN_REQUESTS = 45;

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

  /**
   * Every try counts, also one that fails. None starts once only `keep` calls are left, so work that turns out longer than
   * expected stops like a lost connection, can still be recorded, and goes on in the next run.
   */
  fetch(fetcher: typeof fetch = fetch, keep = 0): typeof fetch {
    return (async (...args: Parameters<typeof fetch>) => {
      if (!this.room(1 + keep)) throw new Error("requests_spent");
      this.spend(); return fetcher(...args);
    }) as typeof fetch;
  }
}
