import { httpsUrl, positiveVersion, readRecord, text, validDay } from "../../contracts/primitives";

type PublicPackItem = {
  id: string;
  title: string;
  kind: "guide" | "agreement-template" | "help-card";
  status: "published";
  access: "public";
  version: number;
  region: "GB";
  sourceUrl: string;
  consultedOn: string;
  reviewedOn: string;
  reviewBy: string;
  correctionUrl: string;
  printText: string;
};

export const MAX_PACK_BYTES = 16_384;

export function currentPackItems(items: readonly unknown[], day: string): PublicPackItem[] {
  if (!validDay(day)) return [];
  return items.flatMap((entry, index) => {
    const item = readRecord<PublicPackItem>(entry, {
      id: (value) => typeof value === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(value),
      title: text(140),
      kind: (value) => value === "guide" || value === "agreement-template" || value === "help-card",
      status: (value) => value === "published",
      access: (value) => value === "public",
      version: positiveVersion,
      region: (value) => value === "GB",
      sourceUrl: httpsUrl,
      consultedOn: validDay,
      reviewedOn: validDay,
      reviewBy: validDay,
      correctionUrl: httpsUrl,
      printText: text(6000),
    });
    if (!item || item.consultedOn > item.reviewedOn || item.reviewedOn > day || day > item.reviewBy ||
      items.some((other, otherIndex) => otherIndex !== index && !!other && typeof other === "object" && "id" in other &&
        other.id === item.id)) return [];
    return [item];
  });
}

export function buildPack(items: readonly unknown[], selectedIds: readonly string[], day: string) {
  const ids = new Set(selectedIds);
  const selected = currentPackItems(items, day).filter((item) => ids.has(item.id));
  if (!selected.length || selected.length !== ids.size) return { state: "unavailable" } as const;

  const document = [
    "Household offline pack",
    `Created ${day} · United Kingdom`,
    "This copy keeps the wording it had on the date shown. It cannot receive corrections. Use the correction links when you reconnect and check contact details for your location.",
    ...selected.map((item) => [
      `${item.title} · version ${item.version}`,
      `Source consulted ${item.consultedOn}. Reviewed ${item.reviewedOn}. Review due ${item.reviewBy}.`,
      `Source: ${item.sourceUrl}`,
      `Corrections: ${item.correctionUrl}`,
      item.printText,
    ].join("\n")),
  ].join("\n\n");
  const bytes = new TextEncoder().encode(document).byteLength;
  return bytes <= MAX_PACK_BYTES ? { state: "available", document, bytes } as const : { state: "too-large" } as const;
}
