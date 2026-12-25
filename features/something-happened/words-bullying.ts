import type { BullyingContact, BullyingNextId, BullyingRecord, BullyingStep } from "./logic/bullying";
import type { CheckIn } from "./logic/shared";
import { APPROVED } from "./words";

/** Already on the site, word for word: /emergency, /first-hour or the cyberbullying guide. Tested like APPROVED. */
export const BULLYING_COPIED = {
  danger: "If a child is in immediate danger, call 999 now.",
  glad: "Tell your child you're glad they told you, that it isn't their fault, and that you'll sort it out together. Ask what they'd like to happen before you act, so they keep telling you things.",
  phone: "Taking their phone or games away is unlikely to solve it, and it can stop children telling adults next time.",
  dontWait: "Report blackmail, sexual pressure or suspected abuse to the police (101 when there's no immediate danger) without waiting for school.",
  dontReply: "Don't reply to the bully or share the screenshots around.",
  suicidal: "If your child is thinking about hurting themselves or ending their life and you can keep them from harm for now, stay with them and seek urgent advice today from their GP, out-of-hours service or mental health team. If you become unsure you can keep them from harm, call 999.",
} as const;

/** New wording, not yet read by Ben. */
export const BULLYING = {
  hurting: "Is your child talking about hurting themselves, or are you worried they might? Do this first.",
  secret: "Don't promise to keep it secret. If your child may be unsafe, you'll need to tell someone who can help, even if they don't want you to.",
  joined: "If your child has joined in or hit back, stay calm. They still need your help.",
  childline: "Your child can talk to Childline free, any time, on 0800 1111.",
  notThis: "Is it blackmail, an intimate image or video, or an adult who may be harming or grooming a child? Use the emergency signpost instead.",
  first: "Do this before you block anyone or anything gets deleted, because blocking can hide the messages.",
  noRetell: "Only ask your child to show you messages if they want to. They can tell you instead.",
  crime: "Some bullying is a crime, even when a child does it. If you're not sure, choose the first answer.",
  police: "If there are threats of violence, or someone is in danger now, call 999. Otherwise call the police on 101. You don't need to write it down first. Don't delete anything.",
  /** The emergency page's own bullying card, word for word (lib/safety/picture-help.ts). Change them together. */
  dontPay: "Is someone pushing your child for money, or for nude or sexual pictures? Don't pay or send anything.",
  notCrime: "Upsetting messages, but nothing on this list? Report them in the app, and talk to your child about telling the school. If they keep coming, call the police on 101 for advice.",
  adult: "If an adult is doing this, it may be abuse. Don't speak to that person about it. Call the police on 101, or 999 if a child is in danger. You can also call your local children's social services. In Northern Ireland, that's the Gateway team.",
  nspcc: "Not sure what to do? Adults can call the NSPCC on 0808 800 5000, Monday to Friday, 10am to 4pm.",
  app: "Do these with your child, in this order.",
  appHelp: "If the app says no or doesn't answer, Report Harmful Content has advice on what to do next. It may look at the app's decision, but it might not reply. If your child is under 13, fill in its form for them.",
  /** The emergency page's own bullying line, word for word (child-picture draft v4, N10). Change them together. */
  who: "If other pupils are involved, talk to your child about telling the class teacher, form tutor or head of year. If any child may be unsafe, tell the school's safeguarding or child-protection lead or the police now, even if your child says no. If you can't speak to the school straight away, call the police on 101.",
  lead: "If you've told the police, ask for the safeguarding or child-protection lead today instead of the class teacher. Take what you've written down.",
  staff: "If someone who works at the school is involved, don't speak to that person about it. If it may be abuse, or your child may be unsafe, call the police on 101 first, or 999 if a child is in danger. Otherwise tell the head teacher. If it's the head teacher, tell the chair of governors, the council or the police.",
  ask: "Ask what the school will do, who your child can go to during the day, and which day you'll look at it again together.",
  family: "Leave talking to the other child or their family to the school.",
  childSaysNo: "If they say no and nobody is at risk, ask what worries them, remind them about Childline and ask again soon.",
  holiday: "If any child may be unsafe and the school is closed, don't wait. Call the police on 101. If nobody is at risk, email now and use the first day the school opens.",
  ourDate: "The school hasn't given a day, so we've suggested a week after you told them. Ask the school for its own day.",
  answer: "Ask when you'll get an answer. If the school answers but wants to see how things go, put the next day you agree here instead.",
  private: "A private school follows its own complaints process. The council, government and ombudsman steps on this page may not apply. Ask the school for a copy of its process.",
  notSchool: "Keep reporting new messages in the app, and write each one down. If it keeps happening, tell the police on 101, because repeated harassment can be a crime. You can still tell your child's school, so an adult there can look out for them.",
  parent: "It's hard to watch your child go through this. You can talk to someone too. Hours can be shorter around holidays.",
} as const;

