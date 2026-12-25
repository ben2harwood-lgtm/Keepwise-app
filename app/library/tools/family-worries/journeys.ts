import { approved } from "../../../../lib/household/copy";
/** Private adult-facing draft. Fixed choices only; no incident inputs or saved state. */
export type Choice = {
  label: string; action: string; href: string; next: string; practice?: boolean; routeGroup?: "device" | "account" | "money";
  /** The action as it reads while the journey's practice tool is open. Without the tool, `action` never names it. */
  withTool?: string;
};
export type Journey = {
  id: number; title: string; task: string; choices: Choice[]; review: string;
  capability?: { slug: string; label: string };
};
const guide = (slug: string) => `/library/playbooks/${slug}`;
const app = (slug: string) => `/library/platforms/${slug}`;
const tool = (slug: string) => `/library/tools/${slug}`;
export const agreementRoute = (id: number) => `/library?agreement=${id === 1 ? "shorts" : "bedtime"}`;
const agreement = agreementRoute(1);
const help = "/emergency";
/**
 * Practice check, 25 Dec: pending lines, each behind its own closed group (lib/household/approval.mjs). Closed, the
 * page reads exactly as before.
 * CLM-3994 (worries-999, emergency wording): 999 for threats of violence, beside the 101 line (A18 F8). It repeats a
 * sentence Ben approved for the offline emergency page (CLM-8503).
 * CLM-3995 (worries-bank): freeze the cards on a lost or stolen phone (A18 F9).
 * CLM-3996 (worries-rhc, child-safety wording): a parent can fill in Report Harmful Content's form for a child under 13
 * (A19 F2; reportharmfulcontent.com, "What to remember when reporting to us").
 */
const VIOLENCE_999 = approved("worries-999") ? "If someone is threatening violence, call 999 now. " : "";
const FREEZE_CARDS = approved("worries-bank")
  ? " If it was stolen, or someone could get into it, call your bank on the number on your card or statement and ask it to freeze the cards on the phone."
  : "";
const UNDER_13 = approved("worries-rhc")
  ? "If your child is under 13, you can fill in the form for them, or use platform reporting and Childline (under-19s)"
  : "If under 13, use platform reporting and Childline (under-19s)";
/**
 * Help by situation (/library/x/situation-help) stays off on 3 January. Its worries (8 and 17) link only to /emergency
 * through their own choices, and no journey may name it as a capability (tests/ult/fin-r4-family-journeys).
 */
