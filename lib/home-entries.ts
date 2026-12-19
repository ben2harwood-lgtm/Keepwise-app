import { servedPath } from "./release";

export const firstPhoneQuestion = "Giving your child their first phone?";

// A build flag alone cannot open a route held off the release lists.
export function showHomeEntries(): boolean {
  return process.env.KEEPWISE_HOME_ENTRIES === "1" && !!servedPath("/first-phone") && !!servedPath("/first-hour");
}
