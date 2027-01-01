/**
 * Corrections to single safety lines that are already on the site. Draft and sources:
 * emergency-pages/practice-fixes/draft-2026-12-25.md.
 *
 * HELD, one by one. The page keeps its old line until the outside check is clean and Ben has signed the new one.
 * The change that sets a line's `held` to false records its approval too; tests/safety/line-fixes.test.tsx fails otherwise.
 */
export const LINE_FIXES = {
  /** /topics/online-harms. The old line said "keep the evidence" beside fake images, which could mean saving one. Until this one is signed, the page shows only its first sentence. */
  ONLINE_HARMS: {
    held: true as boolean,
    text: "AI has added new forms of old harms, such as fake images of real people. If anyone is in immediate danger, someone is threatening violence or a crime is happening now, call 999 now. Otherwise, get help from a trusted adult and use the emergency signpost to find the right service. You don't need to collect evidence before you report it. Never open, screenshot, record, save or share a nude or sexual picture or video of anyone who may have been under 18 when it was made, even as evidence. That includes fakes.",
  },
} as const;

/** The sharing page's support panel, in the browser. Apart from the line above, so it isn't sent with it. While it is held the panel isn't shown. */
export const QUICK_EXIT_LINE = {
  held: true as boolean,
  text: "Use Quick exit to leave this page. It doesn’t erase your browser history or call log, and Back may still bring you here.",
  CALL_LOG: "Calls can show in your phone’s call log. If someone checks your phone, use one they can’t check, if you can.",
  DANGER: "In danger now? Call 999. Listen to the operator. Speak, whisper, cough or tap only if nobody who might hurt you can hear. On a mobile, press 55 when you’re asked to. On a landline, stay on the line.",
  NO_VOICE: "Can't speak or hear? See other ways to reach 999.",
  NUMBERS: [
    "England, for women: 0808 2000 247",
    "England, for anyone, including men: Victim Support, 0808 168 9111",
    "Scotland, for anyone: 0800 027 1234",
    "Wales, for anyone: 0808 80 10 800",
    "Northern Ireland, for anyone aged 18 or over: 0808 802 1414",
    "Men’s Advice Line: 0808 801 0327, 10am to 5pm, Monday to Friday",
  ],
  UNDER_19: "Under 19? Call Childline free on 0800 1111. You can ask for help even if there’s no adult you can tell.",
} as const;

/**
 * The first 999 line on /emergency, on /first-hour, in its easy-read version, in the relative's view and in Something's
 * happened. Ben signed it for /emergency on 22 December (CLM-421-001). An older line, which also sent every crime happening
 * now to 999, was never signed and is withdrawn (CLM-390-001; Astra A09 J01-2).
 */
export const urgentLine = () => "If anyone is in immediate danger or someone is threatening violence, call 999 now.";
