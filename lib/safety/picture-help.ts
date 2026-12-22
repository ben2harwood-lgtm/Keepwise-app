/**
 * Help for a child's picture being shared, and for bullying (Ben, 22 Dec 2026: needed for launch).
 *
 * HELD. This is emergency wording: it shows nowhere until the outside check is clean and Ben has signed every line.
 * The change that sets this to false records those approvals too; tests/safety/picture-help.test.tsx fails otherwise.
 */
export const pictureHelpHeld = (): boolean => true;

/**
 * New lines for the image card on /emergency. Drafts: emergency-pages/child-picture, version 3.
 * They must agree with the picture path in features/something-happened (when to tell the school, when to call 101).
 */
export const PICTURE_HELP = {
  SCHOOL: { lead: "If other children are sharing it,", rest: "talk to your child first. If they agree, tell the school's safeguarding or child-protection lead today. If they aren't safe, you may need to tell the school even if they say no. Don't send anyone the picture or video." },
  POLICE: { lead: "Call the police on 101 now", rest: "if there are threats or pressure, an adult is involved, your child is under 13, or it was passed on without your child's agreement. Don't wait for the school. If anyone is in immediate danger or someone is threatening violence, call 999 now." },
  LIMIT: "Report Remove can't delete copies on other people's phones or in encrypted chats such as WhatsApp.",
  CHILD: "It is not your child's fault. If you're under 18, tell a trusted adult. Childline (under-19s): 0800 1111.",
  ORDINARY: { lead: "Not a nude or sexual picture?", rest: "Write down what happened, then report it in the app. Talk to your child before you tell the school. See", link: "what to do first about cyberbullying" },
} as const;

/** Every line above that needs a recorded approval before the hold comes off. */
export const PICTURE_HELP_LINES: readonly string[] = [
  `${PICTURE_HELP.SCHOOL.lead} ${PICTURE_HELP.SCHOOL.rest}`,
  `${PICTURE_HELP.POLICE.lead} ${PICTURE_HELP.POLICE.rest}`,
  PICTURE_HELP.LIMIT,
  PICTURE_HELP.CHILD,
  `${PICTURE_HELP.ORDINARY.lead} ${PICTURE_HELP.ORDINARY.rest} ${PICTURE_HELP.ORDINARY.link}.`,
];
