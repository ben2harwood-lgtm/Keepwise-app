/**
 * Help for a child's picture being shared, and for bullying (Ben, 22 Dec 2026: needed for launch).
 *
 * HELD. This is emergency wording: it shows nowhere until the outside check is clean and Ben has signed every line.
 * The change that sets this to false records those approvals too; tests/safety/picture-help.test.tsx fails otherwise.
 */
export const pictureHelpHeld = (): boolean => true;

/**
 * New lines for the picture card on /emergency, in page order. Draft: emergency-pages/child-picture, version 4.
 * They must agree with the picture path in features/something-happened (when to tell the school, when to call 101).
 */
export const PICTURE_HELP = {
  TITLE: "A child's picture is being shared or threatened",
  DANGER: "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
  SELF_HARM: { ask: "Is your child talking about hurting themselves, or are you worried they might? Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep them from harm.", link: "If not, go to the help for a child at risk of self-harm first." },
  BLACKMAIL: { ask: "Is someone threatening you or your child, or pushing for money, more pictures or anything else? Don't pay, send anything or agree to meet.", link: "Go to the blackmail help now." },
  ORDINARY: { lead: "Sure there's nothing nude or sexual in the picture?", rest: "If there are threats or you suspect abuse, call the police. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now. If none of that applies, write down what happened, report it in the app and ask for it to be taken down. If other pupils are involved, talk to your child about telling the school. You can stop here, or for bullying", link: "go to the bullying help" },
  UNSURE: { lead: "Not sure what it shows?", rest: "Ask what happened, but don't ask to see it. Then follow the advice below. It's for nude or sexual pictures and videos, including fake, AI-generated or \"nudify\" ones." },
  POLICE: { lead: "Call the police", rest: "if there are threats, pressure or suspected abuse, or if an adult asked for, made or shared a nude or sexual picture of a child. Don't wait for the school. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now." },
  ADVICE: "Also call 101 for advice if a child in the picture is under 13, or if it was passed on without their agreement. You don't need to see it first.",
  YOU: { lead: "Are you the child in the picture?", rest: "If someone shared it without your permission, that isn't your fault, even if you took it or sent it to one person. You can ask the police for help. They're there to protect you." },
  /** Before the line about the school, because the person it sends parents to may be the one involved. */
  STAFF: "If someone who works at the school may be involved, don't tell the school first. Call the police now: 999 in an emergency, or 101 if it isn't one.",
  SCHOOL: { lead: "If other children are sharing it,", rest: "talk to your child about telling the school's safeguarding or child-protection lead today. Explain that the school may tell the police or social services. In Northern Ireland, the school has to get safeguarding advice about a nude or semi-nude picture. If your child agrees, tell the lead together. Don't send anyone the picture or video." },
  SAYS_NO: "If your child says no, nobody is at risk and none of the reasons above to call the police applies, ask what worries them, remind them about Childline and ask again soon. In Northern Ireland, call 101 for advice if a child has shared a nude or semi-nude picture or video, even if everyone agreed. Elsewhere, you can still call 101 for advice. If any child may be unsafe, tell the school today anyway, and explain who you're telling and why. If it can't wait, or school staff may be involved, call the police instead: 999 in an emergency, or 101 if it isn't one.",
  LIMIT: "Report Remove can't delete copies on other people's phones or in encrypted chats such as WhatsApp.",
  CHILD: "It is not your child's fault. If you're under 18, tell an adult you trust, such as a teacher. If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of. Childline (under-19s): 0800 1111.",
  /** On the harmful content card, in place of its line about the "image route", which this card no longer calls itself. */
  HARM_ROUTE: "It is not the route for sexual images of under-18s; use the picture help for that.",
  /** On the school card, in place of its line about pupils. */
  SCHOOL_CARD: { ask: "If pupils are sharing a picture of a child,", link: "go to the picture help", rest: "For other concerns involving pupils, talk to your child about telling the school's safeguarding or child-protection lead today. If any child may be unsafe, tell the lead today, even if your child doesn't agree. If it can't wait, call the police now: 999 in an emergency, or 101 if it isn't one." },
  SCHOOL_STAFF: "If someone who works at the school may be involved, don't speak to that person about it. If you suspect abuse, there are threats, a child may be unsafe, or there may be a nude or sexual picture of a child, call the police first. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now. If none of that applies, tell the head teacher, unless they may be involved. If they may be involved, follow the school's published procedure for reporting concerns about the head teacher. In Scotland, you can also contact your council's education department.",
} as const;

