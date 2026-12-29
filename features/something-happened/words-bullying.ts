import type { BullyingContact, BullyingNextId, BullyingRecord, BullyingStep } from "./logic/bullying";
import type { CheckIn } from "./logic/shared";
import { APPROVED } from "./words";
import { WORSE } from "./words-shared";

/** Already on the site, word for word: /emergency, /first-hour or the cyberbullying guide. Tested like APPROVED. */
export const BULLYING_COPIED = {
  glad: "Tell your child you're glad they told you, that it isn't their fault, and that you'll sort it out together. Ask what they'd like to happen before you act, so they keep telling you things.",
  phone: "Taking their phone or games away is unlikely to solve it, and it can stop children telling adults next time.",
  dontReply: "Don't reply to the bully or share the screenshots around.",
  messages: "For ordinary bullying messages, you can screenshot text if the whole screen is free of nude or sexual pictures, videos, thumbnails and previews. If you're unsure, write down the details instead.",
  suicidal: "If safe, stay with the child until help takes over. Alone? Ask someone safe to stay. If you're worried about self-harm but safe for now, get urgent help now from a GP, out-of-hours team or the services below. Calls and visits may show on this device.",
} as const;

/** New wording, not yet read by Ben. */
export const BULLYING = {
  hurting: "Is your child talking about hurting themselves, or are you worried they might? Do this first.",
  secret: "Don't promise to keep it secret. If your child may be unsafe, you'll need to tell someone who can help, even if they don't want you to.",
  joined: "If your child has joined in or hit back, stay calm. They still need your help.",
  childline: "Your child can talk to Childline free, any time, on 0800 1111.",
  first: "If you can do it without risk, do this before you block anyone, because blocking can hide the messages. Don't put off blocking to collect evidence.",
  noRetell: "Only ask your child to show you other messages if they want to. They can tell you instead.",
  crime: "Some bullying is a crime, even when a child does it.",
  nspcc: "Not sure what to do? Adults can call the NSPCC on 0808 800 5000, Monday to Friday, 10am to 4pm.",
  app: "Do these with your child, in this order.",
  sexual: "Is there a nude or sexual picture or video of anyone under 18? Don't open it. Go back and choose “A child's picture is being shared or threatened”.",
  grooming: "Worried an adult is grooming a child?",
  help: "See emergency help.",
  writeFirst: "If you need to call the police, do that first. If it's safe, write down what happened before you report it in the app. Step 3 shows how.",
  police: "If the police are looking into it, ask them before you ask for anything to be removed.",
  comingBack: "If frightening or harassing messages keep coming, you don't need to finish this first. If it isn't an emergency, call 101 now.",
  teacher: "For everyday bullying, that's usually the class teacher, form tutor or head of year.",
  further: "Keep your reference. Ask when to expect an answer, and follow up if you haven't heard.",
  ask: "Ask what the school will do, who your child can go to during the day, and which day you'll look at it again together.",
  family: "Leave talking to the other child or their family to the school.",
  childSaysNo: "If they say no and nobody is at risk, ask what worries them, remind them about Childline and ask again soon.",
  ourDate: "The school hasn't given a day, so we've suggested a week after you told them. Ask the school for its own day.",
  involved: "If the head teacher, the principal or anyone else you'd complain to may be involved, don't contact them about it. Follow the school's own procedure for a complaint about that person. If a child may be unsafe, ask the police or children's social services who to tell.",
  answer: "Ask when you'll get an answer. If the school answers but wants to see how things go, put the next day you agree here instead.",
  private: "Is it a private school? Follow its own complaints procedure, and ask for a copy. The council, government and ombudsman steps on this page may not apply.",
  notSchool: "Keep reporting new messages in the app, and write each one down. If they keep coming and it isn't an emergency, call 101 for advice. You can still tell your child's school, so an adult there can look out for them.",
  parent: "It's hard to watch your child go through this. You can talk to someone too.",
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
  messages: BULLYING_COPIED.messages,
};
export const CRIME_WORDS = {
  yes: "Yes, or I'm not sure",
  no: "No, none of these",
} as const;
export const SCHOOL_WORDS = { yes: "Yes, or I'm not sure", no: "No" } as const;
export const STOPPED_WORDS = { none: "It's too soon to say", yes: "Yes, it's stopped", no: "No, it's still happening" } as const;
export const ENDED_WORDS = { none: "Not yet", resolved: "Yes, it's been dealt with", left: "No, but I don't want to take it further for now" } as const;
export const FOUR_NATION_WORDS: Record<NonNullable<BullyingRecord["nation"]>, string> = {
  england: "England", wales: "Wales", scotland: "Scotland", ni: "Northern Ireland",
};

