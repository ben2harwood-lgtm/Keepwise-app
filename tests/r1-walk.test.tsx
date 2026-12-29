/** One fictional purchase. Session rows below are explicit snapshots of DB results, never SQL proof. */
import { renderToStaticMarkup as render } from "react-dom/server";
import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Sample from "../app/sample/page";
import Pricing from "../app/pricing/page";
import Checkout from "../app/checkout/[tier]/page";
import Household from "../app/library/household/page";
import { MapHome } from "../components/household/MapHome";
import { ViewerProvider } from "../components/household/viewer";
import { sliceReaders } from "../features/_shell/generated-state";
import { hasCurrentEntitlement, hasLibraryAccess } from "../lib/access";
import { eraseAccount, finishErasure, receiptHash } from "../lib/account-erasure";
import * as auth from "../lib/auth/session";
import { paymentRefund, type MemberSubscription } from "../lib/billing/membership-account";
import { membershipState } from "../lib/billing/membership-state";
import { firstRenewal } from "../lib/billing/subscription";
import { liveCheckoutAllowed, prepareCheckout, startNowWording, type CheckoutIo } from "../lib/checkout";
import { buildPlan } from "../lib/household/plan";
import { addPerson, firstMap, joinHousehold, markDone, MARKS_SLICE, readHouseholdMap, readHouseholdMarks,
  replacePhone, SLICE, updatePerson, type HouseholdMap } from "../lib/household/state";
import { storeHousehold } from "../lib/household/store";
import { readMember, updateMember } from "../lib/member/browser";
import { getMemberSchema } from "../lib/member/content";
import { purchaseConfirmation } from "../lib/notices/templates";
import { confirmationSaved } from "../lib/notices/waiting";
import { servedPath } from "../lib/release";
import { isClosedCheckoutPage } from "../scripts/hosted-rehearsal/settings.mjs";
import { madeUpSessionId, MADE_UP_PRICE_ID } from "../scripts/local-stack/made-up-event.mjs";
import { rehearsalCheckout } from "../scripts/local-stack/renewal-rehearsal.mjs";
import { API_URL, KEYS } from "../scripts/local-stack/config.mjs";
import { SUBSCRIPTION_BILLING_READY } from "../lib/account-release.mjs";

const start = "2026-12-16T12:00:00.000Z";
const day = start.slice(0, 10);
const adult = { id: "buyer", auth_subject: "subject", email: "buyer@example.test", is_admin: false };
const intent = { id: "12345678-1234-4234-8234-123456789abc", tier: "system", plan: "family-year",
  amountPence: 9900, currency: "GBP", priceId: MADE_UP_PRICE_ID, sessionId: null, createdAt: start } as const;
const network = vi.fn(() => { throw new Error("Unexpected network request"); });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(start));
  vi.stubGlobal("fetch", network);
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("BILLING_MODE", "off");
  for (const flag of ["LIBRARY_PREVIEW", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL", "LOCAL_BILLING", "SUPABASE_URL"]) {
    vi.stubEnv(flag, undefined);
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  expect(network).not.toHaveBeenCalled();
});

function sessions() {
  const rows: Awaited<ReturnType<auth.SessionIo["accessRows"]>> = { purchases: [], subscriptions: [] };
  const payload = Buffer.from(JSON.stringify({ exp: Date.parse("2029-01-01") / 1000 })).toString("base64url");
  const tokens = new Set(["a", "b"].map(id => `test.${payload}.${id}`));
  const io: auth.SessionIo = {
    verify: async token => tokens.has(token) ? { id: adult.auth_subject, email: adult.email } : null,
    findAdult: async subject => subject === adult.auth_subject ? adult : null,
    accessRows: async id => {
      if (id !== adult.id) throw new Error("Wrong account");
      return rows;
    },
  };
  const session = vi.spyOn(auth, "getAdultSession");
  async function visit(profile: string) {
    const result = await auth.resolveAdultSession(`test.${payload}.${profile}`, io);
    session.mockResolvedValue(result);
    return result.user;
  }
  return { rows, tokens, visit };
}

