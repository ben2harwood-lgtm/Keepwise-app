import { vi } from "vitest";

export const companyDisclosure = "Fixture Seller Ltd, registered in Scotland under company number TEST0001. "
  + "Registered office: 2 Example Lane, Test City. Trading address: 1 Example Street, Test Town. Email: support@fixture.example. Fixture VAT wording";

// Legal settings are read at import time. Import the page or template after calling this.
export function stubCompany() {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_LEGAL_NAME", "Fixture Seller Ltd");
  vi.stubEnv("NEXT_PUBLIC_COMPANY_NUMBER", " TEST0001 ");
  vi.stubEnv("NEXT_PUBLIC_REGISTERED_IN", "Scotland");
  vi.stubEnv("NEXT_PUBLIC_REGISTERED_OFFICE", "2 Example Lane, Test City");
  vi.stubEnv("NEXT_PUBLIC_LEGAL_ADDRESS", "1 Example Street, Test Town");
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "support@fixture.example");
  vi.stubEnv("NEXT_PUBLIC_ICO_NUMBER", "FIXTURE-ICO");
  vi.stubEnv("NEXT_PUBLIC_VAT_LINE", "Fixture VAT wording");
}
