// KW131 is folded into privacy-review (KW040) as its "who can open a shared file" practice. Kept as a re-export
// for existing callers and tests; the implementation lives in features/privacy-review/sharing.ts.
export { namedRecipients, previewAudience, sharingChoices, type Recipient, type Sharing } from "../../privacy-review/sharing";
