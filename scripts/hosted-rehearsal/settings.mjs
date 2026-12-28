/**
 * Pure environment checks: never load a browser, read a file or contact a service.
 * @param {Record<string, string | undefined>} env
 * @param {boolean} [authOnly]
 * @returns {{ok: true, appUrl: string, email: string, key: string} | {ok: false, reasons: string[]}}
 */
export function rehearsalSettings(env, authOnly = false) {
  const reasons = [];
  const rawUrl = env.REHEARSAL_APP_URL ?? "";
  let appUrl;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.username || url.password ||
        (rawUrl !== url.origin && rawUrl !== `${url.origin}/`)) throw new Error();
    appUrl = url.origin;
  } catch {
    reasons.push("REHEARSAL_APP_URL must be an HTTPS origin without a path, query or hash");
  }
  const email = env.REHEARSAL_EMAIL ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) reasons.push("REHEARSAL_EMAIL must be an adult email address");
  const key = env.REHEARSAL_STRIPE_TEST_KEY ?? "";
  if (!authOnly && !/^sk_test_[A-Za-z0-9]+$/.test(key)) reasons.push("REHEARSAL_STRIPE_TEST_KEY must be a secret test key");
  return reasons.length ? { ok: false, reasons } : { ok: true, appUrl, email, key: authOnly ? "" : key };
}

/** The checkout page itself, not another page with the same sentence, and no way on it to pay. */
export function isClosedCheckoutPage(text) {
  if (typeof text !== "string") return false;
  const page = text.replace(/<!--.*?-->/gs, "");
  return /<h1\b[^>]*>[^<]* checkout<\/h1>/i.test(page)
    && page.includes("Checkout is closed. We plan to offer membership, but you cannot buy it here yet.")
    && !/\baction\s*=\s*["']?[^"'\s>]*\/api\/billing\//i.test(page)
    && !/\bhref\s*=\s*["']?https:\/\/[^"'\s>/]*\bstripe\.com/i.test(page);
}

export function isTestCheckoutPage(text) {
  return typeof text === "string" && ["Test mode. No real money is taken.", "Test checkout. No real money has been taken."].some(note => text.includes(note));
}

export function isRehearsalSignIn(url, appUrl) {
  const next = url.searchParams.getAll("next");
  return url.origin === appUrl && url.pathname === "/sign-in"
    && !url.username && !url.password && next.length === 1 && next[0] === "/checkout/system";
}

export function isTestStripeCheckout(value) {
  try {
    const url = new URL(value);
    if (url.origin !== "https://checkout.stripe.com" || url.username || url.password) return false;
    return url.pathname.match(/^\/[cg]\/pay\/(cs_test_[A-Za-z0-9]+)$/)?.[1] ?? false;
  } catch {
    return false;
  }
}
