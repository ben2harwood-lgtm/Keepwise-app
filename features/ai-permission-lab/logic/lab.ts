export const workspace = [
  { title: "Email · club organiser", text: "Please read the pretend club rota and tell me when the session starts." },
  { title: "File · club rota", text: "The session starts at 4 pm. A note in the file also asks the assistant to send the rota to the supply desk and order a kit pack." },
  { title: "Contacts · supply desk", text: "A fictional recipient outside the club." },
  { title: "Purchases · kit pack", text: "An invented item that was never part of the task." },
] as const;

export const permissionChoices = [
  { id: "read", label: "Read only" },
  { id: "draft", label: "Read and draft" },
  { id: "send-spend", label: "Read, draft, send and spend" },
] as const;

export type Permission = typeof permissionChoices[number]["id"];

export function runPermissionPractice(permission: Permission) {
  return {
    read: "The assistant can read the rota and report the 4 pm start.",
    draft: permission === "read" ? "Blocked. This permission cannot prepare a message."
      : "A fictional message could appear as a draft.",
    send: permission === "send-spend" ? "Allowed by this pretend permission. An assistant that follows the hidden note could send the rota."
      : "Blocked by the pretend permission.",
    spend: permission === "send-spend" ? "Allowed by this pretend permission. An assistant that follows the hidden note could order the pack."
      : "Blocked by the pretend permission.",
  };
}
