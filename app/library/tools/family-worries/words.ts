import { HOME_ABUSE_HELP } from "../../../../lib/safety/home-abuse-help";
/**
 * Urgent words on What is worrying your family? Rewritten on 26 December after the outside check (A09, A18, A19, A20, B14).
 * PENDING, all in one closed group (worries-help, lib/household/approval.mjs): they show only once every line is approved.
 * Shared subjects use the emergency thread's words (emergency-pages/practice-fixes/chosen-words-2026-12-26.md). Where
 * /emergency, /first-hour, Something's happened or a guide says the same thing, change them together.
 * violence, screen and haveIt are lines Ben has signed for other pages (CLM-421-001, the scam card and the picture help),
 * so they have no new claim. screen shows only while the group is closed; hangUp takes its place. landline has its own
 * pending row since 28 Dec (CLM-422-962): the scam card's signed words failed Astra's landline check.
 */
export const WORDS = {
  practising: "Practising with a made-up situation? Don’t call, sign in or change anything. If this is really happening, follow the steps below now.",
  distress: "Worried about your child? Call 999 now if there may have been an overdose or serious self-injury, or if you can’t keep them from harm. If none of those applies, stay with them and get urgent advice today. Open “Someone needs human help” above.",
  // Before anything that disconnects a device, locks a phone or calls the bank: the shared line.
  abuse: "Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first.",
  // Shared words C (29 Dec), word for word: the watched person first, with the helplines under it, then the screen.
  alert: "Could a call or change alert someone you fear? Stop here. Get help privately before non-emergency calls, blocking or changes.",
  // The rebuilt /emergency page's line above the same numbers (CLM-423-229).
  afraid: "Afraid of someone who hurts or controls you? Use a device they can’t check. For free domestic abuse help at any time of day:",
  hangUp: "Hang up now. Stop replying and don’t send more money. Can the scammer see or control your screen, or did you install an app they suggested? Keep a way to get help. If safe, disconnect that device now. Turn off its Wi-Fi and mobile data. Unplug any network cable from that device. Don’t bank on it.",
  screen: "Can someone see or control your screen? Disconnect that device from the internet now.",
  // Shared words A, word for word (settled 29 Dec; CLM-422-962). It covers the bank, relatives and 101, never 999.
  // It stands in place of the scam card’s
  // signed line (CLM-8321), which Astra failed site-wide. Shown open and closed: the old words must not show either way.
  landline: "Hang up. Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999.",
  scamBank: "Sent money, approved a payment, or shared a bank login, bank code or card details? Did you get a bank code you didn’t expect, or did someone ask you for one? Never share the code. Call your bank or card provider now on the number on your card or statement, or dial 159 yourself if your bank takes part, even if nothing has left your account. Your phone provider may charge for 159.",
  // Shared words D (29 Dec), word for word: the collector and Scotland, then what never to hand over. 101 is its own line,
  // because the landline wait has to come before it (Astra's words batch, F074).
  collector: "Danger, threats of violence or can’t stay safe? Scammer there or someone coming for cash, cards or valuables? Get away if you can and call 999 now. Don’t risk injury to protect valuables. Live in Scotland or did it happen there? Call 999 now if the scam is happening right now. Use another line if possible. Hang up on the scammer if safe. Can’t get through or still connected? If safe, ask someone nearby to call 999.",
  handOver: "Your bank or the police will never come to your home to collect money or your card. If safe, don’t hand anything over.",
  scam101: "In England, Wales or Northern Ireland, if the scam is still happening and it isn’t an emergency, call the police on 101.",
  scamNi: "Then report it, using the links below. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the victim may be vulnerable, or if the police could preserve evidence or prevent a loss.",
  scamNext: "Open the fraud reporting steps for your UK nation",
  // A lost or stolen phone.
  theft: "Call 999 now if the theft is happening now, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe. In England and Wales, also call 999 if it has only just happened.",
  missing: "Is a child missing? Call 999 now if they’re a young child, may be in danger, or you’re not sure. Otherwise call 101 now. You don’t have to wait 24 hours.",
  phoneBank: "If the missing phone or tablet has banking apps or payment cards on it, or a bank card was with it, contact each bank, card and payment provider linked to it straight away, whether the phone was lost or stolen. Use another phone and the number on your card or statement. Ask them to secure banking access on the missing phone or tablet and suspend its wallet payments. If a physical card is missing too, report it lost or stolen and ask them to block it. Report any payment you don’t recognise. Don’t wait for the lock to work.",
  codes: "Contact every bank or other financial provider linked to the phone or its number straight away, even if it only sends you codes.",
  sim: "Ask your mobile network to block the SIM or eSIM, even if you couldn’t lock the device.",
  secure: "From a device you trust, secure your email, device account and banking access.",
  theftReport: "For a theft that isn’t an emergency, call 101 or report it on your police force’s website.",
  map: "If a map shows where it is, don’t go there yourself. If you think it was stolen, tell the police what the map shows.",
  // Calling the police in Northern Ireland, beside each 101.
  ni101: "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  // A locked or hacked account: the warning comes before any account check or bank call.
  watched: "Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you’re afraid of them, get domestic abuse advice first, from a device they can’t check.",
  accountBank: "Otherwise, if money or bank details may be at risk, call your bank now. Use the number on your card or statement, even if nothing has left your account.",
  recover: "From a trusted device, open the provider’s own website or app yourself. If your email may be affected, secure it first. Check recovery details and unfamiliar forwarding rules. Change compromised and reused passwords, sign out other sessions and turn on two-step verification. Follow only the recovery process you started yourself.",
  // A bullying post.
  violence: "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
  police: "Call the police if your child has been hurt, if there are threats, or if frightening or harassing messages keep coming. Call them too if your child is targeted because of their race, religion, disability, sexuality or being transgender, if someone is pushing them for money, pictures or a meeting, or if you suspect abuse. You don’t need to collect evidence first. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn’t an emergency, call the police on 101 now.",
  adult: "If an adult is doing this, it may be abuse. Don’t speak to that person about it. Call the police now: 999 in an emergency, or 101 if it isn’t one.",
  rhcFirst: "If any of the police warnings above apply, contact the police first. Otherwise, report the bullying in the app. In the UK, Report Harmful Content, run by SWGfL, offers advice about non-criminal harmful content. If the problem continues, check its reporting page to see whether it covers the app and how long to wait before asking for a review.",
  rhcAge: "Anyone aged 13 or over can report for themselves. For a child under 13, a parent or guardian can fill in the form for them. The service has limited capacity, may not reply and cannot take reports of sexual images of under-18s.",
  rhcElse: "Under-19s in the UK can also talk to Childline. Outside the UK, use the app’s reporting tools and local official support. Don’t wait for an app or a review if someone is in danger.",
  // A nude or sexual image of a child.
  image: "Don’t open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don’t ask a child to show or resend it.",
  haveIt: "If you already have it, in a message or on your device, ask the police straight away what to do with it, and don’t keep it longer than they tell you to.",
  imagePolice: "If an adult asked a child for the picture or video, or you suspect pressure, blackmail or abuse, contact the police now, even if the child says they agreed. Contact the police too if it shows another child or was shared without everyone pictured agreeing. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn’t an emergency, call the police on 101 now. You can report without seeing the picture or video.",
  policeLink: "The link below is a police contact route, not an image-removal service. Outside the UK, use your local police contact route.",
  // Ordinary choices Astra failed in B14 (E14.20, 96, 138, 140, 142, 169): a muted chat, a game purchase and a teenager's job offer.
  mute: "Mute the chat, and keep the calls you need switched on. In WhatsApp, an @all message can still alert someone who has muted the group, so look for @all in the notification settings and mute that too if you need to. Check whether group calls can still ring. Try it before a school night.",
  purchase: "Choose who approves purchases on the store account. On paper, write down the coins needed, the bundles, the total cost in pounds and any coins left over. If you can’t find out the full cost, don’t buy yet.",
  job: "Don’t pay a fee to get a job. Don’t send ID, bank details or other personal documents while you’re unsure about the offer. Look up the employer yourself and contact them through their official website, not through the details in the message. Ask an adult you trust to help check it.",
  mule: "Never let anyone use your bank account to receive or move their money, even if they call it a job. It could be money from crime, and moving it can be a crime too. If money has already arrived, don’t spend it, move it on or send it back yourself. Already moved some? Stop. Call your bank now, on the number on your card or statement.",
  offer: "For any other offer, check the platform’s age and payment rules in its official help, and confirm for yourself who made the offer.",
  password: "Don’t send any more details either. If you shared a password, change it from a device you trust, everywhere you use it, starting with your email.",
  controls: "Find the app’s block and report controls",
} as const;
/** Free domestic abuse helplines, in the words of the /emergency card, so a corrected number changes in both places. */
export const HELPLINES = [HOME_ABUSE_HELP.ENGLAND, HOME_ABUSE_HELP.ENGLAND_ANYONE, HOME_ABUSE_HELP.SCOTLAND, HOME_ABUSE_HELP.WALES, HOME_ABUSE_HELP.NI].join("\n");