export const TALK_WORDS: Record<BullyingRecord["talk"][number], string> = {
  listened: "I've listened, and told them it isn't their fault.",
  together: "I've told them what I'll do next, and why.",
};
export const APP_WORDS: Record<BullyingRecord["app"][number], string> = {
  reply: "They know not to reply.",
  report: "We've reported the messages, posts or accounts in the app, or there's nothing to report.",
  block: "We've blocked the people involved, or decided not to for now.",
};
export const KEEP_WORDS: Record<BullyingRecord["keep"][number], string> = {
  written: "Write down what happened, when, on which app or game, and the usernames involved.",
  messages: APPROVED.keepMessages,
};
export const CRIME_WORDS = {
  yes: "Yes, or I'm not sure",
  no: "No, none of these",
} as const;
export const CRIMES = [
  "Threats to hurt someone, or any violence",
  "Frightening messages that keep coming",
  "Abuse because of their race, religion, disability, sexuality or being transgender",
  "Pressure to pay, to send pictures or to do something they don't want to",
] as const;
export const SCHOOL_WORDS = { yes: "Yes, or I'm not sure", no: "No" } as const;
export const STOPPED_WORDS = { none: "It's too soon to say", yes: "Yes, it's stopped", no: "No, it's still happening" } as const;
export const FOUR_NATION_WORDS: Record<NonNullable<BullyingRecord["nation"]>, string> = {
  england: "England", wales: "Wales", scotland: "Scotland", ni: "Northern Ireland",
};

type ByNation = Record<NonNullable<BullyingRecord["nation"]>, string>;
/** What the school can be expected to do. */
export const SCHOOL_DUTY: ByNation = {
  england: "Every state school must have a behaviour policy that covers bullying. Its head teacher can also act on bullying that happens outside school. Ask for the policy.",
  wales: "Welsh Government guidance says schools should act when online bullying affects a child's wellbeing, even outside school hours. Ask for the anti-bullying policy.",
  scotland: "Ask for the school's anti-bullying policy, and ask the school to record what has happened.",
  ni: "Every school funded by the government must have an anti-bullying policy. It may not be able to act on everything that happens online outside school, so ask for the policy and what it can do.",
};
export const COMPLAIN: ByNation = {
  england: "Ask for another meeting, or make a formal complaint. Every school in England must have a complaints procedure. Ask for a copy and follow it. If a child has been exposed to harm, you can complain to the Department for Education without finishing the school's procedure first.",
  wales: "Ask for another meeting, or write to the headteacher to make a formal complaint. If that doesn't settle it, write to the chair of governors.",
  scotland: "Ask to meet the head teacher, or make a formal complaint. For a council school, the council should usually answer within 5 working days, or 20 if it needs to investigate.",
  ni: "Ask to meet the principal. If that doesn't settle it, write to the chair of the Board of Governors.",
};
export const FURTHER: Record<keyof ByNation, { text: string; link: string; url: string }> = {
  england: {
    text: "If you've finished the school's complaints procedure and it wasn't followed properly, you can complain to the Department for Education.",
    link: "GOV.UK: complain about a school", url: "https://www.gov.uk/complain-about-school",
  },
  wales: {
    text: "If you've finished the school's complaints procedure, you can ask your local council to look at how the school handled your complaint. It can't usually change the decision itself.",
    link: "Welsh Government: school complaints", url: "https://www.gov.wales/school-complaints-procedures-guidance-html",
  },
  scotland: {
    text: "If the council has given its final answer, you can go to the Scottish Public Services Ombudsman for free. It doesn't usually look at something you've known about for more than 12 months.",
    link: "Scottish Public Services Ombudsman", url: "https://www.spso.org.uk/",
  },
  ni: {
    text: "If the school has given its final answer, you can go to the Northern Ireland Public Services Ombudsman. Do it within 6 months of that answer. Call free on 0800 34 34 24.",
    link: "Northern Ireland Public Services Ombudsman", url: "https://nipso.org.uk/",
  },
};
export const PARENT_LINE: ByNation = {
  england: "Family Lives is free on 0808 800 2222, Monday to Friday 9am to 9pm, and weekends 10am to 3pm.",
  wales: "Family Lives is free on 0808 800 2222, Monday to Friday 9am to 9pm, and weekends 10am to 3pm.",
  scotland: "Children First is free on 08000 28 22 33, Monday to Friday 9am to 9pm, and weekends 9am to noon.",
  ni: "Parentline NI is free on 0808 802 0400, Monday to Thursday 9am to 9pm, Friday 9am to 5pm, and Saturday 9am to 1pm.",
};

