import { vi } from "vitest";

/** Synthetic open checkout with a delivery-capable sender. No provider calls. */
export function configureTestSales() {
  vi.stubEnv("NEXT_PUBLIC_LEGAL_NAME", "Fixture Seller Ltd");
  vi.stubEnv("NEXT_PUBLIC_LEGAL_ADDRESS", "1 Example Street, Test Town");
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "support@fixture.example");
  vi.stubEnv("BILLING_MODE", "test");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40));
  vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_fixture");
  vi.stubEnv("NOTICES_SENDER", "resend");
  vi.stubEnv("NOTICES_FROM", "support@fixture.example");
  vi.stubEnv("RESEND_API_KEY", "re_fixture_only");
  vi.stubEnv("RESEND_WEBHOOK_SECRET", "whsec_" + "f".repeat(32));
}
