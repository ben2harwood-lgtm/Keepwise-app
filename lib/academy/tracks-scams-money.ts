/**
 * Academy activities on links, QR codes, changed payment details and scams that offer to get your money back
 * (education-rigour batch L1). New items, not copies of the family course. Every case is made up, and made-up
 * web addresses end in “.example”, an ending used only for pretend. Nothing a family chooses is stored.
 *
 * Methods used (named for the review note): retrieval practice (the recall prompt in each last step), a worked
 * example then a changed setting (transfer cases), implementation intentions (“If ..., then I ...”, Gollwitzer),
 * and teach-back to an adult. Same copy rules as tracks.ts: calm and specific, no fear as the lever, no
 * statistics, no held topics (G2). Facts about reporting routes and rules are in the claims register (CLM-2850 to
 * CLM-2861) with a dated source.
 */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

const addressRule = "Skip https:// or http:// if it’s at the start. In these examples, the site’s name runs up to the next “/”, or to the end if there’s no slash.";

/* ---------- Ages 13 to 14 ---------- */

export const L1_13_14: Activity[] = [{
  id: "read-the-address", title: "Read the address, not the label", pillar: "spot", minutes: 9,
  summary: "After this, you can find the site’s name in a web address, compare it with one you already trust, and say what you’d do when you can’t read it.",
  practice: [
    { kind: "choice", title: "A cinema offer", lead: "Your last ticket from Starlight Cinema says its website is starlight.example. Then this offer lands in a group chat. What do you do?", cards: [{ from: "Group chat (made up)", text: "Starlight Cinema student offer, £3 tickets all month 🎬 Get your ticket: starlight.cinema-deals.example/student" }], options: [
      no("Tap it, because the address starts with “starlight”, so it must be the cinema’s own offer", "The start of an address can say anything. Look just before /student and read the name from the end. If you’ve already opened one like this, stop. If you typed in details or paid, tell an adult you trust now."),
      hmm("Ask the chat if anyone has tried it yet", "Others may be guessing too. Compare the address with the one on your ticket, or look in the cinema’s own app."),
      no("Look for a padlock next to the address, and tap if it’s there", "A padlock doesn’t tell you who runs a site, or that an offer is real. Compare the name with the one on your ticket."),
      ok("The name ends in cinema-deals.example, so skip it", "Yes. That isn’t the address on your ticket. You can leave it there. If you want to check the offer, open the cinema’s own app or type the address from your ticket."),
    ] },
    { kind: "read", title: "What you just did", body: [
      addressRule,
      "The path after it can say anything.",
      "Read the site’s name from the end, like cinema-deals.example. Words to the left, like “starlight.”, can say anything. The whole name has to match, back to a dot or to the start. So notstarlight.example isn’t starlight.example, even though the ending looks the same.",
      "Then compare it with an address you already trust. A different name is a reason to leave it. A matching name is a good clue, but it doesn’t prove an offer is real.",
      "Already opened a link like this? Stop, and don’t type anything else. If you typed in details or paid, tell an adult you trust now. If money or bank details may be at risk, whoever the account belongs to calls the bank first. If the first adult can’t help, try another, such as a teacher.",
    ] },
    { kind: "choice", title: "A trickier one", lead: "A second message has the same offer. Starlight Cinema’s own site is starlight.example. Where does this link go, and what would you do?", cards: [{ from: "Message from a classmate (made up)", text: "it’s legit, I used it: https://starlight.example.tickets-now.example/student" }], options: [
      ok("It goes to tickets-now.example, so I’d leave it", "Yes. Skip https:// and stop before /student. The name ends in tickets-now.example. “starlight.example” is only a label at the start."),
      no("It goes to starlight.example, because I can see it just after https://", "That’s what the link wants you to think. Read the name from the end: tickets-now.example. That isn’t the address on your ticket."),
      ok("I’d leave the link, and use the cinema’s app or the address on my ticket", "Yes. That way you don’t need the link at all. This one goes to tickets-now.example, not the cinema."),
    ] },
    { kind: "choice", title: "One that checks out", lead: "You know the cinema’s own site is starlight.example, because it’s printed on your last ticket. An email about cheap Mondays has a link in it. You’d like to go.", cards: [{ from: "Link in the email (made up)", text: "https://www.starlight.example/offers/mondays" }], options: [
      ok("Leave it, because I’m not sure", "Yes. Leaving a link is always fine. If you still want to go, look in the cinema’s own app."),
      ok("Open the cinema’s app, or type the address from my ticket", "Yes. You can look for the offer there, or ask the cinema. You don’t need the link in the email."),
      hmm("Open it: the name ends in starlight.example", "You read it well. The name matches your ticket. But the words you see in an email can hide a different address. How could you get there without using the link?"),
      no("Decide it goes somewhere else, because “offers/mondays” isn’t the cinema’s name", "That part comes after the “/”, so it only names a page. Look at what comes just before it. You still don’t have to use the link."),
    ] },
    { kind: "choice", title: "When you can’t see the address", lead: "You’re on the bus with a few percent of battery. A friend sends a button that says “Claim your ticket”. You can’t see where it goes. The reading rule won’t work. What do you do?", options: [
      no("Tap it, because your friend sent it and you trust them", "Someone else could be using your friend’s account. If you can’t read where a link goes, leave it. Already tapped and typed something in? Tell an adult you trust now."),
      no("Tap it, then check the address once the page has opened, in case it looks wrong", "By then the page has loaded and may be asking for something. If you’ve already opened one, stop. If you typed in details or paid, tell an adult you trust now."),
      hmm("Reply in the chat and ask your friend what it is", "Good to ask. But someone else could be answering in that chat. How else could you reach your friend?"),
      ok("Leave the button alone, and check with your friend another way", "Yes. You could ask them when you see them at school, or ring a number you already had. You could also look in the cinema’s own app, or just leave it."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Here’s a made-up address: starlight.cinema-deals.example/student. Your ticket says starlight.example. Which part would you compare? Say it, point to it or think it. Then finish: “If I can’t read where a link goes, then I ...” Adult: just listen, then ask “what would you look at next?”", example: ["Example: “If I can’t read where a link goes, then I leave it. I use the app, or an address I already trust.”"] },
    end("compare four made-up addresses with the one on a pretend ticket.", ["Recall: without scrolling up, which part of an address would you compare with one you already trust?", "Come back in a week and try the recall again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Where does it go?", steps: [
    "Your pretend cinema ticket says starlight.example. You don’t need to open your messages or touch a real link.",
    "Read these four made-up addresses: www.starlight.example/offers, then starlight.example.win-now.example, then starlight-tickets.example/student, then notstarlight.example. Which one has the same site name as the ticket? Say it, point to it or think it.",
    "The answer: only the first one matches. The last one ends in the same letters, but there’s no dot before “starlight”, so it’s a different name. A match still doesn’t prove an offer is real, so use an app or address you already trust.",
    "Got a real scam text? An adult you trust can help you report it. Only forward a scam text to 7726 if it has no pictures or videos. It is free.",
    "Make one if-then plan: “If I can’t read where a link goes, then I leave it and use an app or address I already trust.”",
  ] },
  talk: ["Which links do you get most that you can’t easily read?", "If a friend sent you something odd, how could you check it was really them?", "Adult: if your teen gets one wrong, say “that one is tricky, what would you look at next?” and move on. Don’t ask to see their messages. Stop if it turns into a test."],
}];

/* ---------- Ages 15 to 16 ---------- */

export const L1_15_16: Activity[] = [{
  id: "scan-before-you-open", title: "Scan before you open", pillar: "spot", minutes: 8,
  summary: "After this, you can say what to check before you open a QR code, and where to go instead when the check doesn’t settle it.",
  practice: [
    { kind: "choice", title: "A poster at the bus stop", lead: "A poster at the bus stop says “Win 2 festival tickets. Scan to enter.” You point your phone camera at it. Your camera shows an address, and hasn’t opened anything yet. The festival’s own site, printed on its tickets, is meadow-weekend.example. What do you do?", cards: [{ from: "Your camera (made up)", text: "https://win-fest-tickets.example/enter" }], options: [
      no("Open it and look at the page, but don’t type anything into it", "The page could ask you to sign in or install something. Read the address before you open it. If you’ve already typed in a password somewhere like this, open the real app now and change it."),
      hmm("Look for the festival’s name and a company name on the poster", "A good clue to look for. A poster can copy those, so read the address too."),
      no("Enter right away, because a poster in a public place must be from a real company", "Anyone can put up a poster or stick a new code over an old one. Read the address first. If you’ve already typed in a password somewhere like this, open the real app now and change it."),
      ok("Leave it closed: win-fest-tickets.example isn’t the festival’s own site", "Yes. You read the address first, and you never have to open a code. If the prize is real, the festival’s own site should say so. If you’ve already typed in a password somewhere like this, open the real app now and change it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "A QR code can hold a web address or other text, so you can’t tell where it goes by looking. Some phone cameras show the web address before you open it. If yours doesn’t, leave the code alone.",
      "The rule: read it first. You never have to open it.",
      addressRule,
      "Ask if it matches who the poster says it is from.",
      "A match doesn’t prove who put the code there. If a code asks you to pay or sign in, use the official app or ask someone who works there.",
      "If you’ve already paid or typed in bank details, call your bank now, on the number on your card. Tell an adult you trust too. That can be a teacher or someone else outside your home.",
    ] },
    { kind: "choice", title: "A sticker on the café table", lead: "In a café, a sticker on your table says “Scan to order and pay”. Your camera shows brightbean.example/pay, and the café is called Bright Bean. The name matches, and staff are at the counter. You’re hungry. What do you do?", options: [
      ok("Show the staff the address, and use it if they say yes, that’s ours", "Yes. You asked about the exact address, not just whether they use codes. If they’re not sure, leave the sticker and order at the counter."),
      no("Pay, because the name matches the café", "The name isn’t enough, because a sticker can be stuck over the real one. Ask the staff to check the address, or order at the counter. If you’ve already paid through a code that worries you, call your bank now, on the number on your card."),
      ok("Skip the code and order at the counter", "Yes. That’s always fine, and you still get your lunch."),
      no("Pay if the sticker is flat, with no other sticker under it", "A neat copy can look flat too, so it doesn’t settle it. Ask the staff to check the address, or order at the counter. If you’ve already paid through a code that worries you, call your bank now, on the number on your card."),
    ] },
    { kind: "choice", title: "A code in an email", lead: "Later, you open an email on a laptop. It says it’s from your bank (made up), and it has a code and the words “Scan to confirm your account”. Your phone camera shows bank-confirm.example/login, and hasn’t opened it. What do you do?", options: [
      no("Open it on your phone, because it’s a different device from your laptop", "A different device doesn’t change who owns the address. Don’t sign in through a code or link in a message. If you’ve already signed in, call your bank now, on the number on your card."),
      ok("Leave the code. Open your bank’s own app, or call the number on your card", "Yes. Your own app or the number on your card is a route the message didn’t pick for you. If you’ve already typed in bank details, call that number now, and tell an adult you trust."),
      no("Search for the bank’s name and use the first result", "Search results can include adverts that look like the real thing. Open the app you already have."),
      no("Forward the email to a friend and ask what they think", "Asking for help is a good idea, but don’t forward the email or its code. Tell an adult you trust what it says instead. Open your bank’s own app yourself to check."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "What do you check before you open a QR code? Then finish: “If a QR code asks me to pay or sign in, then I ...” Say it, point to it or think it.", example: ["Example: “If a QR code asks me to pay or sign in, then I leave it and use the official app, or ask someone who works there.”"] },
    end("read two made-up codes.", ["Recall: without scrolling up, think of two things to check before you open a QR code.", "Come back next week and see if you still remember them. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Read two codes", steps: [
    "Choose an adult you trust to try this with. You don’t need to go out or scan anything.",
    "Read these two made-up previews. A library poster shows townlibrary.example/events. A car park sign shows quick-pay-now.example/park.",
    "For each one, choose what you’d check, and what you’d use instead of the code.",
    "If you see a real code this week, you don’t need to scan it or open it.",
    "Agree one if-then: “If a QR code asks me to pay or sign in, then I leave it and use the official app, or ask someone who works there.”",
  ] },
  talk: ["Where do you see QR codes most?", "What would make you ask someone before you scanned?", "Adult: if your teen says they’ve opened one already, say “thanks for telling me.” If anyone is in immediate danger or someone is threatening violence, call 999 now. In Scotland, also call 999 if the scam is happening right now, even if the scammer isn’t there with you. If you or your teen are afraid of someone who may be watching their phone or accounts, don’t change anything yet. Open the help near the top of this page first. Otherwise, if they installed something, disconnect that device from the internet first, use another one for the next steps, and get help to check it. If they paid, or typed in card or bank details, help them call the bank now, on the number on their card. If they typed in a password or a code, help them open the real app, change the password there and anywhere else they used it, and sign out other devices. Look away while they type. If money has gone, contact the bank first. Then report it. If the scam is still happening in England, Wales or Northern Ireland, call the police on 101 now. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. In Scotland, report all other fraud on 101. In Northern Ireland, also call 101 if it happened within the last 24 hours, your teen may be vulnerable, which can be because of their age, you know the suspect and they live in Northern Ireland, or the police could prevent a loss or secure evidence. For other fraud in England, Wales or Northern Ireland, call Report Fraud on 0300 123 2040. Stop if it turns into a lecture."],
}];

/* ---------- Ages 17 to 18 ---------- */

/** Said to anyone aged 17 or 18 who has really lost money. The adult lessons use the same sentences. */
export const REPORT_17_18 = "Has this really happened? Call your bank first, then report it. In England, Wales and Northern Ireland, call Report Fraud on 0300 123 2040. In England or Wales, if the person targeted is 17 or under, has a disability or mental health problems, or may be vulnerable, they can call the police on 101 now instead for help with the report. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss. In Scotland, call Police Scotland on 101.";
export const STILL_HAPPENING_17_18 = "Is a scam still happening? Call 999 now if the scammer is there with you, or if someone is coming to collect cash, cards or valuables. If safe, don’t hand anything over. Use a different phone line if you can, because the scammer may still be on the landline. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. In England, Wales or Northern Ireland, if the scam is still happening and it isn’t an emergency, call the police on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.";

export const L1_17_18: Activity[] = [{
  id: "new-bank-details", title: "“We’ve changed our bank details”", pillar: "spot", minutes: 8,
  summary: "Already paid, or shared bank details? Call your bank now on the number on your card. This lesson can wait. After this, you can check a message that asks you to pay a different account, using a number you already had, and pay once it’s confirmed.",
  practice: [
    { kind: "choice", title: "The rent email", lead: "You share a rented house. Rent is due Friday. An email lands in the same thread as last month’s. What do you do?", cards: [{ from: "Lettings desk (made up)", text: "Hi all, we changed bank last week. Please send this month’s rent to the new account below instead of the old one. Thanks, Lettings desk" }], options: [
      no("Reply asking “is this right?” and pay once they have replied yes", "It feels like checking. But a reply can reach the scammer, even in an email thread you know, and they can say yes. Hold the payment, and check in a way that doesn’t use the email."),
      hmm("Check the sender’s email address matches the agency’s usual one, and the logo and wording", "Worth a look. But addresses can be copied, and a real account can be taken over. Hold the payment, and check in a way that doesn’t use the email."),
      no("Send a small amount first to test whether the new account works", "A test payment still sends money to whoever owns that account. Check first, then pay. Already sent it? Call your bank now on the number on your card."),
      ok("Hold the payment and phone the agency on the number in your tenancy agreement", "Yes. You had that number before this message came. Ask them to confirm both the old and the new account details. If you can’t reach them, or something still doesn’t fit, don’t pay yet."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "A change to where money goes is a new request, even when it arrives in an old email thread. A name you know and a thread you trust don’t make it checked.",
      "Check it using a phone number you already had, not one from the message. Do it before you pay.",
      "Ask them to confirm both the old and the new details. If you can’t check, wait.",
    ] },
    { kind: "choice", title: "Your housemates already paid", lead: "The email went to all of you. Two housemates paid the new account this morning. You haven’t. The only phone number in the email is the one in its signature. What do you do?", options: [
      no("Call the number in the email signature, because it’s the only number you have for them, and it’s quick", "It’s quick, but it’s the number the message gave you, so it can’t check the message. First tell your housemates, so anyone who has paid can call their bank now. Then find the agency another way."),
      ok("Tell your housemates now so they can call their banks. Hold your own payment, then find the agency another way", "Yes. Tell them first, because time matters. Anyone who has paid, or shared card or bank details, should call their bank straight away on the number on their card. They can also dial 159 themselves, if their bank takes part. 159 will never call you. After the bank, they should report it. In England or Wales, call Report Fraud on 0300 123 2040. In England or Wales, if the person targeted is 17 or under, has a disability or mental health problems, or may be vulnerable, they can call the police on 101 now instead for help with the report. In Scotland, call Police Scotland on 101. In Northern Ireland, call the police on 101, because they paid today. Then check with the agency. Use your tenancy agreement, or its own website typed in yourself."),
      hmm("Hold your own payment, and leave your housemates to sort theirs", "Holding yours is right. They may not know there’s a problem, and time matters. Tell them now, so they can call their bank on the number on their card."),
    ] },
    { kind: "choice", title: "A friend’s new account", lead: "Later, a friend who is organising a group trip sends a message in your chat. It’s from their usual account. What do you do?", message: { from: "Friend organising the trip (made up)", text: "sorry, my banking app is playing up. can everyone send the £60 to my mum’s account instead? details below" }, options: [
      hmm("Reply in the chat: “is this really you?”", "A fair question. But if someone has taken over the account, they can answer “yes”. Hold the payment, and use a way that isn’t this chat."),
      no("Pay it, because it’s a friend and you know their mum very well and the amount is small", "You trust your friend. But if someone has taken over their account, the message isn’t from them. Hold the payment, and check another way. Already paid? Call your bank now on the number on your card."),
      ok("Leave the chat and phone your friend on the number you already had. Check the details before you pay", "Yes. Hold the payment until you’ve spoken. Even a voice note sent in the chat could reach whoever took over the account. If your friend didn’t send the message, warn the others now, in a way that isn’t this chat. Anyone who has paid should call their bank straight away."),
    ] },
    { kind: "choice", title: "Your driving instructor", lead: "A month later your driving instructor, Kes, texts you new bank details. You ring the number you saved when you booked your first lesson. Kes answers and reads out the same details. Your bank app says the name matches. What do you do?", options: [
      no("Keep paying the old account, because new details are always a warning", "New details are a reason to check, and you did. The old account may be closed. Look at what your call told you."),
      ok("Pay the new account, and save the details for next time", "Yes. People do change banks. You checked on a number you already had, and Kes confirmed it."),
      ok("Ask Kes to show you the details at your next lesson, then pay", "Yes. That’s fine too, if Kes is happy to wait. Asking in person is another good check."),
      hmm("Text back to ask if the details are right, and wait for a second yes", "Waiting is fine. But anyone who has the phone could answer a text, so a second yes adds nothing to your call. What did the call already tell you? If you’d still like to be sure, ask Kes in person."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it aloud, or think it through on your own. How would you check a message that asks you to pay a different account? Then finish: “If someone changes where I should pay, then I ...”", example: ["Example: “If someone changes where I should pay, then I hold the payment and check it with a number I already had. If I can’t check, I wait.”"] },
    end("plan where you’d find a number you can trust for three made-up bills.", ["Recall, aloud or in your head: where should the number you check with come from?", "Come back next month and try it again. Your practice answers aren’t saved.", STILL_HAPPENING_17_18, REPORT_17_18]),
  ],
  mission: { title: "Your trusted numbers", steps: [
    "Use three made-up bills: rent, a phone contract and a driving instructor.",
    "For each one, decide where you’d find a number you can trust. It could be in a contract, a letter, or on the firm’s own website, typed in yourself.",
    "Finding the numbers for your own bills is optional. Keep them somewhere only you can see. You don’t have to show anyone who you pay.",
    "If you save your bank’s phone number, save only that phone number, never your card number, PIN or security code. You can also dial 159 yourself, if your bank takes part. 159 will never call you.",
    "Choose one if-then: “If someone changes where I should pay, then I hold the payment and check it with a number I already had. If I can’t check, I wait.”",
  ] },
  talk: ["Where would you look for a number you can trust?", "What would you say if a friend asked you to pay someone else’s account?", "If you’re helping: use the made-up bills, and don’t ask who they pay. If the plan has a gap, say “good find, let’s fix that one” and leave it there. Stop if it feels like a test."],
}, {
  id: "money-back-offer", title: "“We can get your money back”", pillar: "spot", minutes: 8,
  summary: "Lost money, or shared bank details? If your bank doesn’t know yet, call it now on the number on your card. This lesson can wait. It isn’t your fault. After this, you can say who to contact first after a loss, turn down a stranger who offers to get money back, and tell that apart from your bank’s own message.",
  practice: [
    { kind: "choice", title: "The offer", lead: "Last week you paid £90 for concert tickets that never came. A message arrives out of the blue. What do you do?", cards: [{ from: "Message from an unknown account (made up)", text: "We’re a recovery team. We know about your £90 loss and can get it back today. Send a £25 admin fee first to release it." }], options: [
      hmm("Block the account and carry on", "Blocking is a good step. If your bank doesn’t know about the £90 yet, call it now on the number on your card."),
      no("Reply to ask how they know about your loss", "It’s natural to wonder. But replying keeps the chat going, and their answer won’t show who they are. Stop replying and don’t pay. If your bank doesn’t know about the £90 yet, call it now on the number on your card."),
      no("Pay the fee, because £25 to get back £90 is a good deal and you can’t afford to lose it", "Wanting your money back makes sense. But the fee may go too, and they may ask for more. Stop replying and don’t pay. If your bank doesn’t know about the £90 yet, or you’ve paid the fee, call it now on the number on your card."),
      ok("Stop replying and don’t pay. Call your bank on the number on your card", "Yes. An unexpected offer to get your money back for a fee is a warning sign of another scam. Real help starts with your bank. If you’d like company, ask someone you trust to be with you when you call."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "People who have lost money can be targeted again. An unexpected offer to get your money back for a fee is a warning sign of another scam. It isn’t your fault.",
      "They may know the date or the amount. That doesn’t show who they are. A fee, or a request for your card details or a code, are the clues to stop.",
      "Real help starts with your bank. You don’t pay a stranger first. If you’re 17, an adult you trust can help you make the call.",
      "You can stop this lesson at any point. If you may hurt yourself, call 999 now. If this has left you very low, you can call Samaritans free, any time, on 116 123.",
    ] },
    { kind: "choice", title: "Who first?", lead: "You haven’t told your bank about the £90 yet. Where do you start?", options: [
      no("Post about it online to warn others and see if anyone can help with it", "It’s natural to want to warn others. But scammers can read what you post, and may offer to “help”. Call your bank first, on the number on your card."),
      ok("Your bank first, on the number on your card, or 159 if your bank takes part. Then report it", "Yes. Dial 159 yourself: 159 will never call you. The sooner your bank knows, the more it may be able to do. Then report it. In England, Wales and Northern Ireland, report fraud to Report Fraud at reportfraud.police.uk or on 0300 123 2040. In England or Wales, if the person targeted is 17 or under, has a disability or mental health problems, or may be vulnerable, they can call the police on 101 now instead for help with the report. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss. In Scotland, call Police Scotland on 101. Some bank transfer scams are covered by refund rules, with limits and exceptions. Ask your bank to explain its decision. If you disagree, you can complain."),
      hmm("Report it to the police first, because it’s a crime", "Reporting helps and you should do it. Your bank is the one that can try to stop a payment, so call it first, on the number on your card."),
    ] },
    { kind: "choice", title: "A code on a call", lead: "A day later, someone phones. They know your name and the £90. What do you do?", message: { from: "Caller (made up)", text: "To release your refund we’ve just texted you a 6-digit code. Read it out so we can prove you can receive the money." }, options: [
      no("Read it out, because it’s only to receive money and you want it back", "A code like this can let someone into your account, or approve a payment. Never read one to a caller. Already read it out? Hang up, and call your bank now on the number on your card. Use a different phone line if you can. If you call your bank on the landline the caller rang, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the caller."),
      no("Ask them to send the code to your email instead, so you can check it", "That keeps the call going, and the code would still be private. Hang up, and call your bank yourself on the number on your card. Use a different phone line if you can. If you call your bank on the landline the caller rang, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the caller."),
      hmm("Hang up and leave it there", "Hanging up is right, and the code stays with you. Call your bank too, on the number on your card, so it knows someone is calling about your loss. If you’ve already shared a code, call your bank now, and tell it about the code first. Use a different phone line if you can. If you call your bank on the landline the caller rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the caller."),
      ok("Hang up, then call your bank yourself", "Yes. Use a different phone line if you can. If you call your bank on the landline the caller rang, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the caller. Call your bank on the number on your card, or dial 159 yourself if your bank takes part. If you shared a code, approved anything or sent money, say that first."),
    ] },
    { kind: "choice", title: "A message inside your bank app", lead: "Your bank opened a case when you rang about the £90. Two days later you open the bank app yourself, the way you always do. There’s a new message in it. What do you do?", cards: [{ from: "Your bank, inside its app (made up)", text: "We’re looking into your £90 ticket payment. Please add your order confirmation here by Thursday. There is no fee." }], options: [
      ok("Check it matches the case you opened, then add the confirmation in the app", "Yes. You opened the app yourself, the case is yours, and it asks for no fee and no code. This is what real help can look like."),
      no("Ignore it, because messages about getting money back are always scams", "That fits the stranger’s message. This one is in your own app, about a case you opened. Look at what it asks for, and what it doesn’t. If you’re not sure, ring the number on your card."),
      ok("Call the number on your card to ask if the message is real", "Yes. That’s a good extra check. If your bank says it’s real, add the confirmation in the app by Thursday."),
      no("Send the confirmation to the recovery team as well, to speed things up", "They are strangers, and your order has your details on it. Send it only to your bank, in its own app or on the number on your card. Never share a password, PIN or code."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it aloud, or think it through on your own. What would you do if someone offered to get your money back? Then finish: “If someone offers to get my money back, then I ...”", example: ["Example: “If someone offers to get my money back, then I stop, don’t pay or share a code, and call my bank on the number on my card. If I’ve already paid or shared a code, I tell the bank that first.”"] },
    end("practise your first-hour steps with a made-up loss.", ["Recall, aloud or in your head: who do you call first after a loss?", "Come back in a week and try it again. Your practice answers aren’t saved.", STILL_HAPPENING_17_18, REPORT_17_18, "If you may hurt yourself, call 999 now. If this has left you very low, you can call Samaritans free, any time, on 116 123."]),
  ],
  mission: { title: "Your first-hour plan", steps: [
    "Has this really happened? If you’re in immediate danger, call 999 now. If you’re afraid of someone who may be watching your accounts, start with “Need help now?” on this page. Otherwise, if your bank doesn’t know yet, call it now. The practice can wait.",
    "For practice, open the first-hour guide and use a made-up £90 loss. Who would you call first, and where would that number come from? Say it, write it or think it.",
    "Find your bank’s customer service phone number on your card or statement. If you save it, save only that phone number, never your card number, PIN or security code. You can also dial 159 yourself, if your bank takes part. 159 will never call you.",
    "Choose one if-then: “If someone offers to get my money back, then I stop, don’t pay, and call my bank on the number on my card.”",
  ], link: { href: "/first-hour", label: "Open: the first hour after a scam" } },
  talk: ["What help would you want after losing money?", "What would help you feel OK asking for it?", "If you’re helping and they say it has happened, say “Thank you for telling me. You haven’t done anything wrong. Would you like help to call your bank now?” Don’t ask how it happened. If the talk gets heated, stop talking, but still make that offer."],
}];

/* ---------- Adults ---------- */

export const L1_ADULTS: Activity[] = [{
  id: "changed-payment-details", title: "A change to who gets paid", pillar: "spot", minutes: 8,
  summary: "Already paid, or shared bank details? Call your bank now on the number on your card. This lesson can wait. After this, you can check a request to pay a different account before any money moves, and pay once it’s confirmed.",
  practice: [
    { kind: "choice", title: "The final invoice", lead: "A builder is finishing your kitchen. An email arrives in the same thread as the quote and the earlier invoices. What do you do?", cards: [{ from: "Builder (made up)", text: "Hi, final invoice attached. We’ve changed banks, so please pay the new account below. Many thanks" }], options: [
      ok("Hold the payment and ring the builder on a number you’ve reached them on before", "Yes. You already know that number reaches the builder, and it didn’t come from this email. Ask them to confirm both the old and the new account details. A number on an emailed quote is weaker, because someone may have changed that too."),
      no("Reply asking them to confirm the new account", "A reply can reach the scammer, even in an email thread you know. Leave the email, and ring them on a number you’ve used before."),
      hmm("Check the invoice looks like the earlier ones", "A good thing to compare. A copy can look the same, so ring them too, on a number you’ve used before."),
      no("Pay a small part now to the new account and the rest after they confirm", "Part of a payment still goes to whoever owns the account. Check first."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "A change to where money goes is a new request, even when it arrives in an old email thread. A familiar name, amount and thread don’t make it checked.",
      "Check it using a phone number you already trust, such as one you’ve reached them on before. Don’t use one from the message. If the message came from that number, find another way to check.",
      "Ask the firm to confirm both the old and the new details. If you can’t check, wait.",
    ] },
    { kind: "choice", title: "Helping your mother", lead: "Your mother is paying her gardener and has a text from his usual number. She wants to pay now, and says he’s waiting. The only number she has for him is the one that texted. What do you suggest?", message: { from: "Gardener’s usual number (made up)", text: "Hi, my bank card’s been stopped. Can you pay the £180 into my brother’s account instead? New details below" }, options: [
      no("Pay it now, because it’s from his usual number and she says he is waiting for it", "A number can be copied, and phones get taken over. The text doesn’t show who sent it. What could she do that doesn’t use his phone?"),
      ok("Suggest she holds the payment until she can ask him in person", "Yes. She knows him, so asking him face to face doesn’t depend on his phone. It’s her money, so she decides when to pay."),
      no("Ask her to text back and check that it’s really him who answers", "It feels like checking. But if someone else has his phone, they can text back too. She could wait and ask him in person."),
      hmm("Ask her to ring him on that number before she pays", "It’s natural to want to hear his voice. But this number may be the problem, and a voice can be copied. How could she check without using his phone?"),
    ] },
    { kind: "choice", title: "A call from the solicitor’s office", lead: "A larger payment, the deposit on a house. Someone calls from what sounds like your solicitor’s office, and gives you a new sort code and account. What do you do?", options: [
      no("Write down the new details and pay, because they clearly know all the case details", "Knowing the case details doesn’t show who is calling. Hang up and call the firm on a number you already had. Use a different phone line if you can. If you call the firm on the landline the caller rang, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the caller."),
      ok("Say thanks, hang up, and call the firm back on a number you already had", "Yes. Use a different phone line if you can. If you call the firm or your bank on the landline the caller rang, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the caller. You can also use the number on the firm’s own website, if you type the address in yourself. Already paid, or shared bank details? Call your bank first, straight away, on the number on your card, or dial 159 yourself if your bank takes part. 159 will never call you. Then report it. The last step says who to call."),
      hmm("Ask the caller to email the details", "That adds another message from the same source. Hang up and call the firm on a number you already had. Use a different phone line if you can. If you call the firm on the landline the caller rang, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the caller."),
    ] },
    { kind: "choice", title: "The choir’s new account", lead: "Your choir emails to say yearly fees now go to a new account. You ring the treasurer on the number from last year’s form. She confirms the old and new details. Your bank app says the name matches. What do you do?", options: [
      hmm("Wait and see whether other members pay first", "No harm in asking around. But others may not have checked, and you have. What did the call tell you?"),
      no("Pay the old account, because changed details are never to be trusted", "Changed details need a check, and you’ve done one. The old account may be closed. Go by what the treasurer confirmed."),
      ok("Pay the new account, and tell the choir how you checked", "Yes. It was confirmed on a number you already had. Real changes happen, and a good check lets you get on with it."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Say it aloud, or think it through on your own. How would you check a change of account? Then finish: “If someone changes where I should pay, then I ...”", example: ["Example: “If someone changes where I should pay, then I hold the payment and check through a contact I already trust. If I can’t check, I wait.”"] },
    end("write down the real number for the next firm you’re due to pay.", ["Recall, aloud or in your head: where should the number you check with come from?", "Next time a bill arrives, glance at the account first. Your practice answers aren’t saved.", "Is a scam still happening? Call 999 now if the scammer is there with you, or if someone is coming to collect cash, cards or valuables. If safe, don’t hand anything over. Use a different phone line if you can, because the scammer may still be on the landline. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. In England, Wales or Northern Ireland, if the scam is still happening and it isn’t an emergency, call the police on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.", "Has this really happened? Call your bank first, then report it. In England, Wales and Northern Ireland, call Report Fraud on 0300 123 2040. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss. In Scotland, call Police Scotland on 101."]),
  ],
  mission: { title: "Know the number before you need it", steps: [
    "Pick a day this week, and one person or firm you’ll pay in the next month.",
    "On that day, find a number for them that you trust, such as one you’ve reached them on before or the one on their own website. Type the address in yourself.",
    "You can keep this plan to yourself. If you choose to practise with someone, use the made-up builder and leave out your own payments.",
    "Choose one if-then: “If someone changes where I should pay, then I hold the payment and check through a contact I already trust. If I can’t check, I wait.”",
  ], link: { href: "/first-hour", label: "Open: the first hour after a scam" } },
  talk: ["What would help you pause before paying a changed account?", "How could someone check a bill without sharing private details?", "Facilitator: if someone gets one wrong, say “that one is built to fool careful people, what would you check next?” and move on. Stop if anyone feels embarrassed."],
}, {
  id: "money-back-and-routes", title: "Offers to get money back, and where to go first", pillar: "spot", minutes: 8,
  summary: "Lost money, or shared bank details? If your bank doesn’t know yet, call it now on the number on your card. This lesson can wait. After this, you can say who to contact first after a loss, turn down a stranger’s offer to get money back, and use a real route when there is one.",
  practice: [
    { kind: "choice", title: "A second message", lead: "Last week you paid £120 by bank transfer for a second-hand bike that never turned up. Now a message arrives. What do you do?", cards: [{ from: "Recovery service (made up)", text: "We have your case details: £120, last Tuesday. We can recover it, no risk to you. Send a £30 processing charge to begin." }], options: [
      no("Ask for a letter or a company number", "Asking keeps the conversation going, and they have answers ready. Stop replying and don’t pay. If your bank doesn’t know about the £120 yet, call it now on the number on your card."),
      no("Pay, because they know the amount and the date", "Details like these can come from many places. They don’t show who is writing. Stop replying and don’t pay. If your bank doesn’t know about the £120 yet, call it now on the number on your card."),
      ok("Don’t reply or pay. Call your bank on the number on your card, or 159 if your bank takes part", "Yes. An unexpected offer to get your money back for a fee is a warning sign of another scam. Real help starts with your bank."),
      hmm("Block the sender and leave it there", "Blocking is a good step. If your bank doesn’t know about the £120 yet, call it now on the number on your card."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "People who have lost money can be targeted again. An unexpected offer to get your money back for a fee is a warning sign of another scam.",
      "Is a scam still happening? Call 999 now if the scammer is there with you, or if someone is coming to collect cash, cards or valuables. If safe, don’t hand anything over. Use a different phone line if you can, because the scammer may still be on the landline. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. In England, Wales or Northern Ireland, if the scam is still happening and it isn’t an emergency, call the police on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
      "The sooner your bank knows, the more it may be able to do. 159 connects you to your own bank, if your bank takes part. Dial it yourself: 159 will never call you. Real help doesn’t start with a fee to a stranger.",
    ] },
    { kind: "choice", title: "Which route?", lead: "You paid the bike seller by bank transfer. You live in Wales. After you call the bank, who do you report it to?", options: [
      ok("Report Fraud, at reportfraud.police.uk or on 0300 123 2040", "Yes. In England, Wales and Northern Ireland, report fraud to Report Fraud at reportfraud.police.uk or on 0300 123 2040. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss. In Scotland, call Police Scotland on 101. Some bank transfer scams are covered by refund rules, with limits and exceptions. Ask your bank to explain its decision. If you disagree, you can complain."),
      no("Nobody, because the bank has the details now", "Reporting helps police link cases, and your bank may ask for the reference. An online report can take around 20 minutes. Call your bank first."),
      hmm("Post a review on the seller’s page", "It’s natural to want to warn others. A review doesn’t report it, though, and scammers can read what you post. Keep your payment and case details private, and use the reporting route."),
    ] },
    { kind: "choice", title: "When it’s unclear", lead: "A different case. You live in Wales and the seller says they’re in Scotland. You’re not sure which route to use. What do you do?", options: [
      hmm("Wait until you know for sure where the seller is, before you do anything at all", "You may not find out, and you don’t need to. Call your bank first, then report to Report Fraud."),
      ok("Call your bank, then report it to Report Fraud", "Yes. Your bank doesn’t need to wait. You live in Wales, so start with Report Fraud, at reportfraud.police.uk or on 0300 123 2040. What the seller says about where they are doesn’t prove where the crime happened. If you live in Scotland, or know the crime happened there, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK."),
      no("Ask the seller where they are and report there once they say", "A scammer’s answer won’t help, and you don’t need it to start. Call your bank, then report it to Report Fraud, because you live in Wales."),
    ] },
    { kind: "choice", title: "Your bank says no", lead: "You complained because your bank wouldn’t refund the £120. Its final letter says no again. It also says you can take your complaint to the Financial Ombudsman Service, for free. What do you do?", options: [
      no("Bin it, because any offer to look at lost money is another scam", "That rule was for strangers who want a fee. This letter is about a complaint you made, and it asks for no money. If you’re not sure it’s real, ring your bank on the number on your card. Then go to the ombudsman’s own website yourself."),
      hmm("Ring the number on your card to ask if the letter is real", "A fair check, and never wrong. If it’s real, go on to the next step. The letter gives you a time limit."),
      no("Pay a claims firm to do it, because they’ll know the right words to use", "You don’t need to pay anyone to use the ombudsman. You can do it yourself, or ask a friend to help."),
      ok("Go to financial-ombudsman.org.uk yourself and send your complaint there", "Yes. The Financial Ombudsman Service is free to use. You normally have 6 months from the date on your bank’s final letter. If you’ve missed it, ask if an exception applies. It may or may not agree with you."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Say it aloud, or think it through on your own. What would you do after a loss, in order? Then finish: “If a stranger offers to get my money back, then I ...”", example: ["Example: “If a stranger offers to get my money back, then I stop, don’t pay, and call my bank on the number on my card. Then I report it.”"] },
    end("open the first-hour guide and find your bank’s phone number.", ["Recall, aloud or in your head: who do you call first after a loss?", "Come back in a month and check the number you found is still right. Your practice answers aren’t saved.", "If you may hurt yourself, call 999 now. If this has left you very low, you can call Samaritans free, any time, on 116 123."]),
  ],
  mission: { title: "Your first-hour page", steps: [
    "Has this really happened? If you’re in immediate danger, call 999 now. If you’re afraid of someone who may be watching your accounts, start with “Need help now?” on this page. Otherwise, if your bank doesn’t know yet, call it now. The practice can wait. For practice, choose a time this week and open the first-hour guide.",
    "Find your bank’s customer service phone number on your card or statement. If you save it, save only that phone number, never your card number, PIN or security code. You can also dial 159 yourself, if your bank takes part. 159 will never call you.",
    "You can keep this to yourself, or choose to tell someone where the guide is. No blame: these scams are built to fool careful people.",
    "Choose one if-then: “If a stranger offers to get my money back, then I stop, don’t pay, and call my bank on the number on my card.”",
  ], link: { href: "/first-hour", label: "Open: the first hour after a scam" } },
  talk: ["After your bank, who or what could support you?", "What would help you feel OK asking for support?", "Facilitator: if someone shares a loss, say “Thank you for telling me. You haven’t done anything wrong. Would you like help to call your bank now? You stay in charge.” Don’t ask how it happened. If it feels too heavy, stop the practice, but still make that offer."],
}];
