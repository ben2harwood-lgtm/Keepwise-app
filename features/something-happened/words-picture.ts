import type { PictureContact, PictureNextId, PictureRecord, PictureStep } from "./logic/picture";
import type { CheckIn } from "./logic/shared";
import { WORSE } from "./words-shared";

/** Already on /emergency or in the guide to fake pictures, word for word. Tested like APPROVED. */
export const PICTURE_COPIED = {
  say: "Say: \"I'm glad you told me. You're not in trouble with me. Even if you sent a photo, replied or paid, the person threatening you or using your picture is responsible for that. We'll get help together.\"",
  listen: "Listen without asking them to prove what happened. Explain who you need to tell and why.",
  secret: "Don't promise to keep it secret.",
  neverSeen: "You can report the threat even if you have never seen the image or video.",
  note: "Note the platform, username, time, any link already available and the words of any threat.",
  button: "Report the post or account using the app's report button, whether the picture or video is sexual or otherwise abusive. If reporting it would mean opening a suspected sexual picture or video of a child, report the account instead or ask the police for help. Don't reopen the material.",
  sit: "They can report a link they already have instead of a copy. ID is optional: without it, images can still be removed, but from fewer places, and under-13s skip the ID step.",
  limits: "It can't remove copies saved on phones or inside encrypted chats such as WhatsApp.",
  schoolAsk: "Describe what happened without sending the picture or video. Ask who will check in with your child, how they will respond to bullying or further sharing, and when they will update you.",
  after: "Your child may feel ashamed, angry or frightened for a while. Agree a time to check in again, and a named adult they can go to at school.",
  nspcc: "If you're worried about a child and need advice on what to do, call the NSPCC Helpline on 0808 800 5000 (10am to 4pm, Monday to Friday).",
} as const;

/** New wording, not yet read by Ben. */
export const PICTURE = {
  assess: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. Once any urgent calls are made, answer every question in step 2. Don't open the picture to check.",
  noSend: "Don't send anyone the picture or video.",
  sayNo: "You can still call 101 for advice.",
  paused: "This only pauses asking for it to be taken down. It doesn't change anything about keeping your child from harm.",
  suggested: "We suggest three days. That isn't a promise that it will be down.",
  keepNote: "It shows that this is about a picture of a child, and who you've told. Don't keep it on a device your child, or the person who shared it, can use.",
  askAgain: "We never save your answers about the picture or any threats in this browser. They clear when you choose a different problem, so we'll ask again when you come back.",
  look: "If you're not sure, ask what happened. Don't ask to see it or have it sent to you. Follow the nude or sexual picture advice until you know otherwise.",
  trouble: "Worried your child will be in trouble for taking or sending a picture of themselves? The law is there to protect children. The NSPCC says a child is very unlikely to be prosecuted for sharing a nude picture of themselves. What happens depends on the circumstances.",
  notTheirFault: "If someone shared your child's picture without permission, that isn't your child's fault, even if they took it or sent it to one person. Your child can ask the police for help too.",
  advice: "If any of these is true of a nude, partly nude or sexual picture or video, call the police now. Call 999 in an emergency, or 101 if it isn't one. You don't need to see it first.",
  passedOn: "Has your child passed on someone else's picture? Tell them to stop sharing it. Leave the picture where it is and call the police on 101 for advice. This is more serious, but they still need your support.",
  beside: "The child in the picture does it, so offer to sit with them. It includes fake ones that look like them. If the picture shows someone else, don't ask your child to open or send it. Call 101 for advice.",
  time: "If your child used Report Remove, ask them to check their Childline locker after a few days. Removal can take days or weeks, and longer over holidays. Take It Down won't tell you whether a copy was found. Don't search for the picture, and don't wait for an update to get help.",
  yourReport: "Your child doesn't have to make that report. Tell them what you're doing and why.",
  ask: "Don't contact anyone you suspect of abuse, threats or bullying. If another pupil is involved, leave contact with them or their family to the school.",
  ourReview: "The school hasn't given a day, so we've suggested a week after you told them. Ask the school for its own day.",
  again: "If it's posted again, don't search for it or open it. Report the post in the app if you can without opening it. Otherwise report the account. Once reported, change the date above and choose “We don't know yet”.",
  againRemove: "Your child can tell Report Remove about the new place.",
  unsafeFirst: "Answer every question in step 2 before you finish this part.",
  bullying: "Is the school not doing enough? How to complain",
  childline: "Your child can talk to Childline free, any time, on 0800 1111.",
} as const;

