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
  SELF_HARM: { ask: "Is your child talking about hurting themselves, or are you worried they might?", link: "Go to the help for a child at risk of self-harm first." },
  BLACKMAIL: { ask: "Is someone threatening to share it, or asking for money or more pictures? Don't pay or send anything.", link: "Go to the blackmail help at the top of this page now." },
  ORDINARY: { lead: "Know it isn't a nude or sexual picture?", rest: "Write down what happened, then report it in the app. Talk to your child before you tell the school. If there are threats or bullying,", link: "go to the bullying help below" },
  UNSURE: { lead: "Not sure what it shows?", rest: "Ask what happened, but don't ask to see it. Then follow the advice below. It's for nude or sexual pictures and videos, including fake, AI-generated or \"nudify\" ones." },
  POLICE: { lead: "Call the police on 101 now", rest: "if there are threats, pressure or suspected abuse, or if an adult asked for, made or shared a nude or sexual picture of a child. Don't wait for the school." },
  ADVICE: "Also call 101 for advice if a child in the picture is under 13, or if it was passed on without their agreement. You don't need to see it first.",
  YOU: { lead: "Are you the child in the picture?", rest: "If someone shared it without your permission, that isn't your fault, even if you took it or sent it to one person. You can ask the police for help. They're there to protect you." },
  SCHOOL: { lead: "If other children are sharing it,", rest: "talk to your child about telling the school's safeguarding or child-protection lead today. Explain that the school may tell the police. In Northern Ireland, expect it to. If your child agrees, tell the lead together. Don't send anyone the picture or video." },
  SAYS_NO: "If your child says no and nobody is at risk, you can still call 101 for advice. Ask what worries them, remind them about Childline and ask again soon. If any child may be unsafe, tell the school or the police now, even if your child says no. If you can't speak to the school straight away, call the police on 101. Explain who you're telling and why.",
  LIMIT: "Report Remove can't delete copies on other people's phones or in encrypted chats such as WhatsApp.",
  CHILD: "It is not your child's fault. If you're under 18, tell a trusted adult. Childline (under-19s): 0800 1111.",
  /** On the harmful content card, in place of its line about the "image route", which this card no longer calls itself. */
  HARM_ROUTE: "It is not the route for sexual images of under-18s; use the picture help above for that.",
  /** On the school card, in place of its line about pupils. */
  SCHOOL_CARD: { ask: "If pupils are sharing a picture of a child,", link: "go to the picture help above", rest: "For other concerns involving pupils, talk to your child about telling the school's safeguarding or child-protection lead today. If any child may be unsafe, tell the lead or the police now, even if your child doesn't agree. If you can't speak to the lead straight away, call the police on 101." },
} as const;

/**
 * The bullying card on /emergency, and the lines on other cards that would otherwise send bullying elsewhere.
 * Draft: emergency-pages/bullying, with its school line from version 4 of the picture draft. It shares one hold with the picture lines because its list entry opens that card.
 * It must agree with the bullying path in features/something-happened and with content/guides/cyberbullying.mdx.
 */
export const BULLYING_HELP = {
  TITLE: "Your child is being bullied online",
  DANGER: "If there are threats of violence, or someone is in danger now, call 999.",
  SELF_HARM: { ask: "Is your child talking about hurting themselves, or are you worried they might?", link: "Go to the help for a child at risk of self-harm first." },
  POLICE: { lead: "Call the police on 101", rest: "if your child has been hurt, if there are other threats, if frightening messages keep coming, or if your child is targeted because of their race, religion, disability, sexuality or being transgender." },
  BLACKMAIL: { ask: "Is someone pushing your child for money, or for nude or sexual pictures? Don't pay or send anything.", link: "Go to the blackmail help at the top of this page now." },
  ADULT: "If an adult is doing this, it may be abuse. Don't speak to that person about it. Call the police on 101.",
  CHILD: "Tell your child you're glad they told you, and that it isn't their fault. Ask what they'd like to happen. Don't promise to keep it secret. If your child may be unsafe, you'll need to tell someone who can help, even if they don't want you to.",
  SEXUAL: { ask: "Is there a nude or sexual picture or video of anyone under 18? Don't save, screenshot, copy, download or forward it, or ask your child to resend it.", link: "Go to the help for that instead." },
  RECORD: "For anything else, write down what happened, when, on which app and the usernames involved before you block anyone. Don't reply, and don't delete the messages. Then report it in the app and block them.",
  SCHOOL: "If other pupils are involved, talk to your child about telling the class teacher, form tutor or head of year. If any child may be unsafe, tell the school's safeguarding or child-protection lead or the police now, even if your child says no. If you can't speak to the school straight away, call the police on 101.",
  TALK: "Your child can talk to Childline free, any time, on 0800 1111. Adults can call the NSPCC on 0808 800 5000, 10am to 4pm, Monday to Friday.",
  GUIDE: "Cyberbullying: what to do first",
  CEOP_SCOPE: "CEOP is for online child sexual abuse and grooming, not bullying, fake accounts or hacking. For bullying, use the bullying card above. For the others, use the harmful content card below.",
  HARM_KINDS: "Fake accounts or harmful material. For bullying, use the bullying card above.",
  SCHOOL_KINDS: "Peer-on-peer abuse or image-sharing among classmates. For bullying, use the bullying card above.",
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
