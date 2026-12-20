// Subscription items carry the Price. Invoice lines refer to its ID.
export function recurringPrice(id: string, amount: number, interval: string) {
  return { object: "price", id, livemode: false, type: "recurring", currency: "gbp", unit_amount: amount,
    recurring: { interval, interval_count: 1, usage_type: "licensed" }, billing_scheme: "per_unit", transform_quantity: null };
}

export function subscriptionLine(price: string, amount: number, start: number, end: number) {
  return { parent: { type: "subscription_item_details", subscription_item_details: { proration: false } },
    pricing: { type: "price_details", price_details: { price } }, amount, currency: "gbp", quantity: 1, period: { start, end } };
}
