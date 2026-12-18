import { hasCurrentEntitlement, type AccessUser } from "../access";
import { askTester } from "./flag";

/**
 * A named tester (only while the flag is on) with a current membership, through the existing helper.
 * Launch hold H7 (docs/ASK-KEEPWISE.md): hasCurrentEntitlement is ANY current membership, not Family Plus. Do not remove
 * askTester here until this checks a Family Plus entitlement.
 */
export function askEntitled(user: AccessUser | null | undefined): user is AccessUser {
  return !!user && askTester(user.email) && hasCurrentEntitlement(user);
}
