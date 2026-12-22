import type { BullyingContact, BullyingNextId, BullyingRecord, BullyingStep } from "./logic/bullying";
import type { CheckIn } from "./logic/shared";
import { APPROVED } from "./words";

/** Already on the site, word for word: /emergency, /first-hour or the cyberbullying guide. Tested like APPROVED. */
export const BULLYING_COPIED = {
  glad: "Tell your child you're glad they told you, that it isn't their fault, and that you'll sort it out together. Ask what they'd like to happen before you act, so they keep telling you things.",
  phone: "Taking their phone or games away is unlikely to solve it, and it can stop children telling adults next time.",
  dontWait: "Report blackmail, sexual pressure or suspected abuse to the police (101 when there's no immediate danger) without waiting for school.",
  dontReply: "Don't reply to the bully or share the screenshots around.",
  suicidal: "If your child is thinking about hurting themselves or ending their life and you can keep them from harm for now, stay with them and seek urgent advice today from their GP, out-of-hours service or mental health team. If you become unsure you can keep them from harm, call 999.",
} as const;

/** New wording, not yet read by Ben. */
export const BULLYING = {
  childline: "Your child can talk to Childline free, any time, on 0800 1111.",
  notThis: "Is it blackmail, or an intimate image or video? Use the emergency signpost instead.",
  first: "Do this before you block anyone or anything gets deleted, because blocking can hide the messages.",
  noRetell: "Only ask your child to show you messages if they want to. They can tell you instead.",
  crime: "Some bullying is a crime, even when a child does it. If you're not sure, choose the first answer.",
  police: "Call the police on 101 and tell them what you've written down. Call 999 if someone is in danger.",
  app: "Do these with your child, in this order.",
  appHelp: "If the app says no or doesn't answer, Report Harmful Content can advise you. It can sometimes review the app's decision. If your child is under 13, fill in its form for them.",
  who: "Start with the class teacher, form tutor or head of year. Take what you've written down.",
  ask: "Ask what the school will do, who your child can go to during the day, and which day you'll look at it again together.",
  family: "Leave talking to the other child or their family to the school. It can make things worse if you do it.",
  holiday: "If the school is closed, email now and use the first day it opens.",
  ourDate: "The school hasn't given a day, so we've suggested a week after you told them. Ask the school for its own day.",
  answer: "Ask when you'll get an answer. If the school answers but wants to see how things go, put the next day you agree here instead.",
  private: "A private school follows its own complaints process, and the steps above may not apply. Ask for a copy.",
  notSchool: "Keep reporting new messages in the app, and write each one down. If it keeps happening, tell the police on 101, because repeated harassment can be a crime. You can still tell your child's school, so an adult there can look out for them.",
  parent: "It's hard to watch your child go through this. You can talk to someone too.",
} as const;

export const TALK_WORDS: Record<BullyingRecord["talk"][number], string> = {
  listened: "I've listened, and told them it isn't their fault.",
  together: "We've agreed what happens next, so nothing I do will be a surprise.",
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
  "Messages that keep coming and are frightening or upsetting them",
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
  england: "Every state school must have a behaviour policy that includes how it prevents bullying. Its head teacher can also act on bullying that happens outside school. Ask for the policy.",
  wales: "Welsh Government guidance says schools should act when online bullying affects a child's wellbeing, even outside school hours. Ask for the anti-bullying policy.",
  scotland: "Ask for the school's anti-bullying policy, and ask the school to record what has happened.",
  ni: "Every school must have an anti-bullying policy. It may not be able to act on everything that happens online outside school, so ask for the policy and what it can do.",
};
export const COMPLAIN: ByNation = {
  england: "Ask for another meeting, or make a formal complaint. Every school in England must have a complaints procedure. Ask for a copy and follow it.",
  wales: "Ask for another meeting, or write to the headteacher to make a formal complaint. If that doesn't settle it, write to the chair of governors.",
  scotland: "Ask to meet the head teacher, or make a formal complaint. For a council school, the council should usually answer within 5 working days, or 20 if it needs to investigate.",
  ni: "Ask to meet the principal. If that doesn't settle it, write to the chair of the Board of Governors.",
};
export const FURTHER: Record<keyof ByNation, { text: string; link: string; url: string }> = {
  england: {
    text: "If you've finished the school's complaints procedure and it wasn't followed properly, you can complain to the Department for Education. You don't need to finish it first if a child has been exposed to harm.",
    link: "GOV.UK: complain about a school", url: "https://www.gov.uk/complain-about-school",
  },
  wales: {
    text: "If you've finished the school's complaints procedure, you can ask your local council to look at how the school handled your complaint. It can't usually change the decision itself.",
    link: "Welsh Government: school complaints", url: "https://www.gov.wales/school-complaints-procedures-guidance-html",
  },
  scotland: {
    text: "If the council has given its final answer, you can go to the Scottish Public Services Ombudsman for free.",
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
  police: { title: "Tell the police", text: "Do this today." },
  app: { title: "Stop it reaching them", text: "Report it in the app, then block." },
  "school-who": { title: "Is anyone from school involved?", text: "Your answer sets the next steps." },
  school: { title: "Tell the school", text: "Ask which day you'll look at it again together." },
  "wait-school": { title: "Give the school until this day", text: "If anything new happens before then, write it down and tell the school straight away." },
  "review-school": { title: "Go back to the school", text: "It's time to ask what's been done. Then say in step 5 whether it's stopped, or put in the next day you agree." },
  complain: { title: "Ask the school to look again", text: "It's still happening, so you can ask for another meeting or make a formal complaint." },
  "ask-answer": { title: "Ask when you'll get an answer", text: "Put the day in step 5 and it will show here." },
  "wait-answer": { title: "Wait for the school's answer", text: "The school should answer by this day." },
  "chase-answer": { title: "Chase the school's answer", text: "The day below has passed. Ask for the answer, or for a new day, and put it in step 5." },
  further: { title: "Take it further", text: "The school has given its final answer. Step 5 shows where to go next." },
  "wait-further": { title: "Wait to hear back", text: "They will contact you about your complaint. Tell the school straight away about anything new." },
  "review-home": { title: "Ask whether it's stopped", text: "Ask your child, then say what you find in step 5." },
  "still-going": { title: "Keep reporting it", text: "Step 5 shows what else you can do." },
  "check-in": { title: "Check in with your child", text: "See step 6 for what to say." },
  finished: { title: "Nothing left to do", text: "Every step is marked complete by you. If it starts again, come back and change your answer in step 5." },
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
