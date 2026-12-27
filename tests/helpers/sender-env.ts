import { vi } from "vitest";

/** A working email sender. Nothing is for sale without one (lib/billing/available.ts). Nothing is sent: tests stub fetch. */
export function stubSender() {
  vi.stubEnv("NOTICES_SENDER", "resend");
  vi.stubEnv("NOTICES_FROM", "KeepWise <notices@keepwise.test>");
  vi.stubEnv("RESEND_API_KEY", "re_fixture123");
  vi.stubEnv("RESEND_WEBHOOK_SECRET", `whsec_${"f".repeat(32)}`);
}
