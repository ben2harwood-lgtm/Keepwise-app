/**
 * Help for a child's picture being shared, and for bullying (Ben, 22 Dec 2026: needed for launch).
 *
 * HELD. This is emergency wording: it shows nowhere until the outside check is clean and Ben has signed every line.
 * The change that sets this to false records those approvals too; tests/safety/picture-help.test.tsx fails otherwise.
 */
export const pictureHelpHeld = (): boolean => true;

/**
 * New lines for the image card on /emergency. Drafts: emergency-pages/child-picture, version 3,
 * with its first police sentence replaced by line N14 of emergency-pages/bullying.
 * They must agree with the picture path in features/something-happened (when to tell the school, when to call 101).
 */
export const PICTURE_HELP = {
  SCHOOL: { lead: "If other children are sharing it,", rest: "talk to your child first. If they agree, tell the school's safeguarding or child-protection lead today. If they aren't safe, you may need to tell the school even if they say no. Don't send anyone the picture or video." },
  POLICE: { lead: "Call the police on 101 now", rest: "if there are threats or pressure, or an adult is involved. Call them too if the picture is nude or sexual, or you're not sure, and your child is under 13 or it was passed on without their agreement. You don't need to look at the picture to find out. Don't wait for the school. If anyone is in immediate danger or someone is threatening violence, call 999 now." },
  LIMIT: "Report Remove can't delete copies on other people's phones or in encrypted chats such as WhatsApp.",
  CHILD: "It is not your child's fault. If you're under 18, tell a trusted adult. Childline (under-19s): 0800 1111.",
  ORDINARY: { lead: "Not a nude or sexual picture?", rest: "Write down what happened, then report it in the app. Talk to your child before you tell the school. See", link: "what to do first about cyberbullying" },
} as const;

/**
 * The bullying card on /emergency, and the lines on other cards that would otherwise send bullying elsewhere.
 * Draft: emergency-pages/bullying. It shares one hold with the picture lines because its list entry opens that card.
 * It must agree with the bullying path in features/something-happened and with content/guides/cyberbullying.mdx.
 */
export const BULLYING_HELP = {
  TITLE: "Your child is being bullied online",
  PICTURE_ENTRY: "Someone is sharing a picture of your child",
  DANGER: "If there are threats of violence, or someone is in danger now, call 999.",
  SELF_HARM: { ask: "Is your child talking about hurting themselves, or are you worried they might?", link: "Go to the help for a child at risk of self-harm first." },
  POLICE: { lead: "Call the police on 101", rest: "if your child has been hurt, if there are other threats, if frightening messages keep coming, or if your child is targeted because of their race, religion, disability, sexuality or being transgender." },
  BLACKMAIL: { ask: "Is someone pushing your child for money, or for nude or sexual pictures? Don't pay or send anything.", link: "Go to the blackmail help at the top of this page now." },
  ADULT: "If an adult is doing this, it may be abuse. Don't speak to that person about it. Call the police on 101.",
  CHILD: "Tell your child you're glad they told you, and that it isn't their fault. Ask what they'd like to happen. Don't promise to keep it secret. If they aren't safe, you may need to tell someone even if they don't want you to.",
  SEXUAL: { ask: "Is there a nude or sexual picture or video of anyone under 18? Don't save, screenshot, copy, download or forward it, or ask your child to resend it.", link: "Go to the help for that instead." },
  RECORD: "For anything else, write down what happened, when, on which app and the usernames involved before you block anyone. Don't reply, and don't delete the messages. Then report it in the app and block them.",
  SCHOOL: "If other pupils are involved, talk to the class teacher, form tutor or head of year. If you think your child isn't safe, ask for the school's safeguarding or child-protection lead today.",
  TALK: "Your child can talk to Childline free, any time, on 0800 1111. Adults can call the NSPCC on 0808 800 5000, 10am to 4pm, Monday to Friday.",
  GUIDE: "Cyberbullying: what to do first",
  CEOP_SCOPE: "CEOP is for online child sexual abuse and grooming, not bullying, fake accounts or hacking. For bullying, use the bullying card above. For the others, use the harmful content card below.",
  HARM_KINDS: "Fake accounts or harmful material. For bullying, use the bullying card above.",
  SCHOOL_KINDS: "Peer-on-peer abuse or image-sharing among classmates. For bullying, use the bullying card above.",
} as const;

/** Every bullying line, as it reads on the page. */
export const BULLYING_HELP_LINES: readonly string[] = Object.values(BULLYING_HELP).map((line) =>
  typeof line === "string" ? line : "ask" in line ? `${line.ask} ${line.link}` : `${line.lead} ${line.rest}`);

/** Every picture line that needs a recorded approval before the hold comes off. */
export const PICTURE_HELP_LINES: readonly string[] = [
  `${PICTURE_HELP.SCHOOL.lead} ${PICTURE_HELP.SCHOOL.rest}`,
  `${PICTURE_HELP.POLICE.lead} ${PICTURE_HELP.POLICE.rest}`,
  PICTURE_HELP.LIMIT,
  PICTURE_HELP.CHILD,
  `${PICTURE_HELP.ORDINARY.lead} ${PICTURE_HELP.ORDINARY.rest} ${PICTURE_HELP.ORDINARY.link}.`,
];
