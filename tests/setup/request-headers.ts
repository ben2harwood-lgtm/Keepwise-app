import { vi } from "vitest";

/** Pages ask which address they were opened at (lib/sales-open.ts). A page rendered in a test has no request, so it gets one without a host. A test that mocks next/headers itself wins. */
vi.mock("next/headers", async (original) => ({ ...(await original<object>()), headers: async () => new Headers() }));
