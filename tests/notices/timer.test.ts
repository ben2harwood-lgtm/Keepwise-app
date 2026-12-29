import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BATCH, dueJobs, tick } from "../../workers/timer/worker.mjs";

const SECRET = "timer-test-secret-0123456789-0123456789";
const names = (at: string) => dueJobs(new Date(at)).map((j) => j.name);
const env = (answer: (path: string, body: Record<string, unknown>) => number) => {
  const calls: { path: string; body: Record<string, unknown>; auth: string | null; redirect: string }[] = [];
  return { calls, env: { NOTICES_JOB_SECRET: SECRET, APP_URL: "https://keepwise.uk", RESEND_API_KEY: "re_test", NOTICES_FROM: "KeepWise <hello@keepwise.uk>",
    APP: { fetch: async (request: Request) => {
      const path = new URL(request.url).pathname; const body = await request.json() as Record<string, unknown>;
      calls.push({ path, body, auth: request.headers.get("authorization"), redirect: request.redirect });
      return new Response("{}", { status: answer(path, body) });
    } } } };
};

describe("the membership timer", () => {
  it("runs cancellations and confirmations every time, and reminders each quarter of an hour in the UK day", () => {
    expect(names("2027-01-10T02:05:00Z")).toEqual(["cancellations", "confirmations", "renewals"]);
    expect(names("2027-01-10T07:45:00Z")).not.toContain("notices");
    expect(names("2027-01-10T08:00:00Z")).toEqual(["cancellations", "confirmations", "notices"]);
    expect(names("2027-01-10T08:05:00Z")).toEqual(["cancellations", "confirmations"]);
    // British Summer Time: 07:00 UTC is 8am.
    expect(names("2027-07-10T07:00:00Z")).toContain("notices");
    expect(names("2027-07-10T19:00:00Z")).not.toContain("notices");
  });

  it("sends renewal notes alone from 8pm to 8am in the UK, so one just before midnight is told within minutes", () => {
    expect(names("2027-01-10T19:55:00Z")).not.toContain("renewals");
    expect(names("2027-01-10T20:00:00Z")).toEqual(["cancellations", "confirmations", "renewals"]);
    expect(names("2027-01-10T23:55:00Z")).toContain("renewals");
    expect(names("2027-01-11T00:00:00Z")).toContain("renewals");
    expect(names("2027-01-11T07:45:00Z")).toEqual(["cancellations", "confirmations", "renewals"]);
    expect(names("2027-01-11T08:00:00Z")).not.toContain("renewals");
    expect(names("2027-07-10T22:55:00Z")).toContain("renewals");
    expect(names("2027-07-10T23:00:00Z")).toContain("renewals");
  });

  it("covers a full day of the sending plan with small batches, and tells support exactly once", () => {
    const ticks = Array.from({ length: 288 }, (_, i) => dueJobs(new Date(Date.UTC(2027, 2, 10, 0, i * 5)))).flat();
    const notices = ticks.filter((j) => j.name === "notices");
    expect(notices.length * BATCH).toBeGreaterThan(90);
    expect(notices.filter((j) => "alert" in j.body && j.body.alert)).toHaveLength(1);
    expect(ticks.filter((j) => j.name === "retention")).toHaveLength(4);
    // Each email costs up to three calls (claim, send, finish) and a run needs a few more: inside 50.
    expect(BATCH * 3 + 14).toBeLessThanOrEqual(50);
  });

  it("calls the site with the job secret and says nothing when all is well", async () => {
    const t = env(() => 200); const fetcher = vi.fn();
    expect(await tick(t.env, new Date("2027-01-10T17:00:00Z"), { fetcher })).toEqual([]);
    expect(t.calls.map((c) => c.body.only ?? "all")).toEqual(["cancellations", "confirmations", "all"]);
    expect(t.calls[2].body).toMatchObject({ mode: "send", alert: true, batch: BATCH });
    expect(t.calls.every((c) => c.auth === `Bearer ${SECRET}`)).toBe(true);
    // A job answered by a redirect has not run, and its key must not travel on.
    expect(t.calls.every((c) => c.redirect === "manual")).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("tries again once, then emails support without stopping the other jobs", async () => {
    const t = env((_path, body) => (body.only === "cancellations" ? 503 : 200));
    const fetcher = vi.fn(async (_url: unknown, _init?: RequestInit) => new Response("{}")); const wait = vi.fn(async () => {});
    expect(await tick(t.env, new Date("2027-01-10T08:00:00Z"), { wait, fetcher })).toEqual([{ name: "cancellations", problem: "status 503" }]);
    expect(wait).toHaveBeenCalledTimes(1);
    expect(t.calls.map((c) => c.body.only ?? "all")).toEqual(["cancellations", "cancellations", "confirmations", "all"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init!.headers as Record<string, string>)["Idempotency-Key"]).toMatch(/^timer:2027-01-10:cancellations:[0-9a-f]{16}$/);
    expect(JSON.parse(String(init!.body))).toMatchObject({ to: ["hello@keepwise.uk"] });
    // A fault that clears on the second try is not reported.
    let first = true; const blip = env(() => (first ? ((first = false), 503) : 200));
    expect(await tick(blip.env, new Date("2027-01-10T02:00:00Z"), { wait, fetcher })).toEqual([]);
  });

  it.each([[302, "status 302"], [401, "status 401"], [500, "status 500"], [0, "no answer"]])(
    "records a support email that Resend did not accept (%i) apart from the failed jobs (A02 J01-11)", async (status, problem) => {
      const t = env((_path, body) => (body.only === "cancellations" ? 503 : 200)); const wait = vi.fn(async () => {});
      const fetcher = vi.fn(async () => { if (!status) throw new TypeError("network"); return new Response("{}", { status }); });
      expect(await tick(t.env, new Date("2027-01-10T08:00:00Z"), { wait, fetcher }))
        .toEqual([{ name: "cancellations", problem: "status 503" }, { name: "support-alert", problem }]);
    });

  it("runs deletion with a secret of its own, reports one that is missing, and treats its switch being off as fine", async () => {
    // A lost secret is a fault, never a quiet way to stop deleting (Astra roll-44 Q05 J01-17).
    const lost = env(() => 200); const told = vi.fn(async () => new Response("{}"));
    expect(await tick(lost.env, new Date("2027-01-10T03:00:00Z"), { wait: async () => {}, fetcher: told })).toEqual([{ name: "retention", problem: "RETENTION_TIMER_SECRET is missing" }]);
    expect(told).toHaveBeenCalledTimes(1); expect(lost.calls.some((c) => c.path === "/api/ops/retention")).toBe(false);
    const t = env((path) => (path === "/api/ops/retention" ? 409 : 200));
    expect(await tick({ ...t.env, RETENTION_TIMER_SECRET: "r".repeat(32) } as never, new Date("2027-01-10T03:00:00Z"), {})).toEqual([]);
    expect(t.calls.at(-1)).toMatchObject({ path: "/api/ops/retention", body: { mode: "erase" }, auth: `Bearer ${"r".repeat(32)}` });
  });

  it("tells support about a deletion that missed its time limit, even when the second try finishes it (Astra Q15 J01-8)", async () => {
    const wait = vi.fn(async () => {}); const at = new Date("2027-01-10T03:00:00Z");
    const run = async (headers: Record<string, string>) => {
      let first = true; const fetcher = vi.fn(async () => new Response("{}"));
      const env = { RETENTION_TIMER_SECRET: "r".repeat(32), NOTICES_JOB_SECRET: SECRET, APP_URL: "https://keepwise.uk", RESEND_API_KEY: "re_test", NOTICES_FROM: "hello@keepwise.uk",
        APP: { fetch: async (request: Request) => {
          if (!request.url.endsWith("/retention") || !first) return new Response("{}");
          first = false; return new Response("{}", { status: 500, headers });
        } } };
      return { failures: await tick(env as never, at, { wait, fetcher }), told: fetcher.mock.calls.length };
    };
    expect(await run({ "x-overdue": "2" })).toEqual({ failures: [{ name: "retention", problem: "status 500, 2 overdue" }], told: 1 });
    // A fault that clears, with nothing late, still isn't reported.
    expect(await run({ "x-overdue": "0" })).toEqual({ failures: [], told: 0 });
  });

  it("still tells support when no email was accepted, though the second try finds nothing to send (Astra roll-96 Q04 J01-2)", async () => {
    let first = true; const fetcher = vi.fn(async () => new Response("{}"));
    const env = { NOTICES_JOB_SECRET: SECRET, APP_URL: "https://keepwise.uk", RESEND_API_KEY: "re_test", NOTICES_FROM: "hello@keepwise.uk",
      APP: { fetch: async () => { const was = first; first = false; return new Response("{}", was ? { status: 503, headers: { "x-emails-refused": "1" } } : {}); } } };
    expect(await tick(env as never, new Date("2027-01-10T03:20:00Z"), { wait: async () => {}, fetcher })).toEqual([{ name: "cancellations", problem: "status 503, no email accepted" }]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("keeps the overdue count whatever the second try answers, and gives each different warning its own key (Astra roll-44 Q05 J01-18)", async () => {
    const run = async (...answers: [number, string][]) => {
      const keys: string[] = []; const texts: string[] = [];
      const fetcher = vi.fn(async (_url: unknown, init?: RequestInit) => { keys.push((init!.headers as Record<string, string>)["Idempotency-Key"]); texts.push(String(init!.body)); return new Response("{}"); });
      const e = { RETENTION_TIMER_SECRET: "r".repeat(32), NOTICES_JOB_SECRET: SECRET, APP_URL: "https://keepwise.uk", RESEND_API_KEY: "re_test", NOTICES_FROM: "hello@keepwise.uk",
        APP: { fetch: async (request: Request) => {
          if (!request.url.endsWith("/retention")) return new Response("{}");
          const [status, late] = answers.shift()!; if (!status) throw new TypeError("network");
          return new Response("{}", { status, headers: { "x-overdue": late } });
        } } };
      const [failure] = await tick(e as never, new Date("2027-01-10T03:00:00Z"), { wait: async () => {}, fetcher });
      expect(texts[0]).toContain(failure.problem); return { problem: failure.problem, key: keys[0] };
    };
    const two = await run([500, "2"], [503, "0"]); expect(two.problem).toBe("status 503, after status 500, 2 overdue");
    expect((await run([500, "2"], [0, "0"])).problem).toBe("no answer, after status 500, 2 overdue");
    expect((await run([500, "5"], [500, "3"])).problem).toBe("status 500, 3 overdue");
    const three = await run([500, "3"], [503, "0"]); expect(three.key).not.toBe(two.key);
    expect((await run([500, "2"], [503, "0"])).key).toBe(two.key);
  });

  it("tells support what a run found though nothing failed, keeps it over the second try, and then lets the site forget it (roll-113 Q01 J01-4)", async () => {
    const run = async (accepted: number, ...answers: [number, Record<string, string>][]) => {
      const bodies: unknown[] = []; const texts: string[] = [];
      const fetcher = vi.fn(async (_url: unknown, init?: RequestInit) => { texts.push(JSON.parse(String(init!.body)).text); return new Response("{}", { status: accepted }); });
      const e = { RETENTION_TIMER_SECRET: "r".repeat(32), NOTICES_JOB_SECRET: SECRET, APP_URL: "https://keepwise.uk", RESEND_API_KEY: "re_test", NOTICES_FROM: "hello@keepwise.uk",
        APP: { fetch: async (request: Request) => {
          if (!request.url.endsWith("/retention")) return new Response("{}");
          bodies.push(await request.json()); const [status, headers] = answers.shift() ?? [200, {}]; return new Response("{}", { status, headers });
        } } };
      return { failures: await tick(e as never, new Date("2027-01-10T03:00:00Z"), { wait: async () => {}, fetcher }), bodies, texts };
    };
    const told = { mode: "told", untold: 2 }, erase = { mode: "erase" };
    const fine = await run(200, [200, { "x-untold": "2", "x-holds-due": "1" }]);
    expect(fine.failures).toEqual([{ name: "retention", problem: "2 deleted without an email to say so, reported at 03:00, 1 safety hold to look at again", ran: true }]);
    expect(fine.bodies).toEqual([erase, told]); expect(fine.texts[0]).toContain("These jobs ran, and somebody needs to look at what they found:"); expect(fine.texts[0]).not.toContain("could not finish");
    // The second try doesn't answer, or finds the same ones again.
    expect((await run(200, [500, { "x-untold": "2" }], [503, {}])).bodies).toEqual([erase, erase, told]);
    expect((await run(200, [500, { "x-untold": "2" }], [200, { "x-untold": "2" }])).bodies).toEqual([erase, erase, told]);
    // Support wasn't told, so the site keeps them for the next run.
    expect((await run(500, [200, { "x-untold": "2" }])).bodies).toEqual([erase]);
    expect((await run(200, [200, { "x-untold": "0", "x-holds-due": "0" }])).failures).toEqual([]);
  });

  it("tells support about a notice held over midnight, which no later run finds (roll-113 H08 J01-4)", async () => {
    const fetcher = vi.fn(async () => new Response("{}"));
    const e = { NOTICES_JOB_SECRET: SECRET, APP_URL: "https://keepwise.uk", RESEND_API_KEY: "re_test", NOTICES_FROM: "hello@keepwise.uk",
      APP: { fetch: async (request: Request) => new Response("{}", (await request.json() as { only?: string }).only === "renewals" ? { headers: { "x-sent-late": "1" } } : {}) } };
    expect(await tick(e as never, new Date("2027-01-11T00:00:00Z"), { fetcher })).toEqual([{ name: "renewals", problem: "1 sent after the last safe day, at 00:00", ran: true }]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("has no public address, no logs, no secrets and one schedule", () => {
    const text = readFileSync("wrangler.timer.jsonc", "utf8");
    const config = JSON.parse(text.replace(/^\s*\/\/.*$/gm, ""));
    expect(config).toMatchObject({ name: "keepwise-timer", workers_dev: false, preview_urls: false, observability: { enabled: false },
      services: [{ binding: "APP", service: "keepwise" }], triggers: { crons: ["*/5 * * * *"] } });
    expect(Object.keys(config.vars)).toEqual(["APP_URL"]);
  });
});
