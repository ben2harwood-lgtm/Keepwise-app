import type { PreparedCourse } from "./types";

/**
 * Corrections to the prepared courses after the outside check of 26 December 2026 (B25). The prepared file stays exactly as
 * delivered, so each correction names the words it replaces. A correction whose old words aren't there stops the build.
 * PENDING: member courses must not open until these lines are approved. The rest of that check, about layout and plainer
 * wording, is on the later list in docs/member-course-sources.md. Safety lines follow the shared words in
 * emergency-pages/practice-fixes/chosen-words-2026-12-26.md.
 */
type Part = "understand" | "do" | "output";
interface Fix { course: string; lesson: number; part: Part; old: string; now: string }
interface Addition { course: string; lesson: number; part: "understand" | "do"; text: string; first?: boolean }

/** Beside each exercise that could bring out pressure, grooming or threats. */
const PRESSURE = "If someone online threatens your child, asks them for sexual pictures or tells them to keep the contact secret, listen without blame. Don’t ask to see any sexual pictures. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn’t an emergency, call the police on 101 now. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. Stop replying. Don’t pay, don’t send any more images or videos, and don’t agree to meet. For suspected online child sexual abuse or grooming, you can also report to CEOP. If you’ve already told the police or children’s social services, you don’t need to tell CEOP as well. For advice about a child, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm.";
const AI_RULES = "Before using an AI tool, check its age and account rules. Follow the school’s instructions where relevant. Keep names, photographs, private information and identifiable schoolwork out of practice prompts. You can do this exercise on paper.";

