export const contexts = {
  personal: { title: "Personal device", account: "Practise returning to the owner’s profile" },
  shared: { title: "Shared household device", account: "Practise returning to the household profile" },
  guest: { title: "Guest session", account: "Practise closing the guest window" },
} as const;
export type Context = keyof typeof contexts;

export const surfaces = {
  account: { title: "Browser account", example: "The fictional reading-club profile is still open." },
  tabs: { title: "Open tabs", example: "The fictional event planner is still open in a tab." },
  notification: { title: "Notification preview", example: "The mock lock screen shows “Book club starts soon”." },
  download: { title: "Downloaded file", example: "An example reading list appears in pretend Downloads." },
} as const;
export type Surface = keyof typeof surfaces;
export const surfaceIds = Object.keys(surfaces) as Surface[];

export function remainingSurfaces(context: Context, actions: ReadonlySet<Surface>): Surface[] {
  return surfaceIds.filter((surface) => !actions.has(surface)
    && !(context === "guest" && actions.has("account") && surface === "tabs"));
}
