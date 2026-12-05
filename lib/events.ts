/**
 * Funnel events (spec §6 / §7.12). The canonical event names that the `events`
 * table records. Keep this list in sync with the funnel in `12`/`00` §6.
 *
 * GUARDRAIL: event props must NEVER carry child-identifiable data. The server
 * route that persists events strips/rejects child-PII keys (see lib/pii.ts).
 */
export const EVENT_TYPES = [
  "visit",
  "hero_primary_cta_click",
  "hero_secondary_cta_click",
  "start_safety_check_click",
  "intake_start",
  "intake_step_complete",
  "intake_data_boundary_view",
  "plan_recommendation_view",
  "pricing_view",
  "plan_select_household",
  "plan_select_concierge",
  "concierge_enquiry_start",
  "concierge_enquiry_submit",
  "school_enquiry_start",
  "school_enquiry_submit",
  "sample_plan_view",
  "source_note_view",
  "evidence_section_view",
  "boundary_section_view",
  "emergency_signpost_click",
  "review_process_view",
  "what_we_ask_view",
  "quiz_start",
  "quiz_complete",
  "email_capture",
  "checkout_start",
  "purchase",
  "questionnaire_submit",
  "plan_delivered",
  "feedback_submit",
  "membership_start",
  "membership_renew",
  "referral",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export interface EventInput {
  type: EventType;
  /** Anonymous client session id (cookieless; not a user identifier). */
  sessionId?: string;
  /** Optional non-PII properties (e.g. quiz band, tier). */
  props?: Record<string, unknown>;
}

/**
 * Fire-and-forget client helper: POST a funnel event to /api/events.
 * Never throws into the UI — analytics must not break the page.
 */
export async function track(input: EventInput): Promise<void> {
  try {
    await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      keepalive: true,
    });
  } catch {
    // swallow — analytics is best-effort
  }
}
