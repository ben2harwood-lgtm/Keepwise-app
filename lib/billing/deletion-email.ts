/** The email that says a deletion our timer carried out is done: one decision, for the job that sends it and the screen that mentions it. */
import { senderFromEnv } from "../notices/provider";
import { claimSignedOff } from "../trust/claims";

/** The email's own words, and the ones on the screen for a scheduled deletion. Without both, no email goes and the screen says so. */
export const deletionEmailApproved = () => claimSignedOff("CLM-400-353") && claimSignedOff("CLM-400-368");
/** Also needs something to send it with. */
export const deletionEmailGoes = () => deletionEmailApproved() && senderFromEnv() !== null;
