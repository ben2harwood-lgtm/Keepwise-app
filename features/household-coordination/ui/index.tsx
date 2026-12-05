import { getMemberSchema, getTools } from "../../../lib/member/content";
import { toolDefaults, toolPrint } from "../../../lib/member/state";
import HouseholdCoordination from "./coordination";

export default function HouseholdCoordinationScreen() {
  const caregiver = getTools().find((tool) => tool.id === "caregiver-sheet");
  return <HouseholdCoordination
    schema={getMemberSchema()}
    twoHomeLines={caregiver ? toolPrint(caregiver, toolDefaults(caregiver)) : []}
  />;
}
