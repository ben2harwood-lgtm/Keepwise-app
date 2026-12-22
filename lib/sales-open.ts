import { headers } from "next/headers";
import { holdingOn, siteOpened } from "./holding";
import { salesShown } from "./release";

/**
 * True when this visitor may be offered something to buy. Every page rendered per request asks this, not salesShown():
 * during the quiet opening every buying route is closed, so an offer would be untrue and its link would lead nowhere.
 * Pages built in advance can't see the host. tests/sales-open.test.tsx lists them, and fails for any new one.
 */
export async function salesOpen(): Promise<boolean> {
  return salesShown() && (siteOpened() || !holdingOn((await headers()).get("host")));
}