/**
 * The bullying card on /emergency, and the lines on other cards that would otherwise send bullying elsewhere.
 * Draft: emergency-pages/bullying, with its school line from version 4 of the picture draft. It shares one hold with the picture lines because its list entry opens that card.
 * It must agree with the bullying path in features/something-happened and with content/guides/cyberbullying.mdx.
 */
export const BULLYING_HELP = {
  TITLE: "Your child is being bullied online",
  DANGER: "If there are threats of violence, or someone is in danger now, call 999.",
  SELF_HARM: { ask: "Is your child talking about hurting themselves, or are you worried they might? Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep them from harm.", link: "If not, go to the help for a child at risk of self-harm first." },
  POLICE: { lead: "Call the police", rest: "if your child has been hurt, if there are threats, or if frightening or harassing messages keep coming. Call them too if your child is targeted because of their race, religion, disability, sexuality or being transgender, if someone is pushing them for money, pictures or a meeting, or if you suspect abuse. You don't need to collect evidence first. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now." },
  BLACKMAIL: { ask: "Is someone pushing your child for money, pictures or a meeting? Stop replying. Don't pay, send anything or agree to meet.", link: "Go to the blackmail help now." },
  YOU: "Are you the one being bullied? Tell an adult you trust, such as a teacher. If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of. You can call Childline free, any time, on 0800 1111.",
  ADULT: "If an adult is doing this, it may be abuse. Don't speak to that person about it. Call the police now: 999 in an emergency, or 101 if it isn't one.",
  CHILD: "Tell your child you're glad they told you, and that it isn't their fault. Ask what they'd like to happen. Don't promise to keep it secret. If your child may be unsafe, you'll need to tell someone who can help, even if they don't want you to.",
  SEXUAL: { ask: "Could there be a nude or sexual picture or video of anyone under 18, even a fake one? Don't open, save, screenshot, copy, download or forward it, or ask your child to show or resend it.", link: "Go to the help for that instead." },
  RECORD: "For anything else, don't reply. If you can do it without risk, write down what happened, when, on which app and the usernames involved, and keep the messages. Then report it in the app and block them. Don't put off blocking to collect evidence.",
  SCHOOL: "If other pupils are involved, talk to your child about telling the class teacher, form tutor or head of year. If any child may be unsafe, tell the school's safeguarding or child-protection lead today, even if your child says no, and explain who you're telling and why. If that lead may be involved, don't contact them. Ask the police or children's social services who to tell at school instead. If it can't wait, call the police now: 999 in an emergency, or 101 if it isn't one.",
  TALK: "Your child can talk to Childline free, any time, on 0800 1111. Adults can call the NSPCC on 0808 800 5000, 10am to 4pm, Monday to Friday.",
  GUIDE: "Cyberbullying: what to do first",
  CEOP_SCOPE: "CEOP is for online child sexual abuse and grooming. If you've already told the police or children's social services, you don't need to tell CEOP as well. For bullying on its own, use the bullying help. For a fake or hacked account on its own, use the harmful content help.",
  HARM_KINDS: "Fake accounts or harmful material. For bullying, use the bullying help.",
  SCHOOL_KINDS: "Peer-on-peer abuse or image-sharing among classmates. For bullying, use the bullying help.",
} as const;

/** Every bullying line, as it reads on the page. */
export const BULLYING_HELP_LINES: readonly string[] = Object.values(BULLYING_HELP).map((line) =>
  typeof line === "string" ? line : "ask" in line ? `${line.ask} ${line.link}` : `${line.lead} ${line.rest}`);

/** Every picture line that needs a recorded approval before the hold comes off, as it reads on the page. */
export const PICTURE_HELP_LINES: readonly string[] = Object.values(PICTURE_HELP).map((line) => {
  if (typeof line === "string") return line;
  if ("ask" in line) return "rest" in line ? `${line.ask} ${line.link}. ${line.rest}` : `${line.ask} ${line.link}`;
  return "link" in line ? `${line.lead} ${line.rest} ${line.link}.` : `${line.lead} ${line.rest}`;
});
