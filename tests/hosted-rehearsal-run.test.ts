import { afterEach, describe, expect, it, vi } from "vitest";

const app = "https://rehearsal.example";
const library = `${app}/library`;
const checkout = `${app}/checkout/system`;
const signIn = `${app}/sign-in?next=/checkout/system`;
const intent = "12345678-1234-4234-8234-123456789abc";
const session = "cs_test_Fixture";
const payment = "pi_Fixture";
const email = "adult@example.test";
const stripePage = `https://checkout.stripe.com/g/pay/${session}#fixture`;

const mocks = vi.hoisted(() => ({ launch: vi.fn(), question: vi.fn() }));
vi.mock("playwright-core", () => ({ chromium: { launch: mocks.launch } }));
vi.mock("node:readline/promises", () => ({
  createInterface: () => ({ question: mocks.question, close: vi.fn() }),
}));

type Fixture = {
  refund?: Record<string, unknown>;
  finalRefund?: Record<string, unknown>;
  noPaidReceipt?: boolean;
  noRefundedReceipt?: boolean;
  noRefundedLibrary?: boolean;
  noPaidSession?: boolean;
  noInitialLock?: boolean;
  noRefundedGate?: boolean;
  embeddedPayment?: boolean;
  changeSessionBeforeSubmit?: boolean;
  subscription?: boolean;
  noSummary?: boolean;
};

type PaymentLocator = {
  or: (other: PaymentLocator) => PaymentLocator;
  filter: () => PaymentLocator;
  first: () => PaymentLocator;
  isVisible: () => Promise<boolean>;
  waitFor: () => Promise<void>;
  fill: (value: string) => Promise<void>;
  selectOption: (value: string) => Promise<void>;
};
const paymentFields = {
  Email: "email", "Card number": "cardNumber", "Expiry (MM/YY)": "cardExpiry", "Security code": "cardCvc",
  "Name on card": "billingName", "Country/Territory": "billingCountry", "Postal code": "billingPostalCode",
};