type ByNation = Record<NonNullable<BullyingRecord["nation"]>, string>;
/** What the school can be expected to do. */
export const SCHOOL_DUTY: ByNation = {
  england: "Every state school must have a behaviour policy that covers bullying. Its head teacher can also act on bullying that happens outside school. Ask for the policy.",
  wales: "Welsh Government guidance says schools should act when online bullying affects a child's wellbeing, even outside school hours. Ask for the anti-bullying policy. Check the school's complaint time limits now too, because some are short.",
  scotland: "Ask for the school's anti-bullying policy, and ask the school to record what has happened.",
  ni: "Every school funded by the government must have an anti-bullying policy. It may not be able to act on everything that happens online outside school, so ask for the policy and what it can do.",
};
export const COMPLAIN: ByNation = {
  england: "Ask for another meeting, or make a formal complaint. Every school in England must have a complaints procedure. Ask for a copy and follow it. If a child at a state school has been exposed to harm, you can complain to the Department for Education before finishing the school's procedure.",
  wales: "Ask for another meeting, or write to the headteacher to make a formal complaint. If that doesn't settle it, write to the chair of governors. Check the school's time limits now, because some are short. The Welsh Government's model gives 10 school days to raise a concern, and 5 to take each answer further. If you're late, ask anyway.",
  scotland: "Ask to meet the head teacher, or make a formal complaint. For a council school, the council should usually answer within 5 working days, or 20 if it needs to investigate. Normally you have 6 months to complain.",
  ni: "Ask to meet the principal. If that doesn't settle it, follow the school's complaints procedure. Usually you write to the principal first, then to the chair of the Board of Governors if you're still unhappy.",
};
export const FURTHER: Record<keyof ByNation, { text: string; link: string; url: string }> = {
  england: {
    text: "If you've finished the school's complaints procedure and it wasn't followed properly, you can complain to the Department for Education. You can also complain if the school won't let you finish it. For an academy, the Department should normally get your complaint within 12 months of the decision or the academy's last action.",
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
    link: "Northern Ireland Public Services Ombudsman", url: "https://www.nipso.org.uk/make-complaint/how-make-complaint",
  },
};
export const PARENT_LINE: ByNation = {
  england: "Coram Family Lives is free on 0808 800 2222, normally Monday to Friday 9am to 9pm, and weekends 10am to 3pm. It closes on bank holidays, and the hours are different over Christmas and New Year, so check coramfamilylives.org.uk.",
  wales: "Coram Family Lives is free on 0808 800 2222, normally Monday to Friday 9am to 9pm, and weekends 10am to 3pm. It closes on bank holidays, and the hours are different over Christmas and New Year, so check coramfamilylives.org.uk.",
  scotland: "Children First is free on 08000 28 22 33, normally Monday to Friday 9am to 9pm, and weekends 9am to noon. The hours are different over Christmas and New Year, so check childrenfirst.org.uk.",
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
  listen: { title: "Listen first", text: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. Stay with your child. If it isn't an emergency, take a few minutes to listen." },
  keep: { title: "Keep what you'll need", text: "Do this before blocking anyone, if you can do it without risk." },
  crime: { title: "Check whether to tell the police", text: "One question. Most bullying doesn't need the police, but some does." },
  police: { title: "Tell the police", text: "Do this now. Don't wait for the school." },
  "police-again": { title: "Does your last police call cover this?", text: "Say in step 2 whether the police know about everything that's happening now. If they don't, or you're not sure, call them now: 999 in an emergency, or 101 if it isn't one." },
  app: { title: "Stop it reaching them", text: "Report it in the app, then block." },
  "school-who": { title: "Is anyone from school involved?", text: "Your answer sets the next steps." },
  school: { title: "Talk to your child about telling the school", text: "Step 5 shows who to tell, and what to do if your child says no or may be unsafe." },
  "ask-school": { title: "Agree a day with the school", text: `${WORSE} Otherwise, ask the school which day it will look at this again, and put it in step 5. If it doesn't give one, go back to it after a week.` },
  "wait-school": { title: "Give the school until this day", text: `${WORSE} If anything else new happens before then, write it down and tell the school straight away.` },
  "review-school": { title: "Go back to the school", text: "It's time to ask what's been done. Then say in step 5 whether it's stopped, or put in the next day you agree." },
  complain: { title: "Ask the school to look again", text: `${WORSE} If it's none of those, you can ask for another meeting or make a formal complaint.` },
  "ask-answer": { title: "Ask when you'll get an answer", text: "Put the day in step 5 and it will show here." },
  "wait-answer": { title: "Wait for the school's answer", text: `${WORSE} Otherwise, the school should answer by this day.` },
  "chase-answer": { title: "Chase the school's answer", text: "The day below has passed. Ask for the answer, or for a new day, and put it in step 5." },
  further: { title: "Take it further", text: "The school has given its final answer. Step 5 shows where to go next." },
  "ask-further": { title: "Ask when you'll hear back", text: "Put the day in step 5 and it will show here." },
  "chase-further": { title: "Ask what's happening with your complaint", text: "The day below has passed. Ask whoever you took it to, and put any new day in step 5." },
  "wait-further": { title: "Wait to hear back", text: `${WORSE} Tell the school about anything else new. When the complaint is over, say so at the end of step 5.` },
  "review-home": { title: "Ask whether it's stopped", text: "Ask your child, then say what you find in step 5." },
  "still-going": { title: "Keep reporting it", text: `${WORSE} If it's none of those, step 5 shows what else you can do.` },
  "check-in": { title: "Check in with your child", text: "See step 6 for what to say." },
  finished: { title: "Nothing left to do", text: `You've reached the end of this plan. You can reopen any step if something changes. ${WORSE} If it starts again without any of those, change your answer in step 5.` },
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
