/**
 * Team 12: the one way KeepWise sends email. Everything goes through an EmailSender, so the provider
 * can change without touching the notices. Today: "outbox" (writes files, development only) or "resend"
 * (Resend's HTTPS API, free tier). With no sender configured, nothing is sent and the job reports "off".
 *
 * Settings (server only):
 *   NOTICES_SENDER   "resend" | "outbox"  (unset = off)
 *   NOTICES_FROM     e.g. "KeepWise <hello@keepwise.uk>"  (the address must be on a domain verified with the provider)
 *   NOTICES_REPLY_TO optional reply address
 *   RESEND_API_KEY   the provider key (resend only)
 *   RESEND_WEBHOOK_SECRET  the signing secret of the provider's delivery webhook (resend only, "whsec_...").
 *                    Required: a notice counts as given only once the provider reports it delivered.
 *   NOTICES_OUTBOX   folder for outbox files (outbox only; default .local-stack/notices-outbox)
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Extra headers, e.g. List-Unsubscribe for opt-in emails. */
  headers?: Record<string, string>;
  /** Names the request in the provider's own events, so one we could not record is still found. Random ids and times only. */
  tags?: Record<string, string>;
  /** Our ledger id: the provider uses it so a retried request never sends twice. */
  idempotencyKey: string;
}
/** The provider's id for the email. delivered: true only when handing it over is delivery (the outbox). */
export interface SendResult { id: string; delivered?: boolean }
export interface EmailSender {
  readonly name: "resend" | "outbox";
  /** The sender and reply address. They are part of what the provider compares when a key is used again. */
  readonly identity?: string;
  send(message: EmailMessage): Promise<SendResult>;
}

/** A send failed in a way that a later run may retry. */
export class SendFailed extends Error {
  constructor(readonly reason: string, readonly retryable: boolean) { super(`send_failed:${reason}`); }
}

const FROM = /^[^<>\r\n]{0,80}<[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}>$|^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i;
const HEADER_SAFE = /^[\x20-\x7e]*$/;
export const WEBHOOK_SECRET = /^whsec_[A-Za-z0-9+/]{20,}={0,2}$/;

/** Plain address from "Name <a@b>" or "a@b". */
export function bareAddress(from: string): string {
  const match = from.match(/<([^>]+)>$/);
  return (match ? match[1] : from).trim();
}

export function senderSettings(env: Record<string, string | undefined> = process.env):
  { kind: "resend"; from: string; replyTo?: string; apiKey: string; webhookSecret: string } | { kind: "outbox"; from: string; replyTo?: string; dir: string } | null {
  const kind = env.NOTICES_SENDER?.trim();
  const from = env.NOTICES_FROM?.trim() ?? "";
  const replyTo = env.NOTICES_REPLY_TO?.trim() || undefined;
  if (!kind || !FROM.test(from)) return null;
  if (replyTo && !/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(replyTo)) return null;
  if (kind === "resend") {
    const apiKey = env.RESEND_API_KEY?.trim() ?? "";
    // Without delivery events nothing could ever count as delivered, so the sender stays off.
    const webhookSecret = env.RESEND_WEBHOOK_SECRET?.trim() ?? "";
    return /^re_[A-Za-z0-9_]{8,}$/.test(apiKey) && WEBHOOK_SECRET.test(webhookSecret)
      ? { kind, from, replyTo, apiKey, webhookSecret } : null;
  }
  // Files on disk are for a developer's machine only.
  if (kind === "outbox" && env.NODE_ENV !== "production") {
    return { kind, from, replyTo, dir: env.NOTICES_OUTBOX?.trim() || ".local-stack/notices-outbox" };
  }
  return null;
}

const RESEND_URL = "https://api.resend.com/emails";
const SEND_TIMEOUT_MS = 10_000;

export function resendSender(settings: { from: string; replyTo?: string; apiKey: string }, fetcher: typeof fetch = fetch): EmailSender {
  return {
    name: "resend",
    identity: JSON.stringify([settings.from, settings.replyTo ?? null]),
    async send(message) {
      checkMessage(message);
      let response: Response;
      try {
        response = await fetcher(RESEND_URL, {
          method: "POST",
          headers: { Authorization: `Bearer ${settings.apiKey}`, "Content-Type": "application/json",
            "Idempotency-Key": message.idempotencyKey },
          body: JSON.stringify({ from: settings.from, to: [message.to], subject: message.subject, text: message.text,
            html: message.html, headers: message.headers,
            ...(message.tags ? { tags: Object.entries(message.tags).map(([name, value]) => ({ name, value })) } : {}), ...(settings.replyTo ? { reply_to: settings.replyTo } : {}) }),
          cache: "no-store", redirect: "manual",
          signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        });
      } catch { throw new SendFailed("network", true); }
      if (!response.ok) {
        // 429, 5xx and a redirect (never followed: the email would go with it) are temporary. 4xx means the request itself is wrong: retrying will not help.
        throw new SendFailed(`status_${response.status}`, response.status < 400 || response.status === 429 || response.status >= 500);
      }
      let body: unknown;
      try { body = await response.json(); } catch { body = null; }
      const id = (body as { id?: unknown } | null)?.id;
      if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,120}$/.test(id)) throw new SendFailed("no_id", false);
      return { id };
    },
  };
}

/** Development only: each email becomes a JSON file. Nothing leaves the machine. */
export function outboxSender(settings: { from: string; dir: string }): EmailSender {
  return {
    name: "outbox",
    async send(message) {
      checkMessage(message);
      const { mkdir, writeFile } = await import("node:fs/promises");
      const path = await import("node:path");
      await mkdir(settings.dir, { recursive: true });
      const id = `outbox_${message.idempotencyKey.replace(/[^A-Za-z0-9_-]/g, "")}`;
      await writeFile(path.join(settings.dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${id}.json`),
        JSON.stringify({ from: settings.from, ...message }, null, 2), "utf8");
      return { id, delivered: true };
    },
  };
}

export function senderFromEnv(env: Record<string, string | undefined> = process.env, fetcher: typeof fetch = fetch): EmailSender | null {
  const settings = senderSettings(env);
  if (!settings) return null;
  return settings.kind === "resend" ? resendSender(settings, fetcher) : outboxSender(settings);
}

/** Throws SendFailed when the provider would certainly refuse the message. The job asks before it spends a place on it. */
export function checkMessage(message: Pick<EmailMessage, "to" | "subject" | "headers">) {
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(message.to) || message.to.length > 254) throw new SendFailed("recipient", false);
  if (!message.subject || message.subject.length > 200 || /[\r\n]/.test(message.subject)) throw new SendFailed("subject", false);
  for (const [name, value] of Object.entries(message.headers ?? {})) {
    if (!/^[A-Za-z-]{1,40}$/.test(name) || !HEADER_SAFE.test(value) || value.length > 500) throw new SendFailed("header", false);
  }
}

/** True when opt-in emails can actually go: a sender is set up and unsubscribe links can be signed. */
export function optInEmailsReady(env: Record<string, string | undefined> = process.env): boolean {
  return senderSettings(env) !== null && (env.NOTICES_TOKEN_SECRET ?? "").length >= 32;
}
