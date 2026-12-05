import { validDay } from "../../contracts/primitives";
import { models } from "./models";
import { chromePolicy, extendedUpdates, familyLink, routerDoc, resolverDoc } from "./preview-sources";
import { maxPence, type Device, type Planner } from "./state";

type SourceDates = { consulted: string; reviewBy: string };

export function withinDraftWindow(source: SourceDates, day: string) {
  return validDay(day) && source.consulted <= day && day <= source.reviewBy;
}

export function updateSchedule(model: Device["model"], day: string) {
  const month = models[model].updateMonth;
  const requiresOptIn = model === "cp311-1h";
  const current = withinDraftWindow(chromePolicy, day) && (!requiresOptIn || withinDraftWindow(extendedUpdates, day));
  if (!month || !current) return { month: null, state: "unknown", requiresOptIn } as const;
  const remaining = (Number(month.slice(0, 4)) - Number(day.slice(0, 4))) * 12
    + Number(month.slice(5, 7)) - Number(day.slice(5, 7));
  const state = remaining < 0 ? "passed" : remaining === 0 ? "this-month" : remaining <= 6 ? "approaching" : "listed";
  return { month, state, requiresOptIn } as const;
}

type Fit = "unknown" | "out-of-scope" | "documented-fit";

export function accountFit(device: Device, day: string): Fit {
  if (device.model === "other" || !withinDraftWindow(familyLink, day)) return "unknown";
  if (device.version === "before-71" || device.profile === "personal") return "out-of-scope";
  if (device.version === "unknown" || device.profile !== "supervised") return "unknown";
  return "documented-fit";
}

export function routerFit(device: Device, day: string): Fit | "home-only" {
  if (![routerDoc, resolverDoc].every((source) => withinDraftWindow(source, day))) return "unknown";
  if (device.network === "away" || device.router === "unavailable") return "out-of-scope";
  if (device.router === "unknown" || device.network === "unknown") return "unknown";
  return device.network === "mixed" ? "home-only" : "documented-fit";
}

export function parsePounds(value: string): number | null | undefined {
  const cleaned = value.trim();
  if (!cleaned) return null;
  if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(cleaned)) return undefined;
  const [pounds, pennies = ""] = cleaned.split(".");
  const valueInPence = Number(pounds) * 100 + Number(pennies.padEnd(2, "0"));
  return valueInPence <= maxPence ? valueInPence : undefined;
}

export function comparePlans(planner: Planner, day: string) {
  const { devices, goal, subscription, costs } = planner;
  const hasSubscription = subscription !== "none";
  const accountGoal = goal !== "category";
  const categoryGoal = goal !== "approved";
  const overlap = {
    account: accountGoal && (subscription === "approved" || subscription === "both"),
    category: categoryGoal && (subscription === "category" || subscription === "both"),
  };

  const deviceFits = devices.map((device) => ({
    device,
    account: accountFit(device, day),
    router: routerFit(device, day),
  }));

  const options = [
    { id: "built-in", title: "Built-in account controls", account: true, router: false, annual: 0 },
    { id: "home-dns", title: "Home-network domain filter", account: false, router: true, annual: costs?.routerUpfront ?? null },
    { id: "combined", title: "Account controls and home-network filter", account: true, router: true, annual: costs?.routerUpfront ?? null },
    ...(hasSubscription ? [{
      id: "existing", title: "Keep the existing subscription", account: false, router: false,
      annual: costs?.subscriptionMonthly == null ? null : costs.subscriptionMonthly * 12,
    }] : []),
  ].map((option) => ({
    ...option,
    overBudget: costs?.limitAnnual == null || option.annual === null ? null : option.annual > costs.limitAnnual,
  }));

  return { deviceFits, options, overlap };
}
