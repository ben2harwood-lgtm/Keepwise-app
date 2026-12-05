import { describe, expect, it } from "vitest";
import { POST } from "../../../app/api/check/echo/route";
import { shouldServe } from "../../../lib/launch";

const endpoint = "https://example.test/api/check/echo";
const challenge = "1234567890abcdef1234567890abcdef";

function request(body: string, contentType = "text/plain", query = "") {
  return new Request(`${endpoint}${query}`, {
    method: "POST",
    headers: { "Content-Type": contentType },
    body,
  });
}

describe("set-up check connection control", () => {
  it("returns only the challenge and prevents caching", async () => {
    const response = await POST(request(challenge, "text/plain; charset=utf-8"));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(challenge);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each([
    [request(challenge.slice(1)), 400],
    [request(challenge.toUpperCase()), 400],
    [request(challenge + "f"), 413],
    [request(challenge, "application/json"), 415],
    [request(challenge, "text/plain", "?unexpected=1"), 400],
  ])("rejects input outside the challenge protocol", async (input, status) => {
    const response = await POST(input);
    expect(response.status).toBe(status);
    expect(await response.text()).toBe("");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("keeps the endpoint outside the launch routes", () => {
    expect(shouldServe(new URL(endpoint).pathname, undefined)).toBe(false);
    expect(shouldServe(new URL(endpoint).pathname, "1")).toBe(true);
  });
});
