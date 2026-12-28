/**
 * Help for abuse at home, for /emergency. Draft: emergency-pages/abuse-at-home/draft-2026-12-22.md, with the changes in
 * emergency-pages/practice-fixes/draft-2026-12-25.md.
 *
 * HELD. This is emergency wording: it shows nowhere until the outside check is clean and Ben has signed every line.
 * The change that sets this to false records those approvals too; tests/safety/home-abuse-help.test.tsx fails otherwise.
 */
export const homeAbuseHelpHeld = (): boolean => true;

export const HOME_ABUSE_HELP = {
  TITLE: "Afraid of someone at home?",
  LEAVE: "Leave this page now",
  DANGER: { lead: "If you're in danger, call 999 now.", rest: "Listen to the operator. Speak, whisper, cough or tap only if nobody who might hurt you can hear." },
  SILENT: "On a mobile, press 55 when you're asked to, or the call may be ended. On a landline, stay on the line. 55 only works on a mobile.",
  ADDRESS: "Pressing 55 doesn't tell the police where you are. Say where you need help only if nobody who might hurt you can hear.",
  TRACES: "Leaving this page doesn't erase your browser history, and Back may still bring you here. Calls, texts and chats can leave traces too. If you can, use a device the other person can't use or check.",
  BSL: "Deaf, hard of hearing or have a speech impairment? If you're Deaf and use British Sign Language, make a video call with the 999 BSL app or at 999bsl.co.uk. You don't need to register. If the app doesn't work, try 999bsl.co.uk. If neither works, use the next steps straight away.",
  RELAY: "If you've set up Relay UK, tap 999 in the app and confirm, or dial 18000 on your phone. Tap Join when you're asked.",
  TEXTPHONE: "Using a textphone? Dial 18000.",
  TEXT_999: "Only text 999 if you have no other option and your mobile number is already registered for emergencySMS. Say which service you need, what's happening and exactly where help is needed. A delivery report isn't a reply, so don't assume help is coming until they confirm it. Can't get the 999 BSL app or website to work? Or no reply to your emergency text to 999 after a couple of minutes? If you've set up Relay UK or have a textphone, dial 18000. Otherwise, ask someone you trust to call 999 if you can.",
  ANY_TIME: "For free help at any time of day:",
  ENGLAND: "England, for women: 0808 2000 247",
  ENGLAND_ANYONE: "England, for anyone, including men: Victim Support, 0808 168 9111",
  SCOTLAND: "Scotland, for anyone: 0800 027 1234",
  WALES: "Wales, for anyone: 0808 80 10 800",
  NI: "Northern Ireland, for anyone aged 18 or over: 0808 802 1414",
  MEN: "Men can also call the Men's Advice Line on 0808 801 0327, 10am to 5pm, Monday to Friday. It may close on bank holidays.",
  NO_CALL: "Can't call a helpline? Use a phone the other person can't check, because a reply may come later. In Wales, text 07860 077333. Standard text charges apply, and a reply can take up to four hours. In Scotland, text 07401 288595. They aim to reply within two hours. Both send an automatic reply. In England, chat at victimsupport.org.uk. In Northern Ireland, if you're 18 or over, chat at dsahelpline.org.",
  UNDER_18: "If you're under 19, you can call Childline free, any time, on 0800 1111, or chat at childline.org.uk.",
  CHILDLINE_ACCOUNT: "You need a Childline account to chat online. You can phone without one.",
  REGISTER: { lead: "Registering to text 999 in future.", rest: "Only register when it's safe. Someone monitoring your phone may see these messages. Text REGISTER to 999, read the whole reply, then text YES. Wait for the message that says you're registered. These messages can stay on your phone." },
} as const;

/** Every line that needs a recorded approval before the hold comes off, as it reads on the page. */
export const HOME_ABUSE_HELP_LINES: readonly string[] = Object.values(HOME_ABUSE_HELP).map((line) =>
  typeof line === "string" ? line : `${line.lead} ${line.rest}`);
