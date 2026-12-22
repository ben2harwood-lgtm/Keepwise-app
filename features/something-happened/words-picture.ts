import type { PictureContact, PictureNextId, PictureRecord, PictureStep } from "./logic/picture";
import type { CheckIn } from "./logic/shared";

/** Already on /emergency or in the guide to fake pictures, word for word. Tested like APPROVED. */
export const PICTURE_COPIED = {
  warning: "Do not save, screenshot, copy, download, forward, or ask a child to resend a nude or sexual image or video of an under-18.",
  say: "Say: \"I'm glad you told me. You're not in trouble with me. Even if you sent a photo, replied or paid, the person threatening you or using your picture is responsible for that. We'll get help together.\"",
  listen: "Listen without asking them to prove what happened. Explain who you need to tell and why.",
  secret: "Don't promise to keep it secret.",
  stop: "Stop contact. Don't pay, send more pictures, agree to meet or confront the person. If your child has already paid or replied, they can still get help.",
  neverSeen: "You can report the threat even if you have never seen the image or video.",
  alone: "If you already have it, in a message or on your device, ask the police straight away what to do with it, and don't keep it longer than they tell you to.",
  note: "Note the platform, username, time, any link already available and the words of any threat.",
  button: "Report the post or account using the app's report button, whether the image is sexual or otherwise abusive.",
  reportRemove: "(Childline + Internet Watch Foundation) can help under-18s remove a sexual image or video of themselves that is online.",
  takeItDown: "can help the person pictured stop a sexual image or video spreading on platforms that take part, if they were under 18 when it was taken. That includes one they're worried will be shared.",
  sit: "They can use a link they already have; they don't need to get a copy or wait for ID.",
  limits: "It can't erase copies on phones or inside encrypted chats.",
  iwf: "If you already know the public web address of a suspected sexual image or video of a child, you can report that address yourself through the",
  iwfWhy: "including if your child would rather not report.",
  locker: "If your child used Report Remove, remind them to check their own Childline locker in a few days, and offer to sit with them if they'd like help.",
  schoolAsk: "Describe what happened without sending the image. Ask who will check in with your child, how they will respond to bullying or further sharing, and when they will update you.",
  schoolWho: "ask today for the member of staff responsible for safeguarding or child protection; the school office can put you in touch.",
  after: "Your child may feel ashamed, angry or frightened for a while. Agree a time to check in again, and a named adult they can go to at school.",
  nspcc: "If you're worried about a child and need advice on what to do, call the NSPCC Helpline on 0808 800 5000 (10am to 4pm, Monday to Friday).",
} as const;

/** New wording, not yet read by Ben. */
export const PICTURE = {
  notThis: "Is someone blackmailing your child, or asking for money or more pictures? Use the emergency signpost instead.",
  keepNote: "This includes your answer about whether the picture is nude or sexual. Don't keep it on a device your child, or the person who shared it, can use.",
  look: "You don't need to see the picture to answer. Your child can tell you.",
  trouble: "Worried your child will be in trouble for taking or sending a picture of themselves? The law is there to protect children, and the NSPCC says they're very unlikely to be prosecuted. The police decide each case.",
  notTheirFault: "If someone shared your child's picture without permission, that isn't your child's fault, even if they took it or sent it to one person. Your child can ask the police for help too. The police are there to protect them.",
  advice: "Also call 101 for advice if a child in the picture is under 13, or if it was passed on without their agreement. You don't need to see it first.",
  passedOn: "Has your child passed on someone else's picture? Tell them to stop sharing it. Leave the picture where it is and call the police on 101 for advice. This is more serious, but they still need your support.",
  dontOpen: "Don't open or search for the picture to do this. If you'd have to open it, report the account instead, or leave this part. You don't need to check for yourself whether it's down.",
  dontContact: "Don't contact the person who shared it. Tell the police who they are.",
  leave: "You can come back to this at any time.",
  noCopy: "Has your child got no link or copy? They can still tell the police or the school.",
  ceop: "If an adult may be involved, you can also report to",
  beside: "This is for your child to do, because it's their picture. Offer to sit beside them.",
  fake: "You can use Report Remove for fake pictures too.",
  time: "Childline says most pictures come down within one working day, but it can take longer. We suggest checking after three days.",
  ask: "If you know who posted it, and it feels safe, ask them to take it down. If it was another pupil, leave that to the school.",
  harmful: "If the app says no or doesn't answer, Report Harmful Content has advice on what to do next. It might not reply.",

  ourReview: "The school hasn't given a day, so we've suggested a week after you told them. Ask the school for its own day.",
  again: "It can be reported again at any time. Report the new post in the app too. When you've done that, change the date above and choose “We don't know yet”.",
  /** advice, schoolYes, schoolNo and now are the emergency page's own lines, word for word (child-picture draft v4). Change them together. */
  schoolYes: "If other children are sharing it, talk to your child about telling the school's safeguarding or child-protection lead today. Explain that the school may tell the police. In Northern Ireland, expect it to. If your child agrees, tell the lead together. Don't send anyone the picture or video.",
  schoolNo: "If your child says no and nobody is at risk, you can still call 101 for advice. Ask what worries them, remind them about Childline and ask again soon. If any child may be unsafe, tell the school or the police now, even if your child says no. If you can't speak to the school straight away, call the police on 101. Explain who you're telling and why.",
  now: "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
  ordinaryNo: "If they say no and nobody is at risk, ask what worries them, remind them about Childline and ask again soon.",
  bullying: "Is the school not doing enough? Go back and choose “A child is being bullied online” to see how to complain.",
  staff: "If someone who works at the school is involved, don't speak to that person about it. If there are threats of violence, or someone is in danger now, call 999. If the picture is sexual, or there are other threats, call the police on 101 first. Otherwise tell the head teacher. If it's the head teacher, tell the chair of governors, the council or the police.",
  childline: "Your child can talk to Childline free, any time, on 0800 1111.",
} as const;

