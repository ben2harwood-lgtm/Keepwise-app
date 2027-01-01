import { APPLE_PRODUCTS } from "../../apple-iap/config";
import { isPreviewSite } from "../../preview";
import { APPLE_ROOT, NotSigned, readSigned } from "./signed";

/**
 * Our server's side of the App Store Server API. The keys are Worker secrets that only Ben sets (docs/launch/APPLE-SUBSCRIPTIONS.md).
 * Without all of them nothing is asked, recorded or sold. The App Store has two separate worlds: real purchases and test ones.
 */
export type AppleWorld = "Production" | "Sandbox";
export interface AppleStore { world: AppleWorld; keyId: string; issuer: string; key: string; appId: number | null; root?: string }

export const APPLE_BUNDLE = "uk.keepwise.app";
const HOSTS: Record<AppleWorld, string> = { Production: "https://api.storekit.apple.com", Sandbox: "https://api.storekit-sandbox.apple.com" };
const TIMEOUT_MS = 10_000;

/** A site that may treat test purchases as its own: the preview, or a developer's machine and the tests, each of which says so. A server
 * that says nothing counts as the live site. */
export const isTestSite = (env: Record<string, string | undefined> = process.env): boolean =>
  isPreviewSite(env.KEEPWISE_PREVIEW) || env.NODE_ENV === "development" || env.NODE_ENV === "test";

/** The preview never touches a real purchase, whatever else is set. And the live site always uses the real shop: set to the test
 * one, free test purchases would count as paid for everyone. */
export function appleStore(env: Record<string, string | undefined> = process.env): AppleStore | null {
  const world = env.APPLE_IAP_ENVIRONMENT?.trim(); const appId = Number(env.APPLE_IAP_APP_ID);
  const keyId = env.APPLE_IAP_KEY_ID?.trim() ?? ""; const issuer = env.APPLE_IAP_ISSUER_ID?.trim() ?? ""; const key = env.APPLE_IAP_KEY?.trim() ?? "";
  if ((world !== "Production" && world !== "Sandbox") || !/^[A-Z0-9]{10}$/.test(keyId) || !/^[0-9a-f-]{36}$/i.test(issuer) || !key.includes("PRIVATE KEY")) return null;
  if (world === "Production" && (isPreviewSite(env.KEEPWISE_PREVIEW) || !(Number.isSafeInteger(appId) && appId > 0))) return null;
  if (world === "Sandbox" && !isTestSite(env)) return null;
  return { world, keyId, issuer, key, appId: world === "Production" ? appId : null };
}

