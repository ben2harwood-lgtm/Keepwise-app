/**
 * The member home's areas, by what families need (dashboard feature list, 19 Dec 2026). Every link is a page on the
 * launch list (lib/launch.ts), so nothing here leads to a switched-off page. Draft tools join as they are published.
 */
export const MEMBER_AREAS = [
  {
    id: "rhythm",
    title: "Daily rhythm and phone times",
    text: "Agree phone times for school nights, weekends, holidays and mornings, then set the same times on each phone.",
    links: [
      { href: "/library/household#routines", label: "Your family’s phone times" },
      { href: "/library/tools/screen-routine", label: "Screen-routine builder" },
      { href: "/library?agreement=shorts", label: "When short videos swallow the evening" },
      { href: "/library?agreement=bedtime", label: "When the class chat keeps them up" },
    ],
  },
  {
    id: "devices",
    title: "Phones, devices and apps",
    text: "Set up a phone together, find the guide for any app, device or console, and decide on new apps.",
    links: [
      { href: "/plan", label: "Your first-phone plan" },
      { href: "/library/first-phone", label: "First-phone set-up steps" },
      { href: "/library/first-phone/pack", label: "Your printable first-phone pack" },
      { href: "/library/platforms", label: "App, device and console guides" },
      { href: "/library/tools/new-app-decision", label: "Decide on a new app or game" },
      { href: "/library/tools/first-device-decision", label: "Choose a first device" },
      { href: "/library/tools/setup-navigator", label: "Setup navigator" },
    ],
  },
  {
    id: "ai",
    title: "AI, fakes and scams",
    text: "Agree how AI is used for homework, and set a family code word for calls and messages that feel wrong.",
    links: [
      { href: "/code-word", label: "Set a family code word" },
      { href: "/library/tools/ai-homework-agreement", label: "AI homework agreement" },
      { href: "/library/practice", label: "Practise a conversation" },
    ],
  },
  {
    id: "money",
    title: "Money and spending",
    text: "Agree what can be spent in games and apps, and who says yes first.",
    links: [{ href: "/library/tools/gaming-spending", label: "Gaming spending planner" }],
  },
  {
    id: "growing",
    title: "Growing up and learning",
    text: "Plan the next step up in independence, and take short courses at your own pace.",
    links: [
      { href: "/library/tools/independence-review", label: "Independence review" },
      { href: "/library/programmes", label: "Step-by-step programmes" },
      { href: "/library/courses", label: "Parent courses" },
    ],
  },
  {
    id: "household",
    title: "Running the household together",
    text: "Share the rules with another home or a carer, write your family agreement and keep up with changes.",
    links: [
      { href: "/library/tools/family-agreement", label: "Family agreement maker" },
      { href: "/library/tools/caregiver-sheet", label: "Carer and two-home sheet" },
      { href: "/library/tools/household-plan", label: "Household plan builder" },
      { href: "/library/whats-changing", label: "What’s changed" },
    ],
  },
  {
    id: "help",
    title: "When something goes wrong",
    text: "What to do in the first hour, and where to find official help if you’re worried about immediate harm.",
    links: [
      { href: "/first-hour", label: "The first hour" },
      { href: "/emergency", label: "Find official help" },
    ],
  },
] as const;
