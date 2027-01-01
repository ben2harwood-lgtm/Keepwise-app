import { urgentLine } from "../../lib/safety/line-fixes";

/**
 * Safety wording shared word for word with /emergency and the guides, from the lists the emergency pages keep
 * (emergency-pages/practice-fixes/chosen-words-2026-12-26.md, and the newer astra-batches/rolling/shared-words.md). Not yet read by Ben. Never reword a line here on its own:
 * the list changes first, then every page that uses it.
 */
export const SHARED = {
  urgent: urgentLine(),
  police999: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened.",
  police101: "If it isn't an emergency, call the police on 101 now.",
  lockAlert: "Looking for or locking the phone could alert them too.",
  watched: "Could a call or change alert someone you fear? Stop here. Get help privately before non-emergency calls, blocking or changes.",
  thenBank: "Otherwise, if money or bank details may be at risk, call your bank now.",
  device: "Use a phone or computer you trust, that the person you're worried about can't see or control.",
  theft: "Call 999 now if the theft is happening now, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe. In England and Wales, also call 999 if it has only just happened.",
  phoneBank: "If the missing phone has banking apps or payment cards on it, or a bank card was with it, contact each bank, card and payment provider linked to it straight away, whether the phone was lost or stolen. Use another phone and the number on your card or statement. Ask them to secure banking access on the missing phone and suspend its wallet payments. If a physical card is missing too, report it lost or stolen and ask them to block it. Report any payment you don't recognise. Don't wait for the lock to work.",
  otherBanks: "Contact every bank or other financial provider linked to the phone or its number straight away, even if it only sends you codes.",
  theftLater: "For a theft that isn't an emergency, call 101 or report it on your police force's website.",
  map: "Don't go there yourself. If you think it was stolen, tell the police what the map shows.",
  missing: "Call 999 now if they're a young child, may be in danger, or you're not sure. Otherwise call 101 now. You don't have to wait 24 hours.",
  notSure: "If you're not sure, choose \"Yes, or I'm not sure\".",
  adult: "If an adult is doing this, it may be abuse. Don't speak to that person about it. Call the police now: 999 in an emergency, or 101 if it isn't one.",
  notCrime: "Report upsetting messages in the app, and talk to your child about telling the school. If they keep coming, call 101 for advice.",
  worse: "If there are threats, violence or anything that makes you suspect abuse, don't wait for the school or for a reply.",
  /** The short form, only where the two sentences above are on the same screen. */
  policeShort: "If you suspect abuse, blackmail or sexual pressure, call the police now: 999 in an emergency, or 101 if it isn't one. Don't wait for the school.",
  policeFirst: "If you suspect abuse, blackmail or sexual pressure, call the police. Don't wait for the school. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
  otherWorry: "If a child may be unsafe for another reason and it can't wait, contact the police or children's social services where the child lives. In Northern Ireland, contact the Gateway team at the child's Health and Social Care Trust during office hours. For urgent social work help at other times, call the Regional Emergency Social Work Service on 0800 197 9995.",
  tellLead: "If any child may be unsafe, tell the school's safeguarding or child-protection lead today as well, even if your child says no. If that lead may be involved, don't contact them. Ask the police or children's social services who to tell at school instead. Explain who you're telling and why.",
  askChild: "If nobody is at risk, talk to your child first about telling the school.",
  closed: "If nobody is at risk, your child agrees and the school is closed, email now and follow it up on the first day back.",
  staff: "If someone who works at the school may be involved, don't speak to that person about it. If you suspect abuse, there are threats, a child may be unsafe, or there may be a nude or sexual picture of a child, call the police first. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now. If none of that applies, tell the head teacher, unless they may be involved. If they may be involved, follow the school's published procedure for reporting concerns about the head teacher. In Scotland, you can also contact your council's education department.",
  staffPicture: "If someone who works at the school may be involved, don't tell the school first. Call the police now: 999 in an emergency, or 101 if it isn't one.",
  frightened: "If your child is frightened of someone at home or school, find another trusted adult together. Don't tell the person they fear.",
  schoolTells: "Explain that the school may tell the police or social services. In Northern Ireland, the school must seek safeguarding advice if an online incident involves sharing nude or semi-nude pictures, exploitation, coercion or abuse.",
  warning: "Don't open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don't ask a child to show or resend it.",
  alreadyHave: "If you already have it, in a message or on your device, ask the police straight away what to do with it, and don't keep it longer than they tell you to.",
  dontShow: "If a message might have a nude or sexual picture or video of anyone under 18, don't ask your child to open it or show you. They can tell you what happened.",
  noEvidence: "You can report without collecting evidence first. Keep other messages if you can do that without risk.",
  threats: "Is someone threatening you or your child, or pushing for money, pictures or anything else?",
  threatsLink: "Get help with threats and blackmail now.",
  threatsMoney: "If money has already gone, also contact your bank or payment provider as soon as you can do that without risk.",
  beforeCeop: "If you suspect online child sexual abuse or grooming, call the police. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
  ceop: "For suspected online child sexual abuse or grooming, you can also report to",
  notTwice: "If you've already told the police or children's social services, you don't need to tell CEOP as well.",
  reportRemove: "(Childline + Internet Watch Foundation) can help under-18s remove a sexual image or video of themselves that is online.",
  takeItDown: "can help the person pictured stop a sexual image or video spreading on platforms that take part, if they were under 18 when it was taken. That includes one they're worried will be shared.",
  ownCopy: "They need to have it on their own device already. Never get another copy to use it.",
  iwf: "If you already know the public web address, report it to the Internet Watch Foundation at",
  iwfLink: "iwf.org.uk/report",
  iwfWhy: "Don't search for it or open it to find the address.",
  noAddress: "If you don't have the address, report the account in the app. You can still tell the police without a link or a copy.",
  harmfulBullying: "If any of the police warnings in step 2 apply, contact the police first. Otherwise, report the bullying in the app.",
  harmfulPicture: "If any of the police warnings in step 2 apply, contact the police first. Otherwise, report it in the app.",
  harmful: "In the UK, Report Harmful Content, run by SWGfL, offers advice about non-criminal harmful content. If the problem continues, check its reporting page to see whether it covers the app and how long to wait before asking for a review.",
  harmfulAge: "Anyone aged 13 or over can report for themselves. For a child under 13, a parent or guardian can fill in the form for them. The service has limited capacity, may not reply and cannot take reports of sexual images of under-18s.",
  harmfulElse: "Under-19s in the UK can also talk to Childline. Outside the UK, use the app's reporting tools and local official support. Don't wait for an app or a review if someone is in danger.",
  under19: "If you're under 19, you can call Childline free, any time, on 0800 1111, or chat at childline.org.uk.",
  hours: "Opening hours can change, and some lines close over bank holidays and Christmas.",
  meeting: "Is the abuse happening now, or is your child going to meet them, already with them, or missing? Call 999 now. Don't confront the person, and don't arrange a meeting yourself.",
  stillHappening: "Danger, threats of violence or can't stay safe? Scammer there or someone coming for cash, cards or valuables? Get away if you can and call 999 now. Don't risk injury to protect valuables. Live in Scotland or did it happen there? Call 999 now if the scam is happening right now. Use another line if possible. Hang up on the scammer if safe. Can't get through or still connected? If safe, ask someone nearby to call 999.",
  courier: "Your bank or the police will never come to your home to collect money or your card. If safe, don't hand anything over.",
  niScam: "Northern Ireland. Also call 101 if it happened in the last 24 hours, you know the suspect and they live there, someone may be vulnerable or police could preserve evidence or prevent loss.",
  scotland: "Live in Scotland or did it happen there? Call 999 if the scam is happening right now, even if the scammer isn't there with you. Otherwise call Police Scotland on 101 in Scotland or 0300 426 0101 elsewhere in the UK.",
  ongoing: "Elsewhere call 101 for ongoing non-emergency scams.",
  englandScam: "England and Wales. Also call 101 if a crime is about to happen, the suspect is known or easily identified in the UK, or someone may be vulnerable.",
  landline: "Hang up. Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999.",
  vulnerable: "Tell your bank what made it harder to protect yourself when you paid. For eligible UK bank transfers through Faster Payments or CHAPS, if a vulnerability made it significantly harder to protect yourself from this scam when you paid, your bank can't deduct any excess (up to £100) or refuse your claim for gross negligence.",
  ni101: "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  night: "If a child may be unsafe, don't wait for a helpline to open. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now, or contact children's social services where the child lives. In Northern Ireland, that's the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times.",
} as const;

/** The answers to choose from, on the same list. */
export const CRIMES = [
  "Your child has been hurt",
  "Someone has threatened them",
  "Frightening or harassing messages keep coming",
  "They're targeted because of their race, religion, disability, sexuality or being transgender",
  "Someone is pushing them for money, pictures or a meeting",
  "Something makes you suspect abuse",
] as const;

/** Domestic abuse lines, on the same list. Free, day or night, unless it says otherwise. */
export const HOME_LINES = [
  ["England, for women", "0808 2000 247", ""],
  ["England, for anyone, including men: Victim Support", "0808 168 9111", ""],
  ["Scotland, for anyone", "0800 027 1234", ""],
  ["Wales, for anyone", "0808 80 10 800", ""],
  ["Northern Ireland, for anyone aged 18 or over", "0808 802 1414", ""],
  ["Men’s Advice Line", "0808 801 0327", "Monday to Friday, 10am to 5pm"],
] as const;

/** When something gets worse: when to ring 999 and when 101, and only then a step to go back to. */
export const WORSE = `${SHARED.worse} ${SHARED.police999} ${SHARED.police101}`;
