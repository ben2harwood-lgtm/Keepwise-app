import type { FirstPhoneChoices } from "../first-phone/choices";
export interface Consultation {
  id: string; title: string; href: string; consultedOn: string;
  childPhone?: string; parentPhone?: string; app?: string;
}
export function matchConsultations(items: Consultation[], choices: FirstPhoneChoices | null): Consultation[] {
  if (!choices) return [];
  return items.filter((item) => (!item.childPhone || item.childPhone === choices.childPhone)
    && (!item.parentPhone || item.parentPhone === choices.parentPhone)
    && (!item.app || choices.apps.includes(item.app as FirstPhoneChoices["apps"][number])));
}