export const FIXES: readonly Fix[] = [
  { course: "their-first-tablet", lesson: 2, part: "understand", old: "A simple invitation to bring you a confusing screen is easier to remember than a long list of rules.",
    now: "Agree a simple way to ask for help." },
  { course: "their-first-tablet", lesson: 2, part: "do", old: "Try “If something confuses you, bring it to me and we’ll look together.”",
    now: "Try “If something confuses or worries you, put the tablet down and tell me. You won’t be in trouble for asking.”" },
  { course: "their-first-phone", lesson: 0, part: "understand", old: "Each extra app adds a decision about who can make contact, what can be bought and what to do when a request arrives.",
    now: "For each extra app, check whether it allows messages, purchases or requests." },
  { course: "starting-secondary-school", lesson: 1, part: "understand", old: "A rule is easier to use when it says what happens and when.", now: "Say what happens and when." },
  { course: "understanding-gaming", lesson: 2, part: "understand", old: "Stopping is easier to discuss before a match.", now: "Agree how to stop before a match starts." },
  { course: "group-chats-and-messaging", lesson: 0, part: "understand", old: "If the account is new, look at the provider’s current age and account rules before set-up.",
    now: "Check the account’s age requirements, even if it already exists." },
  { course: "group-chats-and-messaging", lesson: 2, part: "do", old: "Agree one adult response, such as “Show me what you want help with and we’ll work out what you need.”",
    now: "Agree one adult response, such as “Thanks for telling me. Tell me what happened. You don’t need to show me anything. We’ll work out what to do together.”" },
  { course: "screen-routines", lesson: 0, part: "understand", old: "A routine works better when you name the part of the day you want to improve.", now: "Name one part of the day you want to improve." },
  { course: "screen-routines", lesson: 1, part: "understand", old: "A shared charging place or an agreed end-of-game signal gives a cue that everyone can see.",
    now: "Choose a reminder everyone involved can use, such as a charging place, a spoken reminder or an agreed signal." },
  { course: "social-media-and-online-pressure", lesson: 0, part: "understand", old: "Knowing the reason makes it easier to find a suitable way to meet it.",
    now: "Find out the reason first, then look for a way to meet it." },
  { course: "social-media-and-online-pressure", lesson: 0, part: "do", old: "Use the provider’s current terms and help to find the account rules that apply to your situation.",
    now: "Check the current UK rules and the provider’s age requirements before opening or continuing an account." },
  { course: "social-media-and-online-pressure", lesson: 0, part: "do", old: "Decide whether to wait, choose another way to meet the need or try a limited use.",
    now: "If your child isn’t eligible, choose another way to meet the need. If they are, decide whether to wait or try a limited use. Check again when the rules change." },
  { course: "privacy-photos-and-digital-footprints", lesson: 1, part: "do", old: "Choose an ask-first rule for images of other people.",
    now: "Choose an ask-first rule for images of other people, and respect a refusal." },
  { course: "privacy-photos-and-digital-footprints", lesson: 2, part: "do", old: "Agree what an adult will say if a child asks them to remove a photo they posted.",
    now: "If your child asks you to remove a photo you posted, take it down." },
  { course: "ai-explained-for-parents", lesson: 2, part: "understand", old: "A provider’s terms and the school’s rules still matter when you move beyond practice.", now: AI_RULES },
  { course: "ai-and-homework", lesson: 0, part: "understand", old: "If it is unclear, ask before using an AI tool.",
    now: "For assessed work, check the school’s instructions and the awarding body’s rules. Ask before using AI if anything is unclear." },
  { course: "ai-and-homework", lesson: 1, part: "understand", old: "After getting help, close the tool and ask the learner to explain the idea or try a fresh example.",
    now: "For assessed work where AI is allowed, first keep copies of the prompts and replies that can’t be edited, such as screenshots. Keep the original work and a note of how the tool was used. Acknowledge the AI and hand in this evidence as the awarding body requires. Then close the tool and ask the learner to explain the idea or try a fresh example." },
  { course: "ai-companions", lesson: 1, part: "do", old: "Agree which private details and decisions stay out of chat tools.",
    now: "Keep personal details, intimate pictures and private worries out of companion apps." },
  { course: "ai-companions", lesson: 2, part: "understand", old: "Pick one small change the family can discuss again, such as using it only for an agreed practical job or switching off invitations to return where available.",
    now: "If the app is unsuitable for their age or makes them uncomfortable, stop using it and talk together. Don’t rely on notification settings to make it suitable." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 0, part: "understand", old: "A fictional message saying “Send a code now or you lose your account” gives you a way to practise spotting pressure without opening a link or discussing a real account.",
    now: "Imagine a message saying “Account Support: send us your login code now or your account will close.” Never give anyone a one-time login or security code." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 0, part: "do", old: "Use a made-up message and circle the deadline, requested action and claimed sender.",
    now: "In the made-up message, find the claimed sender, the threat and the request." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 0, part: "do", old: "Ask what would happen if you waited five minutes.",
    now: "Decide how you’d contact the organisation separately, using details you already trust." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 0, part: "do", old: "Agree a rule for what to do before sharing a code, sending money or forwarding a claim.",
    now: "Agree a rule: never share a code, and check separately before sending money or forwarding a claim." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 0, part: "output", old: "A short pause rule for urgent requests.",
    now: "A rule for refusing security-code requests and checking urgent messages." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 1, part: "understand", old: "Instead of relying on appearance alone, use a route you already know, such as the organisation’s website or a contact already in your address book.",
    now: "A deepfake is an AI-made or altered picture, recording or video that can make something appear to have happened. Check through a separate channel, such as calling a number you already know." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 2, part: "understand", old: "Decide whether you know the source, whether the claim matters and whether the intended reader needs it.",
    now: "Knowing who sent it doesn’t prove it’s true. If you can’t confirm the claim, don’t forward it or send money." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 2, part: "do", old: "Make a three-line card: pause, use a known source, decide.",
    now: "Make a card: “Pause. Check independently. If unsure, don’t share or pay.”" },
  { course: "conversations-without-the-lecture", lesson: 0, part: "understand", old: "It is easier to ask about online life if conversations also happen on ordinary days.", now: "Talk about online life on ordinary days too." },
  { course: "conversations-without-the-lecture", lesson: 2, part: "understand", old: "“I’ll hear you out first” is easier to keep than promising every conversation will be easy.",
    now: "Try “I’ll hear you out first”. Don’t promise that every conversation will be easy." },
  { course: "more-independence-less-guesswork", lesson: 0, part: "understand", old: "Independence is easiest to practise when the task is specific.", now: "Start with one specific task." },
  { course: "more-independence-less-guesswork", lesson: 0, part: "do", old: "Agree when they can ask for help and how you will respond.",
    now: "Make clear that they can ask for help at any time. Agree how you’ll respond and who else they can contact." },
  { course: "more-independence-less-guesswork", lesson: 1, part: "understand", old: "Around 13 and 16, different services can have different age terms, defaults and adult roles.",
    now: "Different services change at different ages. At 13, a UK child can update a supervised Google Account and keep supervision. TikTok currently makes direct messages available from 16, depending on its settings." },
  { course: "more-independence-less-guesswork", lesson: 1, part: "do", old: "At the next relevant birthday, use each provider’s official guidance to find whether any terms or settings change.",
    now: "Check the current UK rules and each provider’s age requirements now, at each birthday and when the rules change." },
  { course: "getting-more-from-technology", lesson: 1, part: "understand", old: "A tool is easier to judge when its job is clear.", now: "Give the tool one clear job." },
  { course: "getting-more-from-technology", lesson: 1, part: "understand", old: "Keep private details out of practice and follow any school rules if the project is for class.", now: AI_RULES },
];

