// Real-world permission check, moved here from ai-at-home (KW085) so the lab ends with a step for a real assistant.
export const permissionChecks = {
  read: ["Read", "Check which files, messages or contacts it can see. Look for a way to limit it to the one item you need."],
  change: ["Change", "Check whether it can edit or delete the original. Prefer a draft or copy you can review."],
  send: ["Send", "Check whether it can contact anyone or post publicly. Keep sending as a separate adult decision."],
  spend: ["Spend", "Check whether it can buy, subscribe or use credits. Keep payment and approval separate."],
} as const;
export type CheckedPermission = keyof typeof permissionChecks;
export type PermissionState = "unknown" | "requested" | "not-shown";
export type PermissionChoices = Partial<Record<CheckedPermission, PermissionState>>;

export const permissionStates = [
  ["unknown", "Unclear"],
  ["requested", "Requested"],
  ["not-shown", "Not shown"],
] as const satisfies readonly (readonly [PermissionState, string])[];

export function permissionOutcome(choices: PermissionChoices) {
  const keys = Object.keys(permissionChecks) as CheckedPermission[];
  if (keys.some((key) => choices[key] === undefined || choices[key] === "unknown")) {
    return "Pause and check the missing scope in the provider’s permission screen and help.";
  }
  if (keys.some((key) => choices[key] === "requested")) {
    return "Check which requests the task actually needs. Decline unrelated access or use a narrower option if one is available.";
  }
  return "None of the four permissions were shown in your example. Check the provider’s settings and connected apps for any access already granted.";
}
