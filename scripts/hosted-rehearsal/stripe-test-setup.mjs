/** Prepare only the three recurring test prices. No checkout, webhook or live configuration changes. */
import { pathToFileURL } from "node:url";
import { plans } from "../../lib/pricing.ts";
import { STRIPE_API_VERSION } from "../../lib/billing/stripe-api-version.mjs";

export async function setupTestPrices(key, fetcher = fetch) {
  if (!/^sk_test_[A-Za-z0-9]+$/.test(key ?? "")) throw Error("A Stripe test key is required");
  async function request(path, body, idempotencyKey) {
    const response = await fetcher(`https://api.stripe.com/v1/${path}`, {
      method: body ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${key}`, "Stripe-Version": STRIPE_API_VERSION,
        ...(body && { "Idempotency-Key": idempotencyKey }) },
      body: body && new URLSearchParams(body),
    });
    if (!response.ok) throw Error("Stripe test setup failed");
    return response.json();
  }

  const settings = {};
  const products = {};
  for (const [id, plan] of Object.entries(plans)) {
    const query = new URLSearchParams({ "lookup_keys[]": plan.lookupKey, "expand[]": "data.product" });
    const list = await request(`prices?${query}`);
    if (list.object !== "list" || list.has_more !== false || !Array.isArray(list.data) || list.data.length > 1) {
      throw Error("Unexpected test price list");
    }
    let price = list.data[0];
    if (!price) {
      const product = products[plan.tier];
      price = await request("prices", {
        lookup_key: plan.lookupKey, currency: "gbp", unit_amount: String(plan.pence),
        "recurring[interval]": plan.interval, "expand[]": "product",
        ...(product ? { product } : { "product_data[name]": plan.name }),
      }, plan.lookupKey);
    }
    if (price.object !== "price" || price.livemode !== false || !/^price_[A-Za-z0-9]+$/.test(price.id) ||
        price.type !== "recurring" || price.billing_scheme !== "per_unit" || price.transform_quantity !== null ||
        price.active !== true || price.lookup_key !== plan.lookupKey || price.currency !== "gbp" ||
        price.unit_amount !== plan.pence || price.recurring?.interval !== plan.interval ||
        price.recurring.interval_count !== 1 || price.recurring.usage_type !== "licensed" ||
        price.product?.name !== plan.name || price.product.livemode !== false || price.product.active !== true ||
        !/^prod_[A-Za-z0-9]+$/.test(price.product.id)) throw Error(`Check test price ${plan.lookupKey}`);
    products[plan.tier] = price.product.id;
    settings[id] = price.id;
  }
  return settings;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ids = await setupTestPrices(process.env.STRIPE_SECRET_KEY);
  console.log(`STRIPE_PRICE_SYSTEM=${ids["family-year"]}\nSTRIPE_PRICE_MONTH=${ids["family-month"]}\nSTRIPE_PRICE_PLUS_YEAR=${ids["plus-year"]}`);
}