export const ADDITIONS: readonly Addition[] = [
  { course: "starting-secondary-school", lesson: 0, part: "do",
    text: "Many schools restrict phone use during the school day. Ask the school office how to get an urgent message to your child, and agree separately how you’ll stay in touch on the journey." },
  { course: "understanding-gaming", lesson: 2, part: "understand", text: PRESSURE },
  { course: "group-chats-and-messaging", lesson: 2, part: "understand",
    text: "Don’t open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don’t ask a child to show or resend it. If a chat has a nude or sexual picture or video of an under-18, contact the police. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn’t an emergency, call the police on 101 now. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101." },
  { course: "social-media-and-online-pressure", lesson: 1, part: "understand", text: PRESSURE },
  { course: "ai-and-homework", lesson: 1, part: "understand", text: AI_RULES },
  { course: "ai-companions", lesson: 0, part: "understand", first: true,
    text: "Many AI companion apps aren’t meant for under-18s. Some can introduce sexual or harmful content without being asked. Check the age limit first. Use the fictional example below without opening an app." },
  { course: "ai-companions", lesson: 1, part: "understand",
    text: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. Also call 999 now if a child may have taken an overdose or seriously injured themselves, or you can’t keep them from harm. If you suspect abuse and it isn’t an emergency, call the police on 101 now. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. If you’re worried about self-harm and none of the reasons to call 999 apply, stay with the child and get urgent medical advice today. If a reply encourages harm, sexual activity or secrecy, stop the conversation, listen without blame and report the content in the app. A child can call Childline free, any time, on 0800 1111." },
  { course: "scams-deepfakes-and-persuasive-content", lesson: 0, part: "understand",
    text: "Already shared bank details or a banking code? Contact your bank immediately, on the number on your card or statement." },
  { course: "conversations-without-the-lecture", lesson: 1, part: "understand", text: PRESSURE },
];

/** Replace only words that are really there, exactly once, so a change to the prepared file can't drop a correction unseen. */
function replaceOnce(lines: string[], old: string, now: string, where: string): string[] {
  const count = lines.reduce((n, line) => n + line.split(old).length - 1, 0);
  if (count !== 1) throw new Error(`${where}: expected the old words once, found ${count}`);
  return lines.map((line) => line.replace(old, () => now));
}

export function correctCourse(course: PreparedCourse): PreparedCourse {
  const lessons = course.lessons.map((lesson) => ({ ...lesson, understand: [...lesson.understand], do: [...lesson.do] }));
  for (const { lesson, part, old, now } of FIXES.filter((fix) => fix.course === course.id)) {
    const target = lessons[lesson], where = `${course.id} lesson ${lesson + 1}`;
    if (part === "output") [target.output] = replaceOnce([target.output], old, now, where);
    else target[part] = replaceOnce(target[part], old, now, where);
  }
  for (const { lesson, part, text, first } of ADDITIONS.filter((item) => item.course === course.id)) {
    if (first) lessons[lesson][part].unshift(text); else lessons[lesson][part].push(text);
  }
  return { ...course, lessons };
}
