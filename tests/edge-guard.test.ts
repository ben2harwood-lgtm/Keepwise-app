import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { serve as middleware } from "../middleware";
import { overLimit, RATE_LIMIT_MAX, resetRateLimit } from "../lib/edge-guard";

beforeEach(() => { resetRateLimit(); vi.stubEnv("LAUNCH_ALL", "1"); });

// The Request constructor refuses TRACE and similar methods, so build a GET and override the method the way a runtime that accepts them would.
const req = (path: string, ip = "203.0.113.7", method = "GET") => {
  const request = new NextRequest(`https://keepwise.test${path}`, { method: method === "POST" ? "POST" : "GET", headers: { "cf-connecting-ip": ip } });
  if (method !== "GET" && method !== "POST") Object.defineProperty(request, "method", { value: method });
  return request;
};

it("returns 429 with Retry-After after the per-IP limit on /api and /auth", () => {
  for (let i = 0; i < RATE_LIMIT_MAX; i++) expect(middleware(req("/api/quiz")).status).not.toBe(429);
  const r = middleware(req("/auth/request", "203.0.113.7"));
  expect(r.status).toBe(429);
  expect(r.headers.get("retry-after")).toBe("60");
  // /api and /auth share one budget per IP, other IPs are unaffected.
  expect(middleware(req("/api/quiz", "198.51.100.9")).status).not.toBe(429);
});

it("does not let rejected retries consume slots in the sliding window", () => {
  const ip = "203.0.113.7";
  expect(overLimit(ip, 0)).toBe(false);
  for (let i = 1; i < RATE_LIMIT_MAX; i++) expect(overLimit(ip, 1_000)).toBe(false);

  let rejected = 0;
  for (let i = 0; i < 20_000; i++) {
    if (overLimit(ip, 59_999)) rejected++;
  }
  expect(rejected).toBe(20_000);

  // Only the first accepted request expires at the minute boundary.
  expect(overLimit(ip, 60_000)).toBe(false);
  expect(overLimit(ip, 60_000)).toBe(true);
});

it("never limits the payment webhook, health checks or ordinary pages", () => {
  for (let i = 0; i < RATE_LIMIT_MAX + 30; i++) {
    expect(middleware(req("/api/billing/webhook", "203.0.113.8", "POST")).status).not.toBe(429);
    expect(middleware(req("/api/health", "203.0.113.8")).status).not.toBe(429);
    expect(middleware(req("/trust", "203.0.113.8")).status).not.toBe(429);
  }
});

it("exempts only the delivery webhook from the notices API budget", () => {
  const ip = "203.0.113.9";
  // A batch of 90 emails can produce both sent and delivered events.
  for (let i = 0; i < 180; i++) {
    expect(middleware(req("/api/notices/events", ip, "POST")).status).not.toBe(429);
  }
  for (let i = 0; i < RATE_LIMIT_MAX; i++) {
    expect(middleware(req("/api/notices/choices", ip)).status).not.toBe(429);
  }
  expect(middleware(req("/api/notices/choices", ip)).status).toBe(429);
  expect(middleware(req("/api/notices/events/other", ip, "POST")).status).toBe(429);
  expect(middleware(req("/api/notices/events/", ip, "POST")).status).not.toBe(429);
});

it("answers TRACE and other unsupported methods with 405 and an Allow header", () => {
  for (const path of ["/", "/trust", "/api/quiz", "/auth/request"]) {
    for (const method of ["TRACE", "CONNECT", "PROPFIND"]) {
      const r = middleware(req(path, "203.0.113.20", method));
      expect(r.status, `${method} ${path}`).toBe(405);
      expect(r.headers.get("allow")).toContain("GET");
    }
  }
  expect(middleware(req("/trust", "203.0.113.20", "TRACE")).headers.get("allow")).not.toContain("POST");
});