/** The five minute pass each request carries. */
async function pass(store: AppleStore, now: number): Promise<string> {
  const pem = store.key.replace(/\\n/g, "\n").replace(/-----[^-]+-----|\s/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Buffer.from(pem, "base64"), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const iat = Math.floor(now / 1000);
  const text = `${part({ alg: "ES256", kid: store.keyId, typ: "JWT" })}.${part({ iss: store.issuer, iat, exp: iat + 300, aud: "appstoreconnect-v1", bid: APPLE_BUNDLE })}`;
  return `${text}.${Buffer.from(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, Buffer.from(text))).toString("base64url")}`;
}

export class AppleUnavailable extends Error {
  constructor(readonly status: number) { super(`apple_unavailable: ${status}`); this.name = "AppleUnavailable"; }
}
/** Apple answered that it has no such purchase. */
const UNKNOWN_PURCHASE = new Set([4040005, 4040010, 4000006]);

async function ask(store: AppleStore, world: AppleWorld, method: "GET" | "POST" | "PUT", path: string, body: object | undefined, fetcher: typeof fetch): Promise<Record<string, unknown> | null> {
  const response = await fetcher(HOSTS[world] + path, { method, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Authorization: `Bearer ${await pass(store, Date.now())}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}) });
  if (response.status === 200) {
    const text = await response.text();
    if (!text) return {};
    try { const value: unknown = JSON.parse(text); if (value && typeof value === "object") return value as Record<string, unknown>; } catch { /* below */ }
    throw new AppleUnavailable(200);
  }
  const code = await response.json().then((e: { errorCode?: unknown }) => e?.errorCode, () => undefined);
  if ((response.status === 404 || response.status === 400) && UNKNOWN_PURCHASE.has(code as number)) return null;
  throw new AppleUnavailable(response.status);
}

const text = (value: unknown, shape: RegExp): string => {
  if (typeof value !== "string" || !shape.test(value)) throw new NotSigned("payload");
  return value;
};
const NUMBER = /^[A-Za-z0-9_-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const date = (value: unknown): string => {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 8.64e15) throw new NotSigned("payload");
  return new Date(value).toISOString();
};
const optional = (value: unknown) => value === undefined || value === null ? null : date(value);

export interface Payment {
  id: string; original: string; world: AppleWorld; plan: (typeof APPLE_PRODUCTS)[number]["plan"]; token: string | null;
  purchased_at: string; expires_at: string; price_milli: number | null; currency: string | null; signed_at: string; revoked_at: string | null; replaced: boolean;
}
const world = (value: unknown): AppleWorld => {
  if (value !== "Production" && value !== "Sandbox") throw new NotSigned("environment");
  return value;
};

/** A payment for one of our own subscriptions, signed by Apple. Anything else is refused, a purchase shared by Family Sharing included. */
export async function readPayment(store: AppleStore, signed: unknown): Promise<Payment> {
  const p = await readSigned(signed, { root: store.root ?? APPLE_ROOT });
  const product = APPLE_PRODUCTS.find(({ productId }) => productId === p.productId);
  if (p.bundleId !== APPLE_BUNDLE || !product || p.type !== "Auto-Renewable Subscription" || p.inAppOwnershipType !== "PURCHASED") throw new NotSigned("not ours");
  const token = p.appAccountToken === undefined || p.appAccountToken === null || p.appAccountToken === "" ? null : text(p.appAccountToken, UUID).toLowerCase();
  return { id: text(p.transactionId, NUMBER), original: text(p.originalTransactionId, NUMBER), world: world(p.environment), plan: product.plan, token,
    purchased_at: date(p.purchaseDate), expires_at: date(p.expiresDate), signed_at: date(p.signedDate), revoked_at: optional(p.revocationDate), replaced: p.isUpgraded === true,
    price_milli: Number.isSafeInteger(p.price) && (p.price as number) >= 0 ? p.price as number : null,
    currency: typeof p.currency === "string" && /^[A-Z]{3}$/.test(p.currency) ? p.currency : null };
}

const STATUS = { 1: "active", 2: "expired", 3: "retry", 4: "grace", 5: "revoked" } as const;
export interface Current { payment: Payment; status: (typeof STATUS)[keyof typeof STATUS]; auto_renew: boolean; grace_until: string | null; signed_at: string }

/** What Apple says about this subscription at this moment. Null when it knows of none under this number. */
export async function currentSubscription(store: AppleStore, original: string, where: AppleWorld, fetcher: typeof fetch = fetch): Promise<Current | null> {
  const answer = await ask(store, where, "GET", `/inApps/v1/subscriptions/${encodeURIComponent(text(original, NUMBER))}`, undefined, fetcher);
  if (!answer) return null;
  if (answer.bundleId !== APPLE_BUNDLE || answer.environment !== where || (where === "Production" && answer.appAppleId !== store.appId) || !Array.isArray(answer.data)) throw new NotSigned("not ours");
  const item = (answer.data as { lastTransactions?: unknown }[]).flatMap(group => Array.isArray(group?.lastTransactions) ? group.lastTransactions as Record<string, unknown>[] : [])
    .find(last => last?.originalTransactionId === original);
  if (!item) return null;
  const status = STATUS[item.status as keyof typeof STATUS];
  const payment = await readPayment(store, item.signedTransactionInfo);
  const renewal = await readSigned(item.signedRenewalInfo, { root: store.root ?? APPLE_ROOT });
  if (!status || payment.original !== original || payment.world !== where || renewal.originalTransactionId !== original || renewal.environment !== where) throw new NotSigned("mismatch");
  const renewalSigned = date(renewal.signedDate);
  return { payment, status, auto_renew: renewal.autoRenewStatus === 1, grace_until: status === "grace" ? optional(renewal.gracePeriodExpiresDate) : null,
    signed_at: renewalSigned > payment.signed_at ? renewalSigned : payment.signed_at };
}

export interface Notice { id: string; kind: string; subtype: string | null; world: AppleWorld; signedPayment: string | null; signed_at: string | null }
/** One of Apple's messages to our server, signed by Apple and about our app. */
export async function readNotice(store: AppleStore, signed: unknown): Promise<Notice> {
  const p = await readSigned(signed, { root: store.root ?? APPLE_ROOT });
  const about = (p.data ?? p.summary ?? p.externalPurchaseToken) as Record<string, unknown> | undefined;
  if (!about || typeof about !== "object" || about.bundleId !== APPLE_BUNDLE) throw new NotSigned("not ours");
  // An external purchase message names no world of its own. We sell none, so where it came from changes nothing.
  const where = about.environment === undefined ? store.world : world(about.environment);
  if (where === "Production" && store.world === "Production" && about.appAppleId !== store.appId) throw new NotSigned("not ours");
  return { id: text(p.notificationUUID, UUID).toLowerCase(), kind: text(p.notificationType, /^[A-Z_]{1,60}$/),
    subtype: p.subtype === undefined || p.subtype === null || p.subtype === "" ? null : text(p.subtype, /^[A-Z_]{1,60}$/), world: where,
    signedPayment: p.data && typeof about.signedTransactionInfo === "string" ? about.signedTransactionInfo : null, signed_at: optional(p.signedDate) };
}

/** The messages Apple could not deliver to us since then, a page of twenty at a time. An answer that isn't exactly what Apple
 * describes is refused, an empty one too: it must never pass for "nothing was missed", which lets somebody pay another way (kwa_held). */
export async function missedNotices(store: AppleStore, from: number, to: number, page: string | null, fetcher: typeof fetch = fetch): Promise<{ signed: string[]; next: string | null }> {
  const answer = await ask(store, store.world, "POST", `/inApps/v1/notifications/history${page ? `?paginationToken=${encodeURIComponent(page)}` : ""}`,
    { startDate: from, endDate: to, onlyFailures: true }, fetcher);
  const list = answer?.notificationHistory;
  if (!answer || !Array.isArray(list) || typeof answer.hasMore !== "boolean") throw new AppleUnavailable(200);
  const signed = (list as { signedPayload?: unknown }[]).map(item => item?.signedPayload);
  if (!signed.every((one): one is string => typeof one === "string" && one !== "")) throw new AppleUnavailable(200);
  const next = answer.hasMore ? answer.paginationToken : null;
  // With more to come, a missing token is never the end, not even a null one.
  if (answer.hasMore && (typeof next !== "string" || !next)) throw new AppleUnavailable(200);
  return { next: next as string | null, signed };
}

/** Tells Apple whose purchase this is, once support has checked the order number (docs/launch/APPLE-SUBSCRIPTIONS.md). Its messages then
 * carry our account number, and Restore records it. */
export async function nameAccount(store: AppleStore, original: string, where: AppleWorld, account: string, fetcher: typeof fetch = fetch): Promise<void> {
  if (!await ask(store, where, "PUT", `/inApps/v1/transactions/${encodeURIComponent(text(original, NUMBER))}/appAccountToken`, { appAccountToken: text(account, UUID) }, fetcher)) throw new AppleUnavailable(404);
}


/** Whether Apple signed that this copy of the app came from its test shop. Only used to let Apple's reviewer try a purchase. */
export async function fromTestShop(store: AppleStore, signed: unknown): Promise<boolean> {
  try {
    const app = await readSigned(signed, { root: store.root ?? APPLE_ROOT, dated: "receiptCreationDate" });
    return app.bundleId === APPLE_BUNDLE && app.receiptType === "Sandbox";
  } catch { return false; }
}
