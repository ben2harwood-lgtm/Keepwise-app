export const bundles = [
  { credits: 300, price: 349, taxesIncluded: true },
  { credits: 750, price: 699, taxesIncluded: false },
] as const;

export const items = [
  { name: "Paint set", credits: 450 },
  { name: "Workshop set", credits: 900 },
] as const;

export const trials = [
  { name: "Sketch club", trialDays: 14, rate: 499, interval: "month", taxesIncluded: true, autoRenews: true },
  { name: "Puzzle club", trialDays: 7, rate: 275, interval: "week", taxesIncluded: false, autoRenews: true },
  { name: "Story club", trialDays: null, rate: null, interval: null, taxesIncluded: false, autoRenews: null },
] as const;

export const paidPeriods = [0, 1, 3, 6, 12] as const;

export function bundleCost(item: (typeof items)[number], bundle: (typeof bundles)[number]) {
  const quantity = Math.ceil(item.credits / bundle.credits);
  const subtotal = quantity * bundle.price;
  return {
    quantity,
    subtotal,
    creditsLeft: quantity * bundle.credits - item.credits,
    total: bundle.taxesIncluded ? subtotal : null,
  };
}

export function trialCost(trial: (typeof trials)[number], periods: (typeof paidPeriods)[number]) {
  if (periods === 0) return { subtotal: 0, total: 0 };
  const subtotal = trial.autoRenews && trial.rate !== null ? trial.rate * periods : null;
  return { subtotal, total: trial.taxesIncluded ? subtotal : null };
}

export const maxRate = 999_999;

export function parsePounds(value: string): number | null {
  const match = /^(0|[1-9]\d{0,3})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export function pounds(pence: number): string {
  return `£${poundDigits(pence)}`;
}

export function poundDigits(pence: number): string {
  return `${Math.floor(pence / 100)}.${String(pence % 100).padStart(2, "0")}`;
}
