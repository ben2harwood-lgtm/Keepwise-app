import { hasCurrentEntitlement, type AccessUser } from "../access";
import { askTester } from "./flag";

/** A named tester (only while the flag is on) with a current membership, through the existing helper. */
export function askEntitled(user: AccessUser | null | undefined): user is AccessUser {
  return !!user && askTester(user.email) && hasCurrentEntitlement(user);
}
