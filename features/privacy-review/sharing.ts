export const sharingChoices = [
  { id: "public", label: "Public" },
  { id: "link", label: "Anyone with the link" },
  { id: "named", label: "Named recipients only" },
  { id: "folder", label: "Club organiser named, file saved in a folder shared with the backup helper" },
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

/** In the folder example the organiser is named on the file and the helper gets access through the folder. */
function opens(sharing: Sharing, recipient: Recipient, viewer: typeof viewers[number]) {
  switch (sharing) {
    case "public": return true;
    case "link": return viewer.hasLink;
    case "named": return viewer.id === recipient;
    case "folder": return viewer.id === "organiser" || viewer.id === "helper";
  }
}

export function previewAudience(sharing: Sharing, recipient: Recipient) {
  return viewers.map((viewer) => {
    const canOpen = opens(sharing, recipient, viewer);
    return {
      id: viewer.id,
      label: viewer.label,
      context: sharing === "folder" && viewer.id === "helper" ? "Has no link, but can open the shared folder" : viewer.context,
      canOpen,
      mismatch: canOpen === viewer.intended ? null : canOpen ? "Unexpected access" : "Intended viewer blocked",
    };
  });
}