function profile() {
  const bytes = new Map<string, string>();
  return Object.assign(new EventTarget(), { localStorage: {
    getItem: (key: string) => bytes.get(key) ?? null,
    setItem: (key: string, value: string) => bytes.set(key, value),
    removeItem: (key: string) => bytes.delete(key),
  } });
}

async function householdReturns(visit: ReturnType<typeof sessions>["visit"]) {
  const schema = { ...getMemberSchema(), sliceReaders };
  async function save(map: HouseholdMap) {
    await updateMember(schema, member => {
      if (member.version !== 2) throw new Error("Missing household slices");
      return { ...member, slices: storeHousehold(member.slices, map) };
    });
  }
  function reload() {
    const member = readMember(schema);
    if (member.version !== 2) throw new Error("Missing household slices");
    const map = readHouseholdMap(member.slices[SLICE]);
    return map && joinHousehold(map, readHouseholdMarks(member.slices[MARKS_SLICE]));
  }
  const a = profile();
  expect(hasLibraryAccess(await visit("a"))).toBe(true);
  await Household();
  vi.stubGlobal("window", a);
  const child = updatePerson(firstMap("11-12", ["iphone"], null, day), "p2", { away: "20:30", charge: "kitchen" });
  const plan = buildPlan(child, day);
  const output = render(<ViewerProvider viewer={null} flags={{ syncOn: false, shared: false, corrections: false }}>
    <MapHome map={child} today={day} justMade={true} save={() => true} clear={() => {}} />
  </ViewerProvider>);
  // With overnight-place closed, nothing about the place shows, never where the phone charges (Astra R39 J01-3, R40 J01-10).
  expect(output).toContain("Phone away on school nights · 20:30");
  expect(output).not.toMatch(/charg/i);
  expect(output).toContain("Bedtime schedule still to check");
  expect(plan.thisWeek).toHaveLength(3);
  expect(plan.actions.find(a => a.key === "phone:p2")).toMatchObject({
    status: "open", link: { href: "/library/first-phone" },
  });
  const family = addPerson(child, "older", day, "grandparent");
  await save(markDone(markDone(family, "bedtime:p2", 1, day), "practised:p3", 1, day));

  vi.stubGlobal("window", profile());
  expect(hasLibraryAccess(await visit("b"))).toBe(true);
  await Household();
  expect(reload()).toBeNull();
  vi.stubGlobal("window", a);
  expect(hasLibraryAccess(await visit("a"))).toBe(true);
  const tomorrow = "2026-12-17";
  const saved = reload()!;
  expect(buildPlan(saved, tomorrow).done).toBe(2);
  await save(replacePhone(saved, "p2", "android-phone", tomorrow));
  const replaced = reload()!;
  expect(replaced.people[1]).toMatchObject({ away: "20:30", charge: "kitchen" });
  expect(buildPlan(replaced, tomorrow).actions.find(a => a.key === "bedtime:p2")).toMatchObject({
    status: "updated", swapped: tomorrow, link: { href: "/library/platforms/google-family-link" },
  });
  const second = updatePerson(addPerson(replaced, "child", tomorrow, "13-14"), "p4", { devices: ["android-phone"] });
  await save(second);
  const returned = reload()!;
  expect(returned.marks).toEqual(replaced.marks);
  expect(buildPlan(returned, tomorrow).actions.find(a => a.key === "bedtime:p4")?.status).toBe("open");
  const practice = (on: string) => buildPlan(returned, on).actions.find(a => a.key === "practised:p3");
  expect(practice(tomorrow)).toMatchObject({ status: "done", doneOn: day });
  expect(practice("2027-06-14")?.status).toBe("recheck");
}

