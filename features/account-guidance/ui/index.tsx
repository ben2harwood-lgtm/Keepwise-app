import { getMemberSchema } from "../../../lib/member/content";
import { AccountGuidanceWithSlices } from "./account-guidance-with-slices";

export default function AccountGuidanceScreen() {
  return <AccountGuidanceWithSlices schema={getMemberSchema()} />;
}
