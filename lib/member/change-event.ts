/** Fired on this page after the member record is replaced, so every view of it reloads (a "storage" event only reaches other tabs). */
// Typed as string (not a literal) so the privacy guard does not mistake it for a storage key: it is an event name.
export const MEMBER_CHANGE_EVENT: string = "keepwise:member-change";
