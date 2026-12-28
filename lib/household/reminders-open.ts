import { approved } from "./copy";
import { PLAN_REMINDERS } from "./reminders-switch";

/**
 * Whether plan reminders can be offered at all: the switch (lib/household/reminders-switch.ts) and Ben's yes to their
 * words (group "plan-reminders"). Offered is not on: each adult still has to turn them on (Astra A08 J06-4).
 */
export function remindersAvailable(): boolean {
  return PLAN_REMINDERS && approved("plan-reminders");
}