function setup(options: Fixture = {}) {
  let url = "";
  let paid = false;
  let refunded = false;
  let startNowTicked = false;
  const waiters: Array<{ valid: (value: URL) => boolean; finish: () => void }> = [];
  function navigate(to: string) {
    url = to;
    for (const waiter of waiters.splice(0)) {
      if (waiter.valid(new URL(to))) waiter.finish();
      else waiters.push(waiter);
    }
  }
  const formInputs: Array<[string, string]> = [];
  const submit = vi.fn(async () => {
    paid = true;
    navigate(`${library}?checkout=returned`);
  });
  function paymentForm(embedded: boolean) {
    function field(name: string | undefined, labelled: boolean): PaymentLocator {
      const exists = embedded === Boolean(options.embeddedPayment) && Boolean(name) &&
        (embedded ? labelled && name !== "billingPostalCode" : !labelled);
      async function enter(value: string) {
        if (!exists || !name) throw Error("payment field unavailable in fixture");
        formInputs.push([name, value]);
        if (name === "billingCountry" && options.changeSessionBeforeSubmit) navigate(stripePage.replace(session, "cs_test_Changed"));
      }
      const locator: PaymentLocator = {
        or: other => exists ? locator : other,
        filter: () => locator,
        first: () => locator,
        isVisible: async () => exists,
        waitFor: async () => { if (!exists) throw Error("payment form absent in fixture"); },
        fill: enter,
        selectOption: enter,
      };
      return locator;
    }
    return {
      getByLabel: (label: keyof typeof paymentFields) => field(paymentFields[label], true),
      locator: (selector: string) => field(selector.match(/\[name="([^"]+)"\]/)?.[1], false),
      getByRole: () => ({ isVisible: async () => embedded && Boolean(options.embeddedPayment), click: submit }),
    };
  }
  const topLevelForm = paymentForm(false);
  const page = {
    setDefaultTimeout: vi.fn(),
    setDefaultNavigationTimeout: vi.fn(),
    url: () => url,
    goto: vi.fn(async (to: string) => {
      if (to.startsWith(`${app}/auth/callback`)) navigate(checkout);
      else if (to === `${library}/first-phone` && (!paid || (refunded && !options.noRefundedGate))) navigate(library);
      else navigate(to);
      return { ok: () => true, status: () => to === `${app}/account/delete` ? 404 : 200 };
    }),
    reload: vi.fn(async () => ({ ok: () => true })),
    waitForURL: (valid: (value: URL) => boolean) => valid(new URL(url)) ? Promise.resolve() :
      new Promise<void>(finish => waiters.push({ valid, finish })),
    frameLocator: (selector: string) => {
      if (selector !== 'iframe[title="Secure embedded form frame"]') throw Error("unexpected fixture frame");
      return paymentForm(true);
    },
    getByLabel: topLevelForm.getByLabel,
    locator: (selector: string) => selector.startsWith("[name=") ? topLevelForm.locator(selector)
      : selector === "[data-start-now]" ? { check: async () => { startNowTicked = true; } } as never : ({
      fill: vi.fn(),
      check: vi.fn(),
      selectOption: vi.fn(),
      innerText: async () => `Test mode. No real money is taken.${options.subscription && !options.noSummary ? " It renews automatically at £99 a year, 365 days after the day you pay (UK time), unless you cancel." : ""}`,
      isVisible: async () => selector === "[data-refund-help]" && refunded && !options.noRefundedLibrary,
      count: async () => selector === "[data-member-home]" && url.startsWith(library) &&
        ((paid && !refunded) || (!paid && options.noInitialLock)) ? 1 : 0,
      click: async () => {
        if (selector !== 'button[type="submit"]') throw Error("unexpected fixture click");
        if (options.embeddedPayment) throw Error("top-level submit missing in embedded fixture");
        await submit();
      },
    }),
    getByRole: (role: string, { name }: { name: string }) => ({
      isVisible: async () => (role === "link" && name === "Ask for a refund") || (role === "heading" &&
        name === "Purchase receipt" && url.startsWith(`${app}/account/receipt?`) &&
        (refunded ? !options.noRefundedReceipt : !options.noPaidReceipt)),
      click: async () => {
        if (name === "Email me a sign-in link") navigate(`${signIn}&sent=1`);
        else if (name === "Continue to test checkout") {
          // As the browser does: the required start-now box blocks the form until it is ticked.
          if (!startNowTicked) throw Error("start-now box not ticked");
          navigate(stripePage);
        }
        else throw Error("unexpected fixture click");
      },
    }),
    getByText: (value: string) => ({
      isVisible: async () => value === (refunded ? "Status: Refund confirmed" : "Status: Paid") ||
        [`Reference: ${intent}`, `Account: ${email}`, "Household membership · £79 GBP"].includes(value),
    }),
  };
  mocks.question.mockResolvedValue(`${app}/auth/callback?fixture=1`);
  mocks.launch.mockResolvedValue({ newContext: async () => ({
    newPage: async () => page,
    request: { get: async () => ({ ok: () => true, text: async () => '<form action="/auth/sign-out">' }) },
  }), close: vi.fn(async () => {}) });
  const fetcher = vi.fn(async (target: string, optionsInit?: RequestInit) => {
    const url = new URL(target);
    if (url.origin !== "https://api.stripe.com") throw Error("unexpected fixture network target");
    if (url.pathname === `/v1/checkout/sessions/${session}`) {
      return Response.json({ id: session, object: "checkout.session", livemode: false, status: paid ? "complete" : "open",
        payment_status: paid && !options.noPaidSession ? "paid" : "unpaid",
        ...(options.subscription ? { mode: "subscription", payment_intent: null, subscription: paid ? "sub_Fixture" : null, invoice: paid ? "in_Fixture" : null }
          : { mode: "payment", payment_intent: paid ? payment : null }),
        amount_total: 7900, currency: "gbp", client_reference_id: intent });
    }
    // A founding subscription is paid through its first invoice (Astra round 3: no session-level payment_intent).
    if (options.subscription && url.pathname === "/v1/subscriptions/sub_Fixture") {
      // After the webhook moved the renewal date, the latest invoice is a £0 update one (Codex, PR 78).
      return Response.json({ id: "sub_Fixture", object: "subscription", livemode: false, latest_invoice: "in_Adjustment" });
    }
    if (options.subscription && url.pathname === "/v1/invoice_payments" && url.searchParams.get("invoice") === "in_Fixture") {
      return Response.json({ object: "list", data: [{ object: "invoice_payment", status: "paid", payment: { type: "payment_intent", payment_intent: payment } }] });
    }
    if (url.pathname === "/v1/refunds" && optionsInit?.method === "POST") refunded = true;
    else if (url.pathname !== "/v1/refunds/re_Fixture") throw Error("unexpected fixture request");
    return Response.json({ id: "re_Fixture", object: "refund", status: "succeeded", amount: 7900, currency: "gbp",
      payment_intent: payment, ...(optionsInit?.method === "POST" ? options.refund : options.finalRefund) });
  });
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("REHEARSAL_APP_URL", app);
  vi.stubEnv("REHEARSAL_EMAIL", email);
  vi.stubEnv("REHEARSAL_STRIPE_TEST_KEY", "sk_test_Fixture");
  vi.stubEnv("REHEARSAL_ACCESS_SIGN_IN", "");
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  return { page, fetcher, log, formInputs, submit };
}

const originalArgv = process.argv;
const originalExit = process.exitCode;
afterEach(() => {
  process.argv = originalArgv;
  process.exitCode = originalExit;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function runRehearsal() {
  process.argv = originalArgv.slice(0, 2);
  process.exitCode = undefined;
  vi.resetModules();
  await import("../scripts/hosted-rehearsal/rehearse.mjs");
}

describe("hosted runner payment evidence", () => {
  it.each([false, true])("proves paid and refunded outcomes with the embedded Stripe form %s", async embeddedPayment => {
    const { page, fetcher, log, formInputs, submit } = setup({ embeddedPayment });
    await runRehearsal();
    const receipt = `${app}/account/receipt?purchase=${intent}`;
    expect(page.goto.mock.calls.filter(([target]) => target === receipt)).toHaveLength(2);
    expect(fetcher.mock.calls.filter(([, request]) => request?.method === "POST")).toHaveLength(1);
    expect(formInputs).toContainEqual(["email", "keepwise-checkout@example.com"]);
    expect(formInputs).toContainEqual(["billingCountry", "GB"]);
    expect(formInputs.some(([name]) => name === "billingPostalCode")).toBe(!embeddedPayment);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("Summary: 4 pass, 0 fail, 1 skip");
  });

  it("proves a founding subscription checkout through its first invoice's payment", async () => {
    const { fetcher, log } = setup({ subscription: true });
    await runRehearsal();
    expect(fetcher.mock.calls.some(([target]) => String(target).includes("/v1/invoice_payments?invoice=in_Fixture"))).toBe(true);
    const refund = fetcher.mock.calls.find(([, request]) => request?.method === "POST")!;
    expect(String(refund[1]?.body)).toBe(`payment_intent=${"pi_Fixture"}`);
    expect(log).toHaveBeenCalledWith("Summary: 4 pass, 0 fail, 1 skip");
  });
  it("does not pay a founding subscription when Stripe's page lacks the renewal summary (Astra round 4)", async () => {
    const { submit, log } = setup({ subscription: true, noSummary: true });
    await runRehearsal();
    expect(submit).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Stripe's page did not show the renewal summary"));
  });
  it("refuses to submit the embedded form if the checkout session changes", async () => {
    const { log, submit } = setup({ embeddedPayment: true, changeSessionBeforeSubmit: true });
    await runRehearsal();
    expect(log).toHaveBeenCalledWith("REFUSED: the Stripe test session changed before submitting payment");
    expect(submit).not.toHaveBeenCalled();
  });

  it.each<[string, Fixture]>([
    ["partial Stripe refund", { refund: { amount: 100 } }],
    ["wrong refund payment intent", { refund: { payment_intent: "pi_Other" } }],
    ["contradictory live refund", { refund: { livemode: true } }],
    ["refund still pending after app acknowledgement", { refund: { status: "pending" }, finalRefund: { status: "pending" } }],
    ["missing refund acknowledgement", { noRefundedLibrary: true }],
    ["missing refunded account receipt", { noRefundedReceipt: true }],
    ["open member route after refund", { noRefundedGate: true }],
  ])("does not report a refund pass for %s", async (_label, options) => {
    const { log } = setup(options);
    await runRehearsal();
    expect(log.mock.calls.some(([line]) => String(line).startsWith("FAIL refund"))).toBe(true);
    expect(log.mock.calls.some(([line]) => String(line).startsWith("PASS refund"))).toBe(false);
    expect(process.exitCode).toBe(1);
  });

  it.each([{ noPaidReceipt: true }, { noPaidSession: true }])("holds refund if the paid evidence is missing %j", async options => {
    const { fetcher, log } = setup(options);
    await runRehearsal();
    expect(log.mock.calls.some(([line]) => String(line).startsWith("PASS paid home"))).toBe(false);
    expect(fetcher.mock.calls.some(([, request]) => request?.method === "POST")).toBe(false);
  });

  it("stops before Stripe when an unpaid return URL opens the library", async () => {
    const { fetcher, log } = setup({ noInitialLock: true });
    await runRehearsal();
    expect(log).toHaveBeenCalledWith("FAIL checkout - a return marker alone opened the member library");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("checks the same refund again when Stripe's original acknowledgement is pending", async () => {
    const { fetcher, log } = setup({ refund: { status: "pending" } });
    await runRehearsal();
    expect(fetcher.mock.calls.some(([target]) => target.endsWith("/v1/refunds/re_Fixture"))).toBe(true);
    expect(log).toHaveBeenCalledWith("Summary: 4 pass, 0 fail, 1 skip");
  });
});
