import type { FREE_SITE_PATHS } from "../release";

export type ToolPage = "/code-word" | "/first-hour" | "/checklist" | "/sample" | "/emergency";
export type SharePath = ToolPage | `/guides/${string}`;

const callback = { href: "/code-word", label: "Family code word and callback card" } as const;
const firstHour = { href: "/first-hour", label: "The first hour after a scam" } as const;

export const nextTools = {
  "/code-word": firstHour,
  "/first-hour": callback,
  "/checklist": { href: "/sample", label: "Try a fictional sample plan" },
  "/sample": { href: "/start", label: "Make your own plan" },
  "/emergency": firstHour,
  guide: callback,
  deviceGuide: { href: "/checklist", label: "First Phone checklist" },
} satisfies Record<ToolPage | "guide" | "deviceGuide", { href: typeof FREE_SITE_PATHS[number]; label: string }>;
