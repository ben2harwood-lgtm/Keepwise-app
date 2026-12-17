import { oneOf } from "../contracts/primitives";
import { isLaunchPath, isStudyBuild } from "./launch";
import { isPreviewSite } from "./preview";
import { isFreeSiteOnly } from "./release";

/** Legacy funnel vocabulary. A known event is not necessarily permitted for counting. */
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

/** Only the names in the privacy gate's analytics inventory. No event properties or identifiers. */
export const countableEvent = oneOf([
  "visit", "start_safety_check_click", "intake_start", "intake_step_complete",
  "intake_data_boundary_view", "plan_recommendation_view", "plan_select_household",
  "concierge_enquiry_start", "concierge_enquiry_submit", "school_enquiry_start",
  "school_enquiry_submit", "emergency_signpost_click", "what_we_ask_view",
] as const satisfies readonly EventType[]);

export function measurementEnabled() {
  return isLaunchPath("/api/events") && !isFreeSiteOnly() && !isStudyBuild()
    && !isPreviewSite() && process.env.LAUNCH_ALL !== "1";
}

export interface EventInput {
  type: EventType;
  /** Legacy caller inputs. Neither field is sent. */
  sessionId?: string;
  props?: Record<string, unknown>;
}

/**
 * Fire-and-forget client helper: POST a funnel event to /api/events.
 * Never throws into the UI — analytics must not break the page.
 */
export async function track(input: EventInput): Promise<void> {
  try {
    if (!measurementEnabled()) return;
    const { type } = input;
    if (!countableEvent(type)) return;
    await fetch("/api/events", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
      keepalive: true,
    });
  } catch {
    // swallow — analytics is best-effort
  }
}