export const CLOSED_CAPABILITIES: readonly string[] = ["situation-help"];
/** The emergency page has no lost phone card, so these two worries go to the free guide that has the steps. */
const lostOrHacked = "/guides/hacked-account-or-lost-phone";
export const journeys: readonly Journey[] = [
  { id: 1, title: "Shorts swallows the evening", task: "Ask what they came to watch and what else they want time for. Identify the device, profile and account together.", choices: [
    { label: "We can find a limit on this account", action: "Use the YouTube guide to check what this account supports. Choose one stopping point together, then put it in a seven-day agreement.", href: app("youtube"), next: "Check the YouTube account guide" },
    { label: "Shared TV, or no suitable setting", action: "Choose one programme or a stopping cue and an activity worth keeping. Agree what the adult will do too; use the agreement to print the plan.", href: agreement, next: "Make the seven-day agreement" },
  ], review: "After seven days, each person can keep, change or drop the rule. Ask which useful activity they kept." },
  { id: 2, title: "The class chat wakes them, but the phone is essential", task: "Choose a school-night quiet period. Name the call, alarm or accessibility function that must still work.", choices: [
    { label: "Keep an essential call or function", action: "Use the device’s official help to find quiet-time exceptions. With the account owner, manually try the needed call, alarm and accessibility function before relying on the plan. If uncertain, leave that function available and mute only the chat.", href: guide("screen-time-sleep"), next: "Find the sleep and device guidance" },
    { label: "Mute the chat without leaving", action: "Find the chat’s mute control in the WhatsApp guide if that is the app you use. Agree that replies can wait until morning, then add the adult’s reciprocal rule to the agreement.", href: app("whatsapp"), next: "Find the chat controls" },
  ], review: "Print the school-night plan in the family agreement. Check the essential function on the actual setup and revisit after seven days." },
  { id: 3, title: "A young child struggles to stop the shared tablet or TV", task: "For carers of a young child: on paper, choose one programme together and identify the shared device and profile. Do not write the child’s name.", choices: [
    { label: "The programme has a clear ending", action: "Paper card: one programme; profile in use; stop at the credits; next activity picked by the child, such as blocks or a story; adult gives a reminder and joins the move. Read the same card with a grandparent before watching.", href: guide("room-by-room"), next: "Check the shared screen setup" },
    { label: "There is no clear ending or child profile", action: "Paper card: adult chooses one short item with the child, agrees an ending cue, stays nearby and moves to the child’s chosen activity. Use the screen-routine sheet for the adult reminder and a shorter fallback on a difficult day.", href: tool("screen-routine"), next: "Make a carer’s routine sheet" },
  ], review: "After the next viewing, ask whether the ending and next activity worked. Adjust the cue with the carer." },
  { id: 4, title: "Their feed fills with alarming news, hate or body comparisons", task: "Use an invented, non-distressing example: a feed shows five clips about the same hobby. Ask why that topic might keep appearing.", choices: [
    { label: "Try one available feed control", action: "Look for an available recommendation control in the app’s own guide, such as hiding a suggestion. Compare the next few suggestions without treating a changed feed as proof about future content.", href: "/library/platforms", next: "Choose the app they use" },
    { label: "Someone needs human help", action: "", href: help, next: "Find official support" },
  ], review: "Revisit the hobby example next time. For distress, use official support." },
  { id: 5, title: "Is AI allowed on this homework?", task: "Fictional task: explain why a plant needs light. Separate one hint, feedback on your own explanation and a generated submission. Availability of a tool is not permission.", choices: [
    { label: "The school’s rule is clear", action: "Use the existing schoolwork decision tool for the exact task and kind of help. A generated submission is different from a hint or feedback; follow the school’s limits and acknowledgement rules.", href: guide("ai-schoolwork"), next: "Read the schoolwork guide" },
    { label: "The rule is missing or unclear", action: "Ask: For this explanation task, may I use one AI hint or feedback on my own draft, and how should I acknowledge it? Until the teacher clarifies, use the non-AI route in the guide, including permitted accessibility support.", href: guide("ai-schoolwork"), next: "Find the school-rule fallback" },
  ], review: "Check again when the assignment or assessment rules change. Do not upload an assignment here." },
  { id: 6, title: "Can they explain the answer without AI?", task: "Try–hint–explain–verify, using the fictional plant question above. Keep any accessibility support the school permits.", choices: [
    { label: "One hint is permitted", action: "Try an explanation first. Ask only for the permitted hint, close it, then explain the reasoning in your own words. Check one claim in a textbook or original source and note the help used on paper.", href: tool("ai-homework-agreement"), next: "Choose help, explanation and source-check steps" },
    { label: "No AI, or permission is unclear", action: "Try first, use a teacher-approved book or person for a hint, explain without the hint, then check one claim against the book. Note any help used; ask the teacher about unclear permission separately.", href: guide("ai-schoolwork"), next: "Check permission separately" },
  ], review: "Try a different fictional question next time. Being able to repeat an answer does not establish understanding." },
  { id: 7, title: "My child confides in a chatbot", task: "", choices: [
    { label: "Official human support", practice: true, action: "", href: help, next: "Find official human support" },
    { label: "Help from someone outside the household", action: "", href: help, next: "Open free official support" },
  ], capability: { slug: "ai-companion-boundaries", label: "Open the existing adult fictional boundary and exit practice" }, review: "" },
  { id: 8, title: "Is the message real, and what if we already paid?", task: "Use a fictional message saying a relative needs a payment. Choose the stage; this page does not decide whether a message is genuine.", choices: [
    { label: "Check before I act", action: "Choose an independent callback route already known to the family, rather than the number or link in the message. If you cannot establish who asked, leave the request uncertain and defer the payment.", href: guide("scams-money-muling"), next: "Read the request-checking guide" },
    { label: "I already acted", routeGroup: "money", action: "Can someone see or control your screen? Disconnect that device from the internet now.\nOn a call with them? Hang up, and use a different phone for your bank if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them.\nSent money, approved a payment, or shared a bank login, bank code or card details? Call your bank or card provider now on the number on your card or statement, even if nothing has left your account.\nMoney arrived that you weren’t expecting, and someone wants it passed on? Don’t send it. Tell your bank now.\nThen open the emergency help page and find “A scam, fraud, or money lost”. It covers how to report it. We can’t promise you’ll get money back.", href: help, next: "Open the emergency help page" },
  ], review: "Recheck through the official provider." },
  { id: 9, title: "Leaving the class chat could mean being excluded", task: "Choose your role. Keep one friend reachable through a channel you already use.", choices: [
    { label: "I am in the chat", action: "Choose muting or leaving in the app guide, agree when a reply can wait and decide how to reach one friend. Check what read receipts reveal and ask before adding anyone to another group.", href: app("whatsapp"), next: "Find group and privacy controls" },
    { label: "I am a witness or need an adult", action: "", href: help, next: "Find support and reporting choices" },
  ], review: "If the exclusion continues, identify a school adult who can help." },
  { id: 10, title: "A gaming friend wants to move into private chat", task: "Start with the game actually used. Check who may send invitations and whether a contact setting is available for this account.", choices: [
    { label: "Choose an invitation setting", action: "Use the game’s own guide to find contact controls. If the account has no suitable control, keep contact in the existing group with known friends while deciding what to do next.", href: "/library/platforms", next: "Find the game’s guide" },
    { label: "Pressure continues or I want help", action: "", href: help, next: "Find official help" },
  ], review: "Check the setting on the actual account before relying on it." },
  { id: 11, title: "Game coins, gifts and surprise charges", task: "Fictional basket: three items at 200 coins each; a fictional 600-coin bundle costs £6. The basket uses one bundle, £6, with no coins left. Different bundle sizes can leave unused coins.", choices: [
    { label: "Before a purchase", action: "Choose who approves purchases on the store account. Write item coins, bundles needed, pounds charged and leftover coins on paper. Leave unknown fees open.", withTool: "Choose who approves purchases on the store account. Use the cost lab for fictional bundles, or write item coins, bundles needed, pounds charged and leftover coins on paper. Leave unknown fees open.", href: guide("room-by-room"), next: "Find console spending controls" },
    { label: "A charge has happened", action: "Find the receipt in the official store account with its adult owner. Use that store’s official purchase support; do not enter payment data here. A support request does not establish a refund.", href: "/library/platforms/game-consoles", next: "Find the store and console guide" },
  ], capability: { slug: "real-cost-lab", label: "Try the existing fictional cost lab" }, review: "Revisit the approval rule before another purchase or account change." },
  { id: 12, title: "Everyone has this app. Are they ready?", task: "First-app example: the young person proposes one useful activity, one freedom and one boundary. Check the provider’s current eligibility separately.", choices: [
    { label: "Try a reversible first-app plan", action: "Use the existing independence planner: prepare one example, choose support and agree a review date. At review, either person can ask to keep, change or end the trial.", href: tool("independence-review"), next: "Plan the trial and review" },
    { label: "Not yet, or eligibility is unclear", action: "Explain what needs to change and agree a date to revisit. Keep a useful connection or shared activity available in the meantime; use the independence planner to plan the next conversation.", href: guide("age-up-cards"), next: "Choose an age-up conversation" },
  ], review: "Come back on the agreed date, or when the app, account or support needs change." },
  { id: 13, title: "Who can see our photo, location or school?", task: "Use an imaginary school photo, without uploading anything. Ask the child before posting. A school crest or sign can identify a place even if location metadata is removed.", choices: [
    { label: "Check audience and visible clues", action: "On paper, list the intended audience and one visible clue. Choose not to post, remove the clue in a copy, or choose a different image. Recheck the actual audience before sharing elsewhere.", href: "/library/platforms", next: "Find the app’s audience controls" },
    { label: "Two homes, or permission is uncertain", action: "Use a fictional example only. If either person does not agree, choose not to post. Discuss the routine privately with a trusted person; this page creates no sharing grant or notification to another home.", href: tool("caregiver-sheet"), next: "Read the adult handover choices" },
  ], capability: { slug: "privacy-review", label: "Try the existing fictional audience preview" }, review: "Recheck on each post. A tool cannot establish who will retain or forward a copy." },
  { id: 14, title: "A game wants a selfie or ID", task: "Fictional prompts: one appears inside an app you opened; another arrives as an unsolicited link. Do not supply a selfie, ID or birth date here.", choices: [
    { label: "The prompt is inside the app", action: "Open the provider’s official help independently. Find who receives the data, why it is requested, retention information and any documented alternative. If any point is unclear, choose ‘could not establish’ and defer. An in-app prompt alone does not establish legitimacy.", href: app("discord"), next: "Read the existing age-check example; use your provider’s official help" },
    { label: "Unsolicited link, or I want to defer", action: "Leave the link unused. Open the service through its usual app or independently found official site and look for the same requirement. Choose a documented alternative if offered, defer the feature, or do not proceed. Do not invent an alternative or send documents through chat.", href: "/library/platforms", next: "Find the provider’s existing guide" },
  ], review: "Before proceeding, read the current notice for the exact account and region with its adult owner. No document is collected or age check performed here." },
  { id: 15, title: "What does a smart speaker, watch or talking toy collect?", task: "Choose a fictional talking toy or location-enabled watch. On paper name the adult account owner, microphone or location access and the official help route. Do not record a child’s details.", choices: [
    { label: "Before buying", action: "Find the maker’s official privacy notice and support: who receives recordings or location, who can access them, and what works without those permissions? If you cannot establish this, defer buying or choose an option without that connection. No device is rated here.", href: guide("room-by-room"), next: "Use the home-device checklist" },
    { label: "Before handing down", action: "With the account owner, find the maker’s official account-removal, deletion and reset instructions. A reset alone does not establish deletion of server copies. If the owner or route cannot be established, defer handover; do not pass on access to location or recordings.", href: guide("room-by-room"), next: "Use the before-handover checklist" },
  ], capability: { slug: "device-handover", label: "Open the existing device-handover guide" }, review: "Recheck before purchase, handover or a permission change. Record ‘could not establish’ rather than assuming a result." },
  { id: 16, title: "My teen wants to earn, sell or become a creator", task: "Use fictional opportunities only. Choose the next task before sharing details or sending money.", choices: [
    { label: "First job", action: "Find the organisation through an independent official route. Check any up-front fee request before proceeding. Leave an uncertain opportunity open.", withTool: "Find the organisation through an independent official route. Check any up-front fee request before proceeding. Use the earnings practice when available; otherwise leave an uncertain opportunity open.", href: guide("scams-money-muling"), next: "Read earnings and money-move warning signs" },
    { label: "Marketplace or sponsorship", action: "Check the platform’s eligibility and payment rules through its official help. Independently establish who made the offer. A request to receive and move money needs a pause and official guidance, even if described as work.", href: guide("scams-money-muling"), next: "Choose the money-request guidance" },
    { label: "Details or money already sent", action: "", href: help, next: "Find official reporting and support routes" },
  ], capability: { slug: "first-earnings-lab", label: "Try the existing fictional first-earnings practice" }, review: "Check each new opportunity independently. Nothing here establishes a job, buyer or sponsor as genuine." },
  { id: 17, title: "The phone is lost or the account is locked", task: "From a second device, choose the situation. Make a paper fallback containing only the provider name, official help route and which adult owns the recovery channel. No passwords or recovery codes.", choices: [
    { label: "Lost phone or tablet", routeGroup: "device", action: "Was someone hurt or threatened, is it happening now, or is a child missing? Call 999.\nUse another phone or computer you trust. Open Find My for an iPhone or iPad, or Find Hub for Android, and mark the device as lost.\nIf it has a SIM, call your mobile network to block it, even if you couldn’t lock the device.\nIf it was stolen, report it to the police on 101. If you see it on the map, tell the police where it is. Don’t go there yourself.\nKeepWise can’t find or lock a device for you." + FREEZE_CARDS, href: lostOrHacked, next: "Open the free lost phone steps" },
    { label: "Locked account or unfamiliar activity", routeGroup: "account", action: "If money has gone, or someone may have your bank login, a bank code or your card details, call your bank now on the number on your card or statement, even if nothing has left your account.\nUse the service’s own account recovery, from a device you trust. Type its address yourself, and never use a link from a message. Start with your email account.\nIf you’re only practising, don’t sign in.", href: lostOrHacked, next: "Open the free hacked account steps" },
  ], review: "Recheck the paper route after an account or device change. Recovery is not guaranteed." },
  { id: 18, title: "They saw violent or explicit material. What do I say?", task: "", choices: [
    { label: "It happened to me", action: "", href: help, next: "Find free official help" },
    { label: "I am worried about someone", action: "", href: help, next: "Find official support" },
  ], review: "" },
  { id: 19, title: "Someone threatens to share a real or fabricated intimate image", task: "", choices: [
    { label: "It happened to me", action: "", href: "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/", next: "Under-18 image: Report Remove (Childline + IWF)" },
    // A18 F12: the emergency page's blackmail help (101 now, don't pay, and CEOP for abuse or grooming), not CEOP alone.
    // The label is the page's own top link. Ben's approved "Go straight to help with threats and blackmail." (CLM-324-046)
    // is only in the joined build, as is its own #child-threatened anchor.
    { label: "I want help for someone else", action: "", href: "/emergency#child-threatened", next: "Something has happened? Free official help, without an account" },
  ], review: "" },
  { id: 20, title: "I passed on the harmful post", task: "", choices: [
    { label: "I passed on a bullying post", action: "Report it to the platform first, using its block and report controls. If that does not resolve it, Report Harmful Content is an optional UK route for ages 13 and over for non-criminal harmful content; it operates on a limited basis and does not take sexual-image reports involving under-18s. Find it through the general official-help link below. " + UNDER_13 + "; outside the UK, use platform reporting and local official support. " + VIOLENCE_999 + "Harassment, threats or hate: UK police 101. Immediate danger in the UK: 999.", href: "/library/platforms", next: "Find the app’s block and report controls first" },
    { label: "It may involve an intimate image", action: "If a nude or sexual image of anyone under 18 is involved, do not save, screenshot, copy, download or forward the image itself. If it shows another child, report it to the police. UK non-emergency: 101; use the GOV.UK police contact options. Outside the UK, use your local police contact route. Immediate danger in the UK: 999. This is a police contact route, not an image-removal service.", href: "https://www.gov.uk/contact-police", next: "Someone else’s image: UK non-emergency police contact options" },
  ], review: "" },
  { id: 21, title: "They won’t tell me, or home isn’t the place to tell", task: "", choices: [
    { label: "I want help from someone outside home", action: "", href: "https://www.childline.org.uk/", next: "Under-19 support: Childline" },
    { label: "I am worried about someone", action: "", href: "https://www.nspcc.org.uk/", next: "Worried about a child: NSPCC Helpline" },
  ], review: "" },
];

/** The legacy playbook namespace is outside ordinary launch. Keep its links preview-only. */
const ordinaryGuides: Record<string, { href: string; next: string }> = {
  "screen-time-sleep": { href: tool("screen-routine"), next: "Make the school-night routine sheet" },
  "room-by-room": { href: "/library/platforms", next: "Find the existing device and app guides" },
  "ai-schoolwork": { href: tool("ai-homework-agreement"), next: "Choose permitted help and source-check steps" },
  "scams-money-muling": { href: help, next: "Find official fraud and reporting routes" },
  "age-up-cards": { href: tool("independence-review"), next: "Plan the next independence conversation" },
};
export function choiceDestination(choice: Choice, preview: boolean) {
  if (!preview && choice.href.startsWith("/library/playbooks/")) {
    return ordinaryGuides[choice.href.slice("/library/playbooks/".length)] ?? { href: help, next: "Find official help" };
  }
  return { href: choice.href, next: choice.next };
}