// Exercise the app's RPC requests through the installed client. No fallback to real fetch.
function fixtureDb(fetch: typeof globalThis.fetch) {
  return createClient(API_URL, KEYS.service, { global: { fetch }, auth: { persistSession: false, autoRefreshToken: false } });
}

async function eraseBuyer(tokens: Set<string>) {
  const receipt = "a".repeat(64);
  const hash = receiptHash(receipt);
  let left: string | null = adult.auth_subject;
  const steps: string[] = [];
  const db = fixtureDb(async (input, init) => {
    const { pathname, searchParams } = new URL(String(input));
    if (pathname === "/rest/v1/billing_intents" && searchParams.get("user_id") === "eq." + adult.id) {
      steps.push("check pending payments");
      return Response.json([]);
    }
    if (pathname === "/rest/v1/rpc/kwe_erase_account") {
      expect(JSON.parse(String(init?.body))).toEqual({ subject: adult.auth_subject, receipt_hash: hash, terminal_proofs: [] });
      steps.push("erase account");
      return Response.json(null);
    }
    if (pathname === "/rest/v1/kwe_erasure_jobs" && searchParams.get("receipt_hash") === "eq." + hash) {
      if (init?.method === "PATCH") {
        expect(JSON.parse(String(init.body))).toEqual({ subject: null, confirm: false });
        steps.push("clear subject"); left = null;
        return Response.json(null);
      }
      return Response.json([{ subject: left }]);
    }
    throw new Error("Unexpected erasure request");
  });
  await eraseAccount(db, adult.id, adult.auth_subject, receipt);
  await finishErasure(db, receipt, async subject => {
    expect(subject).toBe(adult.auth_subject);
    steps.push("remove identity");
    tokens.clear();
  });
  expect(steps).toEqual(["check pending payments", "erase account", "remove identity", "clear subject"]);
}

