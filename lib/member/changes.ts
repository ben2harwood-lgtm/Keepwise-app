/** Pinned consultations from the existing household facts; never invented change announcements. */
import { apps, pairings, steps } from "../first-phone/facts";
import type { Consultation } from "./matching";

export function getHouseholdConsultations(): Consultation[] {
  return [
    ...pairings.map((item) => ({ id: `pairing:${item.id}`, title: item.title, href: item.source,
      consultedOn: item.lastChecked, childPhone: item.childPhone, parentPhone: item.parentPhone })),
    ...Object.entries(steps).flatMap(([phone, items]) => items.map((item) => ({ id: `${phone}:${item.id}`, title: item.title,
      href: item.source, consultedOn: item.lastChecked, childPhone: phone }))),
    ...apps.map((item) => ({ id: `app:${item.id}`, title: item.name, href: item.source, consultedOn: item.lastChecked, app: item.id })),
  ];
}