export const BULLYING_STEP_WORDS: Record<BullyingStep, { title: string; done: string }> = {
  listen: { title: "Listen first", done: "Marked complete by you" },
  keep: { title: "Keep what you'll need", done: "Marked complete by you" },
  crime: { title: "Check whether to tell the police", done: "Marked complete by you" },
  app: { title: "Stop it reaching them", done: "Marked complete by you" },
  school: { title: "Tell the school, and follow it up", done: "Marked complete by you" },
  after: { title: "Look after your child", done: "Marked complete by you" },
};

export const BULLYING_NEXT: Record<BullyingNextId, { title: string; text: string }> = {
  listen: { title: "Listen first", text: "Ten calm minutes now makes everything after this easier." },
  keep: { title: "Keep what you'll need", text: "Do this before anything is blocked or deleted." },
  crime: { title: "Check whether to tell the police", text: "One question. Most bullying doesn't need the police, but some does." },
  police: { title: "Tell the police", text: "Do this now. Don't wait for the school." },
  app: { title: "Stop it reaching them", text: "Report it in the app, then block." },
  "school-who": { title: "Is anyone from school involved?", text: "Your answer sets the next steps." },
  school: { title: "Talk to your child about telling the school", text: "If they say no and nobody is at risk, ask again soon. If any child may be unsafe, tell the school or the police now. Step 5 shows what to say." },
  "wait-school": { title: "Give the school until this day", text: "If anything new happens before then, write it down and tell the school straight away. If there are threats or violence, or you're worried about abuse, don't wait for the school. Go back to step 2." },
  "review-school": { title: "Go back to the school", text: "It's time to ask what's been done. Then say in step 5 whether it's stopped, or put in the next day you agree." },
  complain: { title: "Ask the school to look again", text: "It's still happening, so you can ask for another meeting or make a formal complaint. If there are threats or violence, or you're worried about abuse, go back to step 2." },
  "ask-answer": { title: "Ask when you'll get an answer", text: "Put the day in step 5 and it will show here." },
  "wait-answer": { title: "Wait for the school's answer", text: "The school should answer by this day. If there are threats or violence, or you're worried about abuse, don't wait. Go back to step 2." },
  "chase-answer": { title: "Chase the school's answer", text: "The day below has passed. Ask for the answer, or for a new day, and put it in step 5." },
  further: { title: "Take it further", text: "The school has given its final answer. Step 5 shows where to go next." },
  "wait-further": { title: "Wait to hear back", text: "They will contact you about your complaint. Tell the school straight away about anything new. If there are threats or violence, or you're worried about abuse, don't wait. Go back to step 2." },
  "review-home": { title: "Ask whether it's stopped", text: "Ask your child, then say what you find in step 5." },
  "still-going": { title: "Keep reporting it", text: "Step 5 shows what else you can do. If there are threats or violence, or you're worried about abuse, go back to step 2." },
  "check-in": { title: "Check in with your child", text: "See step 6 for what to say." },
  finished: { title: "Nothing left to do", text: "Every step is marked complete by you. If it starts again, come back and change your answer in step 5. If it gets worse, or there are threats, violence or anything that worries you about abuse, go back to step 2 and check your answer there." },
};

export const BULLYING_CONTACT_WORDS: Record<BullyingContact, { save: string; saved: string }> = {
  police: { save: "I've told the police", saved: "Told the police" },
  school: { save: "I've told the school", saved: "Told the school" },
  complaint: { save: "I've asked them to look again", saved: "Asked the school to look again" },
  further: { save: "I've taken it further", saved: "Took it further" },
};

export const BULLYING_CHECK_INS: Record<CheckIn, string> = {
  today: "Do something ordinary together that they enjoy. It doesn't have to be about this.",
  week: "Ask how it's been, online and in person, and whether anything new has happened.",
  month: "Ask again, even if it seems to have stopped. Ask how school and friendships feel now.",
};

export const BULLYING_SOURCES = [
  ["NSPCC: dealing with bullying", "https://www.nspcc.org.uk/advice-for-families/dealing-with-bullying/"],
  ["Childline: online bullying", "https://www.childline.org.uk/info-advice/bullying-abuse-safety/types-bullying/bullying-cyberbullying/"],
  ["GOV.UK: bullying at school", "https://www.gov.uk/bullying-at-school"],
  ["GOV.UK: complain about a school", "https://www.gov.uk/complain-about-school"],
  ["Welsh Government: advice for parents and carers on bullying", "https://www.gov.wales/node/80095"],
  ["respectme (Scotland): parents raising a concern", "https://respectme.org.uk/parents-raising-concern"],
  ["Department of Education (Northern Ireland): addressing bullying in schools", "https://www.education-ni.gov.uk/articles/addressing-bullying-schools"],
  ["Report Harmful Content", "https://reportharmfulcontent.com/"],
] as const;
