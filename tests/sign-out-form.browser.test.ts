import { existsSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { NextRequest } from "next/server";
import { chromium, type Browser } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// The page that asks once more before it signs someone out is a plain form, and the server takes a form only from its
// own address. Only a real browser decides what it sends as Origin (Astra roll-44 Q03 J01-1).
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const revoked = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../lib/auth/session", () => ({ revokeProviderSession: revoked }));
import { POST as signOut } from "../app/auth/sign-out/route";
import { cookiesOf } from "./helpers/sign-in-cookies";

describe.skipIf(!existsSync(chrome))("the second sign-out button, sent by a real browser", () => {
  const HERE = cookiesOf("app-adult");
  const token = `header.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;
  const origins: (string | undefined)[] = [];
  let server: Server, browser: Browser, site: string;
  beforeAll(async () => {
    server = createServer(async (request, response) => {
      if (request.method !== "POST") {
        response.setHeader("Referrer-Policy", "no-referrer-when-downgrade").setHeader("Content-Type", "text/html");
        return response.end(`<!doctype html><title>Page</title><form action="/auth/sign-out" method="post"><button>First</button></form>`);
      }
      origins.push(request.headers.origin);
      const parts: Buffer[] = [];
      for await (const part of request) parts.push(part as Buffer);
      const answer = await signOut(new NextRequest(site + request.url, { method: "POST", body: Buffer.concat(parts).toString(),
        headers: Object.entries(request.headers).filter(([name]) => name !== "content-length").map(([name, value]) => [name, String(value)] as [string, string]) }));
      for (const [name, value] of answer.headers) if (name !== "set-cookie") response.setHeader(name, value);
      response.setHeader("Set-Cookie", answer.headers.getSetCookie());
      response.writeHead(answer.status).end(await answer.text());
    }).listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    vi.stubEnv("APP_URL", site);
    browser = await chromium.launch({ executablePath: chrome });
  }, 60_000);
  afterAll(async () => { await browser?.close(); server?.close(); vi.unstubAllEnvs(); });

  it("signs out when both buttons are pressed", async () => {
    const context = await browser.newContext();
    await context.addCookies([["kw_adult_current", HERE.mark], [HERE.session, token]].map(([name, value]) => ({ name, value, url: site, httpOnly: true })));
    const page = await context.newPage();
    await page.goto(`${site}/account`);
    await page.getByRole("button", { name: "First" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(`${site}/sign-in?signed_out=1`);
    expect(origins).toEqual([site, site]);
    expect(revoked).toHaveBeenCalledWith(token);
    expect((await context.cookies()).map(({ name }) => name)).toEqual(["kw_adult_current"]);
  }, 30_000);
});
