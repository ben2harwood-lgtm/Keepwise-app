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

const ukTime = (now) => { const { hour, minute } = ukClock(now); return [hour, minute].map((n) => String(n).padStart(2, "0")).join(":"); };

/** What to run at this moment. Cancellations and purchase confirmations are due at once, so they run every time. */
export function dueJobs(now) {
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
  // What Apple tells us arrives by itself. This finds anything missed, a part each hour (lib/billing/apple/catch-up.ts).
  if (minute >= 30 && minute < 35) jobs.push({ name: "apple", path: "/api/ops/apple", body: {} });
  // Four times a day, so one failed run never breaks a time limit in the privacy notice (kws_short_retention.sql).
  // Always listed: a timer that lost this key has to say so, not leave deletion out in silence.
  if (hour % 6 === 3 && minute < 5) jobs.push({ name: "retention", path: "/api/ops/retention", body: { mode: "erase" } });
  return jobs;
}

async function call(env, job, now) {
  const [name, secret] = job.name === "retention" ? ["RETENTION_TIMER_SECRET", env.RETENTION_TIMER_SECRET] : ["NOTICES_JOB_SECRET", env.NOTICES_JOB_SECRET];
  const nothing = { todo: null, untold: 0 };
  if (!secret) return { ...nothing, problem: `${name} is missing` };
  try {
    const response = await env.APP.fetch(new Request(new URL(job.path, env.APP_URL), {
      method: "POST", redirect: "manual", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify(job.body), signal: AbortSignal.timeout(TIMEOUT_MS),
    }));
    await response.body?.cancel();
    // For a person to look at, though nothing went wrong with the run. The time in it makes each one an email of its own.
    const count = (header) => Number(response.headers.get(header)) || 0;
    const untold = count("x-untold"), holds = count("x-holds-due"), late = count("x-sent-late");
    const todo = [untold && `${untold} deleted without an email to say so, reported at ${ukTime(now)}`,
      holds && `${holds} safety hold${holds === 1 ? "" : "s"} to look at again`,
      late && `${late} sent after the last safe day, at ${ukTime(now)}`].filter(Boolean).join(", ") || null;
    // Erasing has its own switch (RETENTION_ERASE), and Apple its own keys. Off is a choice, not a fault.
    if (response.ok || ((job.name === "retention" || job.name === "apple") && response.status === 409)) return { problem: null, todo, untold };
    const overdue = job.name === "retention" && response.status === 500 ? count("x-overdue") : 0;
    return { todo, untold, problem: `status ${response.status}${overdue ? `, ${overdue} overdue` : ""}${response.headers.get("x-emails-refused") ? ", no email accepted" : ""}` };
  } catch { return { ...nothing, problem: "no answer" }; }
}

/**
 * The same fault sends one email a day, and a different one sends its own: the key names the day, the jobs and a digest of what
 * the email says, because Resend refuses a used key with new words in it. Names the job and the status only. Returns null once Resend has accepted it, or
 * what went wrong: a redirect, a refused key or a fault means support was not told.
 */
async function tellSupport(env, failures, now, fetcher) {
  if (!env.RESEND_API_KEY || !env.NOTICES_FROM) return null;
  const names = failures.map((f) => f.name).join("-");
  const broken = failures.filter((f) => !f.ran);
  const text = [...(broken.length ? ["The KeepWise timer could not finish these jobs, after trying twice:", "",
    ...broken.map((f) => `${f.name}: ${f.problem}`), ""] : []),
    ...(broken.length < failures.length ? ["These jobs ran, and somebody needs to look at what they found:", "",
      ...failures.filter((f) => f.ran).map((f) => `${f.name}: ${f.problem}`), ""] : []),
    !broken.length ? "" : broken.some((f) => f.name === "retention") ? "Deletion (retention) tries again within six hours. Other jobs try again when they are next due." : "It tries again when the job is next due.",
    "See docs/notices/NOTICES.md, The timer."].filter((line, i, all) => line || all[i - 1]).join("\n");
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].slice(0, 8)
    .map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json",
      "Idempotency-Key": `timer:${now.toISOString().slice(0, 10)}:${names}:${digest}` },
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
  const failures = []; let untold = 0;
  for (const job of dueJobs(now)) {
    let { problem, ...found } = await call(env, job, now);
    if (problem) {
      const first = problem, before = found;
      await wait(RETRY_AFTER_MS); ({ problem, ...found } = await call(env, job, now));
      // What the first try found still counts when the second doesn't say. A count that it does say is newer.
      if (!found.todo) found = before;
      // A deletion that missed its time limit is told to support whatever the second try answers. Its own count is newer.
      if (first.endsWith("overdue") && !problem?.endsWith("overdue")) problem = problem ? `${problem}, after ${first}` : first;
      // Emails the provider would not take wait their turn, so the second try finds nothing to send. That is no recovery.
      if (first.endsWith("no email accepted")) problem ??= first;
    }
    if (problem || found.todo) failures.push({ name: job.name, problem: [problem, found.todo].filter(Boolean).join(", "), ...(!problem && { ran: true }) });
    untold += found.untold;
  }
  if (failures.length) {
    // The jobs' own failures still show in the failed run; an alert that did not go is recorded as its own line.
    const problem = await tellSupport(env, failures, now, fetcher).catch(() => "no answer");
    if (problem) failures.push({ name: ALERT, problem });
    // Support knows now, so the site can forget those. If this doesn't arrive, support is told again.
    else if (untold && env.RESEND_API_KEY && env.NOTICES_FROM) await call(env, { name: "retention", path: "/api/ops/retention", body: { mode: "told", untold } }, now);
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
