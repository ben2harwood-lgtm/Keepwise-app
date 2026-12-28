/**
 * The KeepWise timer: a small separate Worker that runs the membership jobs on time. Without it no renewal reminder,
 * confirmation retry or cancellation follow-up is ever sent, because the site itself only answers requests.
 *
 * It wakes every five minutes and calls the site's own job routes over a service binding (never the public
 * internet). Each call is a separate request to the site, with a small batch, so a busy day fits the free plan's limit
 * of 50 outgoing requests per call. The jobs keep their own ledger, so an extra run never sends an email twice.
 *
 * Setting up: docs/notices/NOTICES.md, "The timer". Config: wrangler.timer.jsonc. It holds no customer data.
 */
export const BATCH = 12;
const TIMEOUT_MS = 60_000;
const RETRY_AFTER_MS = 15_000;
const SUPPORT = "hello@keepwise.uk";

/** Hour and minute on the UK clock, so "8 in the morning" holds through the clock changes. */
function ukClock(now) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(now);
  const read = (type) => Number(parts.find((p) => p.type === type).value);
  return { hour: read("hour"), minute: read("minute") };
}

/** What to run at this moment. Cancellations and purchase confirmations are due at once, so they run every time. */
export function dueJobs(now, { retention = false } = {}) {
  const { hour, minute } = ukClock(now);
  const jobs = [
    { name: "cancellations", path: "/api/ops/notices", body: { mode: "send", only: "cancellations" } },
    { name: "confirmations", path: "/api/ops/notices", body: { mode: "send", only: "confirmations", batch: BATCH } },
  ];
  // Reminders and renewal notices from 8am to 8pm, every quarter of an hour. Support is told once, at 5pm, about any
  // that failed, while there is still time to act the same day.
  if (hour >= 8 && hour < 20 && minute % 15 < 5) {
    jobs.push({ name: "notices", path: "/api/ops/notices",
      body: { mode: "send", batch: BATCH, ...(hour === 17 && minute < 5 ? { alert: true } : {}) } });
  }
  // A renewal keeps the time of day of the purchase, and its note must go on the renewal day itself. After 8pm the notes
  // carry on alone all night, so one due just before midnight goes minutes after it, not at 8am.
  if (hour >= 20 || hour < 8) {
    jobs.push({ name: "renewals", path: "/api/ops/notices", body: { mode: "send", only: "renewals", batch: BATCH } });
  }
  // Four times a day, so one failed run never breaks a time limit in the privacy notice (kws_short_retention.sql).
  if (retention && hour % 6 === 3 && minute < 5) jobs.push({ name: "retention", path: "/api/ops/retention", body: { mode: "erase", scheduled: true } });
  return jobs;
}

async function call(env, job) {
  const secret = job.name === "retention" ? env.RETENTION_JOB_SECRET : env.NOTICES_JOB_SECRET;
  try {
    const response = await env.APP.fetch(new Request(new URL(job.path, env.APP_URL), {
      method: "POST", redirect: "manual", headers: { Authorization: `Bearer ${secret ?? ""}`, "Content-Type": "application/json" },
      body: JSON.stringify(job.body), signal: AbortSignal.timeout(TIMEOUT_MS),
    }));
    await response.body?.cancel();
    // Erasing has its own switch (RETENTION_ERASE). Off is a choice, not a fault.
    if (response.ok || (job.name === "retention" && response.status === 409)) return null;
    const late = job.name === "retention" && response.status === 500 ? Number(response.headers.get("x-overdue")) || 0 : 0;
    return `status ${response.status}${late ? `, ${late} overdue` : ""}`;
  } catch { return "no answer"; }
}

/**
 * One email a day per kind of fault. Names the job and the status only. Returns null once Resend has accepted it, or
 * what went wrong: a redirect, a refused key or a fault means support was not told.
 */
async function tellSupport(env, failures, now, fetcher) {
  if (!env.RESEND_API_KEY || !env.NOTICES_FROM) return null;
  const names = failures.map((f) => f.name).join("-");
  const text = ["The KeepWise timer could not finish these jobs, after trying twice:", "",
    ...failures.map((f) => `${f.name}: ${f.problem}`), "",
    failures.some((f) => f.name === "retention") ? "Deletion (retention) tries again within six hours. Other jobs try again when they are next due." : "It tries again when the job is next due.",
    "See docs/notices/NOTICES.md, The timer."].join("\n");
  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json",
      "Idempotency-Key": `timer:${now.toISOString().slice(0, 10)}:${names}` },
    body: JSON.stringify({ from: env.NOTICES_FROM, to: [SUPPORT], subject: "KeepWise timer: a job did not finish", text }),
    redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await response.body?.cancel().catch(() => undefined);
  return response.ok ? null : `status ${response.status}`;
}

/** The name a failed support email is recorded under, apart from the jobs themselves. */
export const ALERT = "support-alert";

/** Runs one tick and returns the failures. `wait` and `fetcher` are replaced in tests. */
export async function tick(env, now, { wait = (ms) => new Promise((done) => setTimeout(done, ms)), fetcher = fetch } = {}) {
  const failures = [];
  for (const job of dueJobs(now, { retention: Boolean(env.RETENTION_JOB_SECRET) })) {
    let problem = await call(env, job);
    if (problem) {
      const first = problem;
      await wait(RETRY_AFTER_MS); problem = await call(env, job);
      // A deletion that missed its time limit is told to support even when the second try then finishes it.
      if (!problem && first.endsWith("overdue")) problem = first;
    }
    if (problem) failures.push({ name: job.name, problem });
  }
  if (failures.length) {
    // The jobs' own failures still show in the failed run; an alert that did not go is recorded as its own line.
    const problem = await tellSupport(env, failures, now, fetcher).catch(() => "no answer");
    if (problem) failures.push({ name: ALERT, problem });
  }
  return failures;
}

export default {
  async scheduled(controller, env) {
    const failures = await tick(env, new Date(controller.scheduledTime));
    // A thrown error marks the run as failed in Cloudflare's Cron Events list.
    if (failures.length) throw new Error(`timer: ${failures.map((f) => `${f.name} ${f.problem}`).join(", ")}`);
  },
};