export const TALK_WORDS: Record<PictureRecord["talk"][number], string> = {
  listened: "I've listened, and told them they're not in trouble with me.",
  told: "I've told them what I'll do next, and why.",
};
export const KIND_WORDS: Record<NonNullable<PictureRecord["kind"]>, string> = {
  sexual: "Nude or sexual, including a fake one, or I'm not sure",
  other: "Not sexual, but it's embarrassing, unkind or shared without asking",
};
export const PRESSURE_WORDS = { yes: "Yes, or I'm not sure", no: "No, none of these" } as const;
export const PRESSURES = [
  "Threats, or asking for money or more pictures",
  "A nude or sexual picture passed on without your child's agreement",
  "Pressure to send it, or to meet",
  "A nude or sexual picture of a child under 13",
  "An adult asked for, made or shared a nude or sexual picture of a child",
  "Someone your child only knows online is involved",
] as const;
export const DOWN_WORDS = { none: "We don't know yet", yes: "Yes, it's down", no: "No, or it's come back" } as const;
export const PICTURE_SCHOOL_WORDS = { yes: "Yes, I'm not sure, or my child is worried about going in", later: "My child doesn't want the school to know yet", no: "No" } as const;

const done = "Marked complete by you";
export const PICTURE_STEP_WORDS: Record<PictureStep, { title: string; done: string }> = {
  child: { title: "Stay with your child", done },
  what: { title: "Say what's happened", done },
  remove: { title: "Ask for it to be taken down", done },
  school: { title: "Tell the school", done },
  after: { title: "Look after your child", done },
};

export const PICTURE_NEXT: Record<PictureNextId, { title: string; text: string }> = {
  child: { title: "Stay with your child", text: "They come first. Everything else can wait a few minutes." },
  what: { title: "Say what's happened", text: "Two questions, so we show you the right people to tell." },
  police: { title: "Tell the police", text: "Do this now. Don't wait for the school." },
  remove: { title: "Ask for it to be taken down", text: "Start with your child beside you." },
  "check-removal": { title: "Check whether it's down", text: "Ask your child to look for a reply. Don't search for the picture yourself. Then say what you know in step 3. If there's no way to tell, tick the last box there." },
  "still-up": { title: "Report it again", text: "Step 3 shows how. If you've done what you can, tick the last box there." },
  "school-who": { title: "Is anyone from school involved?", text: "Your answer sets the next steps." },
  school: { title: "Tell the school", text: "Talk to your child first. Step 4 shows who to ask for." },
  "school-later": { title: "Ask again about telling the school", text: "See how your child feels about it now. Then change your answer in step 4, or tick that part as finished." },
  "wait-removal": { title: "Give it time to come down", text: "Look for a reply on the day below." },
  "wait-school": { title: "Give the school until this day", text: "If anything new happens, tell the school straight away. If there are threats or you're worried about abuse, don't wait. Go back to step 2." },
  "review-school": { title: "Go back to the school", text: "Ask what's been done. Then tick that part as finished in step 4, or put in the next day you agree." },
  "check-in": { title: "Check in with your child", text: "See step 5 for what to say." },
  finished: { title: "Nothing left to do", text: "Every step is marked complete by you. If it comes back, change your answer in step 3." },
};

export const PICTURE_CONTACT_WORDS: Record<PictureContact, { save: string; saved: string }> = {
  police: { save: "I've told the police", saved: "Told the police" },
  removal: { save: "It's been reported", saved: "Reported it" },
  school: { save: "I've told the school", saved: "Told the school" },
};

export const PICTURE_CHECK_INS: Record<CheckIn, string> = {
  today: "Tell them again that they're not in trouble with you. Do something ordinary together.",
  week: "Ask how it's been, at school and online, and whether anyone has said anything about it. If they didn't want the school to know, ask how they feel about that now.",
  month: "Ask again, even if it seems to be over. Ask whether they still feel all right about being online, and about telling the school if they haven't yet.",
};

export const PICTURE_SOURCES = [
  ["NSPCC: sending nudes and sexting", "https://www.nspcc.org.uk/keeping-children-safe/online-safety/sexting-sending-nudes/"],
  ["College of Policing: nude images of young people", "https://www.app.college.police.uk/guidance/responding-taking-or-sharing-nude-and-semi-nude-images-young-people"],
  ["Childline: Report Remove", "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/"],
  ["Childline: after your report", "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/after-your-report/"],
  ["CEOP Education: questions parents ask about nude selfies", "https://ceopeducation.co.uk/parents/articles/7-questions-parents-ask-about-nude-selfies"],
  ["UK Safer Internet Centre: someone else has posted a photo of my child", "https://saferinternet.org.uk/blog/help-someone-else-has-posted-a-photo-of-my-child-on-social-media"],
] as const;
