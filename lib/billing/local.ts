/** Explicit development adapter. Never forwards requests to a payment service. */
export function localBillingUrl(): string | null {
  if (process.env.NODE_ENV === "production" || process.env.LOCAL_BILLING !== "1" || process.env.BILLING_MODE !== "off" ||
      process.env.SUPABASE_SERVICE_ROLE_KEY !== "local-stack-service-role-key") return null;
  try {
    const url = new URL(process.env.SUPABASE_URL ?? "");
    if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch { return null; }
}

export async function localBillingRequest(action: "status" | "pay" | "refund" | "refund-confirm", userId: string, intentId: string) {
  const origin = localBillingUrl();
  if (!origin) throw new Error("local_billing_unavailable");
  const response = await fetch(`${origin}/local-billing/${action}`, {
    method: "POST", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json", apikey: "local-stack-service-role-key" },
    body: JSON.stringify({ userId, intentId }),
  });
  if (!response.ok) throw new Error("local_billing_unavailable");
  const result = await response.json();
  if (!["none", "pending", "confirmed", "paid"].includes(result.status)) throw new Error("local_billing_shape");
  return result.status as "none" | "pending" | "confirmed" | "paid";
}
