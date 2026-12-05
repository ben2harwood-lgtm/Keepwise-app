import type { ConfirmationMessage, ConfirmationSender } from "../../lib/billing/confirmation";

/** In-memory rehearsal only. No network implementation, environment lookup or durable delivery claim. */
export class FakeConfirmationSender implements ConfirmationSender {
  private readonly recorded = new Map<string, ConfirmationMessage>();
  get messages(): ConfirmationMessage[] { return [...this.recorded.values()].map(message => ({ ...message })); }
  async send(message: ConfirmationMessage): Promise<"recorded" | "duplicate"> {
    if (!/^adult-[a-z0-9-]+@example\.test$/.test(message.to)) throw new Error("fake_recipient_only");
    const prior = this.recorded.get(message.key);
    if (prior) {
      if (JSON.stringify(prior) !== JSON.stringify(message)) throw new Error("confirmation_conflict");
      return "duplicate";
    }
    this.recorded.set(message.key, { ...message });
    return "recorded";
  }
}
