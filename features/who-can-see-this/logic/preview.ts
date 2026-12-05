export const sharingChoices = [
  { id: "public", label: "Public" },
  { id: "link", label: "Anyone with the link" },
  { id: "named", label: "Named recipients only" },
] as const;

export const namedRecipients = [
  { id: "organiser", label: "Club organiser" },
  { id: "helper", label: "Backup helper" },
] as const;

export type Sharing = typeof sharingChoices[number]["id"];
export type Recipient = typeof namedRecipients[number]["id"];

const viewers = [
  { id: "organiser", label: "Club organiser", context: "Has the link", hasLink: true, intended: true },
  { id: "helper", label: "Backup helper", context: "Has no link", hasLink: false, intended: false },
  { id: "forwarded", label: "Guest", context: "Has a forwarded link", hasLink: true, intended: false },
  { id: "visitor", label: "Signed-out visitor", context: "Has no link", hasLink: false, intended: false },
] as const;

export function previewAudience(sharing: Sharing, recipient: Recipient) {
  return viewers.map((viewer) => {
    const canOpen = sharing === "public" || (sharing === "link" && viewer.hasLink)
      || (sharing === "named" && viewer.id === recipient);
    return {
      id: viewer.id,
      label: viewer.label,
      context: viewer.context,
      canOpen,
      mismatch: canOpen === viewer.intended ? null : canOpen ? "Unexpected access" : "Intended viewer blocked",
    };
  });
}
