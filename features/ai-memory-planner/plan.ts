const history = { url: "https://help.openai.com/en/articles/8809935-deleting-and-archiving-chats-in-chatgpt", consulted: "2026-11-27" };
const memory = { url: "https://help.openai.com/en/articles/8590148-memory-in-chatgpt", consulted: "2026-11-27" };
const instructions = { url: "https://help.openai.com/en/articles/8096356-chatgpt-custom-instructions", consulted: "2026-11-27" };
const files = { url: "https://help.openai.com/en/articles/20001052-using-library-to-manage-files-in-chatgpt", consulted: "2026-11-27" };
const apps = { url: "https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt", consulted: "2026-11-27" };
const links = { url: "https://help.openai.com/en/articles/7925741-sharing-conversations-and-scheduled-tasks-in-chatgpt", consulted: "2026-11-27" };

export const surfaces = [
  { id: "history", title: "Chat history", source: history,
    task: "In the chat list on the web, use the conversation menu to review a particular chat for deletion. Also check Archived chats in Settings.",
    observation: "The selected chat is absent from the account view after rechecking.",
    limit: "Archiving keeps a chat in the account. A chat disappearing from view does not establish when back-end retention ends." },
  { id: "memory", title: "Saved memories", source: memory,
    task: "Open Settings, then Personalization and Memory. Review the memory summary or the saved memories list, depending on what your account shows.",
    observation: "The selected item is absent from the memory view that was checked.",
    limit: "Deleting a conversation alone does not remove its saved memory. Check other places the same detail may appear." },
  { id: "instructions", title: "Custom instructions", source: instructions,
    task: "On the web, open Settings, then Personalization and Custom instructions; in the phone app, open Settings, then Customize ChatGPT. Review what is written and consider removing the relevant text or turning customization off.",
    observation: "The selected text is absent from the Custom Instructions field on recheck.",
    limit: "If the customization switch is available, turning it off keeps your saved text but stops it being used." },
  { id: "apps", title: "Connected apps", source: apps,
    task: "Open Settings, then Plugins, and select each connected app or account. Consider disconnecting an app whose content you no longer want ChatGPT to access.",
    observation: "The selected app appears disconnected in settings.",
    limit: "Disconnecting does not delete past conversations or saved files." },
  { id: "files", title: "Files saved in Library", source: files,
    task: "If you have Library on the web, review the selected file there and consider deleting the saved copy. Review Trash separately if shown.",
    observation: "The selected file is absent from the main Library view.",
    limit: "Check the original connected service separately. File content may remain in chats." },
  { id: "links", title: "Shared links", source: links,
    task: "Open Settings, then Data controls, then Manage beside Shared links. Review any remaining links and consider deleting individual links.",
    observation: "The selected link is absent from the shared-links list on recheck.",
    limit: "Deleting a chat removes its own conversation link. Check other links separately. Copies recipients already saved can remain." },
] as const;

export const stages = [
  ["unexamined", "Unknown · not examined"],
  ["requested", "Requested · outcome unknown"],
  ["adult-confirmed", "Adult confirmed action · see observation separately"],
  ["observed", "Adult reports seeing the listed change in this example"],
] as const;
export type Surface = typeof surfaces[number]["id"];
export type Stage = typeof stages[number][0];
export type Review = Partial<Record<Surface, Exclude<Stage, "unexamined">>>;

export function updateReview(review: Review, surface: Surface, stage: Stage): Review {
  const updated = { ...review };
  if (stage === "unexamined") delete updated[surface];
  else updated[surface] = stage;
  return updated;
}

export function makePlan(review: Review) {
  return surfaces.map(({ id, title, observation }) => {
    const stage = review[id] ?? "unexamined";
    return { id, title, stage, label: stages.find(([value]) => value === stage)![1],
      observation: stage === "observed" ? observation : null };
  });
}
