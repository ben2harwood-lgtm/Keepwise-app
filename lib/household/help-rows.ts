/**
 * Help rows for the members' dashboard (Ben, 22 Dec 2026: bullying help is needed for launch).
 *
 * HELD. Show a row only when the claim it names is approved. A row with no claim id is not approved and must not show.
 * The ids are filled in when the lines are registered; tests/safety/picture-help.test.tsx checks each one.
 */
export interface HelpRow {
  id: string;
  title: string;
  href: string;
  claimId: string | null;
}

export const HELP_ROWS: readonly HelpRow[] = [
  { id: "child-picture", title: "Someone is sharing a picture of your child", href: "/emergency#image-shared", claimId: null },
  { id: "bullying", title: "Cyberbullying: what to do first", href: "/guides/cyberbullying", claimId: null },
];

/** The line under "Find official help". Until its claim is approved, leave the current line as it is. */
export const OFFICIAL_HELP_LINE = {
  text: "For parents: who to contact right now, for each kind of situation.",
  claimId: null as string | null,
};