export const TALK_WORDS: Record<PictureRecord["talk"][number], string> = {
  listened: "I've listened, and told them they're not in trouble with me.",
  told: "I've told them what I'll do next, and why.",
};
export const KIND_WORDS: Record<NonNullable<PictureRecord["kind"]>, string> = {
  sexual: "Nude, partly nude or sexual, including a fake picture, or I'm not sure",
  other: "I know it isn't nude, partly nude or sexual",
};
export const PRESSURE_WORDS = { yes: "Yes, or I'm not sure", no: "No, none of these" } as const;
export const PRESSURES = [
  "Threats, or pushing for money, pictures or anything else",
  "Pressure to send a picture, or to meet",
  "An adult asked for, made, received or shared a nude, partly nude or sexual picture or video of a child",
  "Someone your child only knows online is involved",
  "An adult may be harming your child, or something makes you suspect abuse",
] as const;
/** Reasons to ask the police for advice about a nude or sexual picture, with no threat or pressure. */
export const ADVICE = [
  "A child in the picture is under 13",
  "At least one person pictured didn't agree to it being passed on",
  "Your child has passed on a picture of someone else",
  "You already have it, in a message or on a device",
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
  child: { title: "Stay with your child", text: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, take a few minutes to listen." },
  what: { title: "Say what's happened", text: "Answer the questions in step 2, so we show you the right people to tell. Don't open the picture to check." },
  police: { title: "Tell the police", text: "Do this now. Don't wait for the school." },
  "police-again": { title: "Does your last police call cover this?", text: "Say in step 2 whether the police know about everything that's happening now. If they don't, or you're not sure, call them now: 999 in an emergency, or 101 if it isn't one." },
  "school-knows": { title: "Does the school know about this?", text: "Say in step 4 whether the school knows about everything that's happening now. Don't tell anyone who may be involved." },
  remove: { title: "Ask for it to be taken down", text: "Start with your child beside you." },
  "look-removal": { title: "Give it time to come down", text: "Look for a reply in about three days. Don't search for the picture yourself. Then say what you know in step 3." },
  "check-removal": { title: "Check whether it's down", text: "Ask your child to look for a reply. Don't search for the picture yourself. Then say what you know in step 3. If there's no way to tell, tick the box there that pauses it." },
  "still-up": { title: "Report it again", text: "Step 3 shows how. If you've done what you can, tick the box there that pauses it." },
  "school-who": { title: "Is anyone from school involved?", text: "Your answer sets the next steps." },
  school: { title: "Tell the school", text: "Step 4 shows who to tell, and what to do if your child says no or may be unsafe." },
  "school-later": { title: "Ask again about telling the school", text: "See how your child feels about it now. Then change your answer in step 4, or tick that part as finished." },
  "wait-removal": { title: "Give it time to come down", text: "Look for a reply on the day below." },
  "ask-school": { title: "Agree a day with the school", text: `${WORSE} Otherwise, ask the school which day it will look at this again, and put it in step 4. If it doesn't give one, go back to it after a week.` },
  "wait-school": { title: "Give the school until this day", text: `${WORSE} Tell the school about anything else new.` },
  "review-school": { title: "Go back to the school", text: "Ask what's been done. Then tick that part as finished in step 4, or put in the next day you agree." },
  "check-in": { title: "Check in with your child", text: "See step 5 for what to say." },
  finished: { title: "Nothing left to do", text: `You've reached the end of this plan. You can reopen any step if something changes. ${WORSE} If the picture comes back without any of those, report it again in step 3.` },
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