it("walks sample → annual Family checkout → confirmed household plan → renewal, refund and revoked sessions", async () => {
  const { rows, tokens, visit } = sessions();
  for (const path of ["/sample", "/pricing", "/checkout/system", "/library/household", "/library/first-phone"]) {
    expect(servedPath(path)).toBe(path);
  }
  // Live keys sell only once subscription billing is ready (lib/account-release.mjs).
  expect(liveCheckoutAllowed("live")).toBe(SUBSCRIPTION_BILLING_READY);
  expect(servedPath("/request-check")).toBeUndefined();
  expect(await visit("unknown")).toBeNull();
  expect(render(<Sample />)).toContain('href="/pricing"');
  expect(render(await Pricing())).toContain('href="/checkout/system"');
  expect(isClosedCheckoutPage(render(await Checkout({ params: Promise.resolve({ tier: "system" }) })))).toBe(true);

  const noteStartNow = vi.fn(async (_id: string, _version: string) => {});
  const io: CheckoutIo = {
    adult: () => visit("a"),
    createIntent: vi.fn(async () => intent),
    noteStartNow,
    createSession: rehearsalCheckout,
    bindSession: vi.fn(async () => {}),
  };
  const wording = startNowWording();
  const january = new Date("2027-01-02T12:00:00Z");
  await expect(prepareCheckout("system", io, wording.version, january)).rejects.toThrow("checkout_wording");
  expect(io.createIntent).not.toHaveBeenCalled();
  await prepareCheckout("system", io, wording.version);
  expect(io.createIntent).toHaveBeenCalledWith(adult.id, "system", intent.plan);
  expect(io.noteStartNow).toHaveBeenCalledWith(intent.id, wording.version);
  const recorded = noteStartNow.mock.calls[0][1];
  expect(io.bindSession).toHaveBeenCalledWith(intent.id, madeUpSessionId(intent.id));
  await expect(Household()).rejects.toThrow("NEXT_REDIRECT");

  const end = firstRenewal(new Date(start)).toISOString();
  const first = { invoice: "in_first", paymentId: "pi_first", paidAt: start, periodEnd: end,
    amountPence: intent.amountPence, renewal: false, refunded: false, cancelInfoAt: null };
  const sub: MemberSubscription = { id: "sub", intentId: intent.id, providerSubscription: "sub_test", plan: intent.plan,
    status: "active", cancelAtPeriodEnd: false, accessStarts: start, currentPeriodEnd: end, endedAt: null, payments: [first] };
  expect(membershipState((await visit("a"))!, sub).kind).toBe("waiting");
  await expect(Household()).rejects.toThrow("NEXT_REDIRECT");

  const db = fixtureDb(async (input, init) => {
    expect(new URL(String(input)).pathname).toBe("/rest/v1/rpc/kwn_confirmation_saved");
    const body = JSON.parse(String(init?.body));
    return Response.json(body.adult === adult.id && body.invoice === first.invoice);
  });
  expect(await confirmationSaved(db, "other", first.invoice)).toBe(false);
  await expect(Household()).rejects.toThrow("NEXT_REDIRECT");
  expect(await confirmationSaved(db, adult.id, first.invoice)).toBe(true);
  // Confirmed window from the test fixture. SQL and actual delivery are separate holds.
  rows.membership = { access_starts: start, access_ends: end };
  expect(membershipState((await visit("a"))!, sub)).toMatchObject({ kind: "active", amount: "£99", date: end });
  await householdReturns(visit);

  vi.setSystemTime(january);
  expect(startNowWording().version).not.toBe(wording.version);
  expect(hasCurrentEntitlement(await visit("a"))).toBe(true);
  const copy = purchaseConfirmation({ origin: "https://example.test", plan: sub.plan, pence: first.amountPence,
    paidAt: new Date(start), deliveredAt: new Date(start), renewsAt: new Date(end), renewalPence: first.amountPence,
    startRequest: { wording: recorded, at: new Date(intent.createdAt) } });
  expect(copy.text).toContain(wording.label);
  expect(copy.text).not.toContain(startNowWording().label);

  vi.setSystemTime(new Date(end));
  expect(membershipState((await visit("a"))!, sub).kind).toBe("expired");
  await expect(Household()).rejects.toThrow("NEXT_REDIRECT");
  const renewal = { ...first, invoice: "in_next", paymentId: "pi_next", renewal: true, paidAt: end,
    periodEnd: firstRenewal(new Date(end)).toISOString() };
  sub.payments.unshift(renewal);
  sub.currentPeriodEnd = renewal.periodEnd;
  rows.membership.access_ends = renewal.periodEnd;
  expect(hasLibraryAccess(await visit("b"))).toBe(true);
  await Household();
  expect(membershipState((await visit("a"))!, sub)).toMatchObject({ kind: "active", date: renewal.periodEnd });
  expect(paymentRefund(renewal).right).toBe("commercial");
  renewal.refunded = true;
  rows.membership.access_ends = end;
  expect(paymentRefund(renewal).right).toBeNull();
  for (const browser of ["a", "b"]) {
    expect(membershipState((await visit(browser))!, sub).kind).toBe("refunded");
    await expect(Household()).rejects.toThrow("NEXT_REDIRECT");
  }
  await eraseBuyer(tokens);
  for (const browser of ["a", "b"]) expect(await visit(browser)).toBeNull();
});

it("keeps an older one-off purchase separate from current updates and refuses another adult’s row", async () => {
  vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
  const { rows, visit } = sessions();
  const older = { user_id: "other", tier: "system", status: "paid", purchased_at: "2026-01-01T00:00:00Z", updates_until: null };
  rows.purchases.push(older);
  expect(hasLibraryAccess(await visit("a"))).toBe(false);
  older.user_id = adult.id;
  const buyer = await visit("a");
  expect(hasLibraryAccess(buyer)).toBe(true);
  expect(hasCurrentEntitlement(buyer)).toBe(false);
  vi.setSystemTime(new Date("2027-01-01T00:00:00Z"));
  expect(hasLibraryAccess(await visit("a"))).toBe(false);
});
