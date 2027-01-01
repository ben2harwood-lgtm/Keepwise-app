/** Academy, ages 17 to 18, and adults. Copy rules: see tracks.ts. */
import { end, hmm, no, ok } from "./steps";
import { REPORT_17_18, STILL_HAPPENING_17_18 } from "./tracks-scams-money";
import type { Step } from "../../components/course/types";
import type { Activity } from "./tracks";

/* ---------- Ages 17 to 18 ---------- */

/** Shared note for a helper, and the return hook, for the 17-18 track. The hook stores nothing: it is a prompt to think back. */
const NOTE_17_18 = "If someone is helping you, they can ask what made a wrong answer look right. Asking someone you trust for help is never wrong. Stop if it gets tense. Your practice answers aren’t saved.";
const THINK_BACK = "If you’ve done the payments activity, think back first: what do you check before you pay someone new? Now try this.";
/** The same reporting advice, for someone helping a relative: the relative's own bank comes first. */
const REPORT_FOR_A_RELATIVE = REPORT_17_18.replace("Has this really happened? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. Then report it.", "Has a relative shared a code, or sent money? If someone who hurts or controls them could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, did someone ring them? They should hang up. If the caller rang their landline, they should use a different phone line. If they can’t, they should wait at least 15 minutes, then ring someone else whose voice they know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Then help them call their own bank straight away, on the number on their card, and report it.");
/** And the same emergency advice, about the relative. It comes before the bank and the report. */
const STILL_HAPPENING_FOR_A_RELATIVE = STILL_HAPPENING_17_18.replace(/there with you/g, "there with them").replace("If safe, don’t hand anything over.", "If safe, they shouldn’t hand anything over.");
const done17 = (mission: string, back: string, recall: string[] = []): Step => end(mission, [
  ...recall,
  "Look back at your if-then. Say it aloud, or think it through on your own. You can skip this.",
  `Next time you open Academy: ${back}`,
  NOTE_17_18,
]);

export const AGES_17_18: Activity[] = [{
  id: "payment-apps", title: "Payment apps and requests", pillar: "spot", minutes: 10,
  summary: "Already paid, or shared bank details or a code? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. This lesson can wait. After this, you can check who you’re paying, hold a payment you can’t check, and pay a real request once it checks out.",
  practice: [
    { kind: "choice", title: "Rent deposit", lead: "You’ve found a room you like. You haven’t seen it yet. What do you do?", message: { from: "Landlord (made up)", text: "Lots of interest in the room. Send the £400 deposit today to secure it, viewing next week." }, options: [
      no("Send the £400 now, so the room is held until the viewing next week", "It’s hard to risk losing a room you like. But a room can look real in photos and still not exist. Hold the payment until you’ve checked who is letting it and seen it. Already paid? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      hmm("Ask for a photo of their ID before you decide", "It’s natural to want proof. But an ID photo can be copied, and it doesn’t show that this person can let the room. Hold the payment, and check who is letting the room another way."),
      ok("Hold the deposit until you’ve checked who’s letting it, seen it and read the contract", "Yes. Before you arrange a viewing, look up the agent or landlord yourself, and check they can let the room. If you’re not sure how, ask your council or a housing charity. Take someone you trust, and leave if anything feels wrong. If you’re 17, go with an adult you trust. Before you pay, check who gets the money and what the deposit is for. If you can’t check, don’t pay."),
      no("Send £50 now as a smaller deposit to hold it", "£50 feels like less of a risk. It can still be lost, and they may ask for more. Hold the payment until you’ve checked who is letting the room and seen it. Already paid? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Payments can move very quickly, so check before you send.",
      "The check: see what you’re paying for, check who you’re paying through a contact you already trust, then pay. If you can’t check, don’t pay. A hurry is a reason to slow down.",
      "Already paid someone you’re not sure about? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. If you’re 17, an adult you trust can help you make the call.",
    ] },
    { kind: "choice", title: "Your bank warns you", lead: "You’re about to pay a landlord whose agent gave you the account details. Your bank app shows a warning. What do you do?", cards: [{ from: "Bank app (made up)", text: "The account name doesn’t match the name you entered." }], options: [
      hmm("Ring the number the landlord texted from, and ask if the name is right", "Checking is a good idea, but not on this number. It came from the message, so the person who answers may not be the agent. Hold the payment, and ring the agent’s number from their own website instead. Type the address in yourself."),
      no("Send £1 first to see if it works", "A small payment can go through and still tell you nothing about who owns the account. Hold the payment, and check with the agent first."),
      ok("Stop the payment, and check the details with the agent on a number you already trust", "Yes. Ask them to confirm the account name, sort code and account number. A matching name is only one check. You still need to know you’re paying the right person. If you can’t confirm it, don’t pay."),
      no("Send it anyway, the name is probably just spelled differently on the account", "It might be. If you can’t tell, don’t guess with money. Hold the payment, and check with the agent first."),
    ] },
    { kind: "choice", title: "A bank you know, and a deadline", lead: "You get a text while you’re at work. It uses your bank’s name and a clock is ticking. What do you do?", cards: [{ from: "Northbank (made up)", text: "Northbank fraud team: £850 payment to “A. Turner” is pending. Not you? Move your money to a holding account within 30 minutes: northbank-help.example" }], options: [
      no("Tap the link and move the money, it’s your bank’s name", "A name and a logo can be copied. Never move your money because a message tells you to, even to a “holding” account. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, open your bank app yourself. If you’ve already moved money or shared details, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      ok("Ignore the text. If someone could be watching my phone or my accounts, I get help first, from a device they can’t check. If not, I open my bank app myself", "Yes. A deadline plus a name you trust is a warning sign. Have you seen a payment you didn’t make, tapped the link, shared details or moved money? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      ok("Leave the text alone. If someone could be watching my phone or my accounts, I get help first, from a device they can’t check. If not, I check my bank app for the £850 payment", "Yes. Is the payment there, or have you tapped the link, shared details or moved money? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      no("Reply STOP to cancel the payment", "It feels like a quick fix. But a reply can show them your number works. Leave the text. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, look in your bank app yourself. If you see a payment you didn’t make, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
    ] },
    { kind: "choice", title: "When the rule isn’t enough", lead: "You viewed the room, met the agent and signed. The day before you move in, this email arrives. What do you do?", cards: [{ from: "Email from the agent (made up)", text: "Our bank details have changed. Please send the first month’s rent to the new account below by 5pm." }], options: [
      no("Pay it, you’ve met them in person and the email has the contract’s name on it", "You did the first checks well. An email can still be sent by someone else, so a changed account needs a new check. Hold the payment. Already paid? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      ok("Ring the agent on the number in your contract and ask them to confirm", "Yes. Meeting someone once doesn’t cover a change that comes later. Ask them to confirm both the old and the new account details. If you can’t reach them, hold the payment until you can."),
      no("Reply to the email and ask if the new details are right", "It feels like checking. But a reply can reach the scammer, even in an email thread you know. Hold the payment, and check on the number in your contract."),
      hmm("Pay the old account from your contract and tell the agent", "That avoids the new details. But the old account may have closed. Hold the payment, and ring the agent on the number in your contract before you pay either account."),
    ] },
    { kind: "choice", title: "Dana’s request", lead: "You’ve moved in. Your housemate Dana paid the gas bill. Last night you looked at it together, agreed your half was £23.40, and Dana showed you which account to pay. This morning your payment app shows a request. What do you do?", cards: [{ from: "Payment request (made up)", text: "Dana K has requested £23.40. Note: half the gas bill" }], options: [
      ok("Decline it for now, because you’re not sure about the request", "Yes. You can always say no to a request. You agreed to pay Dana back, so ask Dana how to do it when you next speak."),
      ok("Check the amount and the account against what you agreed with Dana, then pay it", "Yes. You expected it, and the amount and the account both match what Dana showed you. If the account is new or anything looks different, ask Dana before you pay."),
      no("Tap pay without opening it, as it’s only a small amount", "It may well be fine. A wrong name or amount is easy to miss, though. Open it and look before you tap."),
      ok("Leave it until tonight and ask Dana if it’s hers", "Yes. Asking Dana yourself is a good check, and it can wait until tonight. Pay once Dana says it’s right."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Say it aloud, or think it through on your own. Finish this in your own words: “If someone new asks me to pay, or a message says to hurry, then I ...”", example: ["Example: “If someone new asks me to pay, or a message says to hurry, then I hold the payment and check who they are through a contact I already trust. If I can’t check, I don’t pay.”"] },
    done17("practise setting up alerts and a limit on a made-up bank app.", "think of your payment check without looking, then try one scene again.", ["Recall, aloud or in your head: what do you check before you pay someone new, and what do you do if you can’t check?", STILL_HAPPENING_17_18, REPORT_17_18]),
  ],
  mission: { title: "Payment set-up", steps: [
    "Use this made-up bank app. Alerts are off. The most you can send in a day is £10,000. Your £450 rent goes out on Friday.",
    "Choose which alerts you’d turn on. Then choose a lower limit that still lets the rent go out.",
    "Think about who might see an alert pop up on a locked phone. How would you keep payment details off that screen?",
    "Checking your own bank app is optional. Could a partner, an ex or someone close to you be watching your accounts or your phone? If you’re afraid of them, get domestic abuse advice first, from a device they can’t check.",
    "Otherwise, if you’d like to, look in private, on a device only you control. Check that a lower limit still covers what you need to pay. You don’t have to tell anyone what you changed.",
    "If you save your bank’s phone number, save only that phone number, never your card number, PIN or security code. You can also dial 159 yourself, if your bank takes part. 159 will never call you.",
    "Choose one if-then: “If a message uses my bank’s name and says to hurry, then I leave the message alone. If someone could be watching my phone or my accounts, I get help first, from a device they can’t check. If not, I open my bank app myself.”",
  ], link: { href: "/first-hour", label: "Open the first-hour steps" } },
  talk: ["How could a message use a bank’s name to hurry someone?", "If money went to the wrong account, what would you check before you call your bank?", "If you’re helping: when an answer is wrong, say “that one is tricky, what would you look at next?” and move on. If real money has gone, stop. If someone who hurts or controls them could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, offer to help them call their bank now. “Need help now?” at the top of this page has the rest. Stop if it turns into a row."],
}, {
  id: "tickets", title: "Tickets and festivals", pillar: "spot", minutes: 7,
  summary: "Already paid for a ticket you’re worried about, or shared bank details? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. This lesson can wait. After this, you can spot what makes a ticket offer risky, look for the official resale, and walk away when you can’t check.",
  practice: [
    { kind: "choice", title: "Before you read on", lead: `${THINK_BACK} A gig you want has sold out and you see this post. What do you do?`, cards: [{ from: "Social post (made up)", text: "2x tickets, can't go anymore 😭 face value, bank transfer only, first to DM" }], options: [
      no("DM fast, before someone else gets there first and the tickets are gone", "“First to DM” pushes you to hurry, and money sent by bank transfer can be hard to get back. Look for another way to buy. Already paid? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      hmm("Ask for a screenshot of the tickets first", "It’s natural to want to see them. But a screenshot can be copied or sold to several people, so it doesn’t prove the ticket is real. Leave this one, and start with the event’s own website."),
      hmm("Check whether the seller’s account is new, or has other posts", "Worth noticing. But real accounts can be taken over, so an account with a history doesn’t prove the ticket is real. Leave this one, and start with the event’s own website."),
      ok("Skip it, and use the event’s official resale instead", "Yes. Look on the venue’s or organiser’s own website to see if it names a resale service. Not every event has one. If this one doesn’t, it’s fine to give it a miss."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "When a gig sells out, some of the resale posts you see may be fake.",
      "Hold the payment until you’ve checked. Look for the event’s own resale first. If you can’t check a ticket, don’t buy it.",
      "Already paid someone you’re not sure about, or shared card or bank details? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. If you’re 17, an adult you trust can help you make the call.",
    ] },
    { kind: "choice", title: "Search for the gig", lead: "You search for the event. The top result looks like the official page. What do you do?", cards: [{ from: "Search result, marked “Ad” (made up)", text: "Official Tickets: Sold Out? Get Yours Today. Only 4 left." }], options: [
      hmm("Check for the padlock in the address bar", "It’s good to look. But a padlock doesn’t tell you who runs the site, and a fake site can have one too. Leave this page, and type in the venue’s own address yourself."),
      no("Buy from it, the word “official” is in the title and it says only 4 left", "Anyone can put a word in a title. Find the real page another way. Already paid? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      no("Pay by bank transfer, as it offers a small discount for that", "Saving a bit is tempting. A discount for paying by bank transfer is a reason to stop. Hold the payment, and find the event’s own page first. Already paid? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      ok("Type the venue’s address yourself and find resale from there", "Yes. The rule “use official resale” only works if you arrive at the real one."),
    ] },
    { kind: "choice", title: "A friend of a friend", lead: "Tonight’s gig. A friend of a friend, who you’ve never met, has a spare ticket and says they’re on their way out. What do you do?", cards: [{ from: "Message (made up)", text: "Send £60 now and I’ll forward the ticket as soon as I'm on the train" }], options: [
      no("Send half now to show good faith, and the rest when the ticket arrives", "It feels fair, but half can still be lost. Hold all of it until you’ve checked the event’s own resale rules. Already sent it? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      hmm("Ask your friend to vouch for them before you pay anything", "It’s good to ask. But your friend may not know if the ticket is real, and accounts can be taken over. Hold the payment, and check the event’s own resale rules."),
      ok("Check the event’s resale rules first, then pay only through a route it allows", "Yes. Look on the event’s own website, and check the age and entry rules too. A ticket showing in your app isn’t proof on its own, because the event may not allow a private sale. If you can’t check in time, don’t pay."),
      ok("Turn it down, because you can’t be sure about the ticket", "Yes. You can always say no, even if the ticket turns out to be real. You don’t have to give a reason."),
    ] },
    { kind: "say", title: "Explain it, then plan", prompt: "Say it aloud, or think it through on your own. Why is “bank transfer only” a warning sign? Then finish: “If a ticket offer says first to DM or bank transfer only, then I ...”", example: ["Example: “It asks me to send money to a stranger before I can check. If a ticket offer says first to DM or bank transfer only, then I walk away and look for official resale. If there isn’t any, I give it a miss.”"] },
    done17("see if one event names an official resale service.", "think of the two warning signs from the post, then look up one more event.", [STILL_HAPPENING_17_18, REPORT_17_18]),
  ],
  mission: { title: "Know the official route", steps: [
    "Pick one event you’d like to go to. You don’t need to sign in or buy anything.",
    "Open the venue’s or organiser’s own website by typing the address in yourself. See if it names an official resale service. If it doesn’t, that’s your answer.",
    "Look up what your bank tells people to do if tickets never arrive. Use a made-up ticket.",
    "If you want to, show a friend the public event page. That’s optional.",
    "Choose one if-then: “If a ticket offer says bank transfer only, then I walk away and look for official resale.”",
  ] },
  talk: ["Where would you look first for a ticket to a sold-out gig?", "What would make you walk away from an offer?", "If you’re helping and they say they’ve been caught out, say “Thank you for telling me. You haven’t done anything wrong. Let’s look at who to call.” If someone who hurts or controls them could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, if money or bank details may be at risk, they should call their bank now, on the number on their card. “Need help now?” at the top of this page says when to call 999, and how to call the bank. Reporting comes after that. The end of the practice round says who to call. Don’t press for details."],
}, {
  id: "moving-out-accounts", title: "Accounts when you leave home", pillar: "setup", minutes: 6,
  summary: "Worried that someone is watching your accounts? Get help first, from a device they can’t check, before you change anything. The numbers are under “Need help now?” on this page. Ring them from a phone they can’t check. After this, you can plan a way back into your own account, and sort out shared logins by agreement when someone moves in or out.",
  practice: [
    { kind: "choice", title: "Recovery details", lead: `${THINK_BACK} You’re packing to move out. Your own Apple Account can still send a code to a parent’s phone. You get on well, and you’re not worried about how they’d react. What do you do?`, options: [
      hmm("Leave it for now, a parent can read you a code if you’re ever locked out", "That works while the number stays the same and they are around. If they change number, you could be locked out. When you’re ready, plan a way in of your own. If a change could put you at risk, leaving it alone is the right choice for now."),
      ok("Add your own number first, then agree with them when theirs comes off", "Yes. Check that your own number works before theirs comes off. On a Google Account, the old number may still get codes for about a week. This scene is about a parent you’re not worried about. If someone may be watching your account, don’t tell them or change anything yet. Get advice first, from a device they can’t check."),
      no("Take their number off and add nothing", "Then it can be much harder to get back in if you forget your password. Add your own and check it works before you remove theirs."),
      ok("Add your own number and leave theirs as a back-up", "That’s a fair choice on an Apple Account if you both want it, because it can have more than one trusted number. On a Google Account, use a recovery number that only you use. Check what they could see or reset, and talk about it. This is only for someone you’re not worried about."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Moving out doesn’t change whose account it is. Your own account can have recovery details that only you control. For an account or bill you share with family, check who can make changes and who’s responsible for paying. More than one person can be responsible.",
      "Someone who gets your recovery codes may be able to get into your account. Add a new way in and check it works before you take an old one off.",
      "Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you’re afraid of them, get domestic abuse advice first, from a device they can’t check. That goes for a parent too. The numbers are under “Need help now?” on this page. Ring them from a phone they can’t check.",
    ] },
    { kind: "choice", title: "Shared house Wi-Fi", lead: "Your new house still uses the Wi-Fi password printed on the router. One of your housemates looks after the router for everyone. What do you do?", options: [
      no("Leave it. It’s on the router in the house, so it’s only people living here who have seen it", "Anyone who has been in the house, including earlier tenants, may have seen it. It isn’t yours to change on your own, though. Raise it with the housemate who looks after the router."),
      hmm("Set up a guest network for visitors and keep the main one as it is", "A guest network can be a good idea. The printed password may still open the main one, and the router isn’t yours to change on your own. Raise both with the housemate who looks after it."),
      ok("Ask the housemate who looks after it to change it, at a time everyone agrees", "Yes. Then nobody loses the Wi-Fi without warning. The Wi-Fi password and the router’s own settings password should be different. Share the Wi-Fi password with the house. The person who looks after the router keeps the settings one."),
    ] },
    { kind: "choice", title: "A housemate moves out", lead: "Sam has moved out on good terms. Sam still has your streaming login and the bills app. The streaming account is yours. Another housemate runs the bills app. Sam’s family still use your streaming login on their TV. What do you do?", options: [
      hmm("Message Sam and ask them to delete the app and the saved login on their devices", "Asking is kind. But deleting the app on Sam’s phone may not remove the login on other devices. As it’s your account, you can also look at its own settings for signed-in devices."),
      ok("Tell the house, sign Sam’s devices out of your account, and leave the bills app to whoever runs it", "Yes. It’s your account, so you can take access away. Check the service’s sharing rules before you give anyone access. Let anyone else who shares it know first, and change the password if you need to. The person who runs the bills app can ask the company how to change who has access, without losing records. If you’re afraid of how someone would react, get advice before you change anything."),
      no("Leave it, Sam is a friend and wouldn’t misuse it", "Sam may well be a friend. The login may still be saved on TVs and phones you can’t see. It’s your account, so look at who is signed in, and agree changes with the people who share it."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Say it aloud, or think it through on your own. Finish this in your own words: “If I move home, change number or someone leaves the house, then I ...”", example: ["Example: “If I move home, change number or someone leaves the house, then I check which accounts are mine, and agree changes with anyone who shares them. If a change could put me at risk, I get advice first.”"] },
    done17("plan a move with a made-up account.", "try Riley’s made-up account again.", ["Recall, aloud or in your head: what do you check before you take an old recovery number off?"]),
  ],
  mission: { title: "Make it yours", steps: [
    "Use this made-up account. Riley is moving out. Riley’s own email account sends its codes to an old phone number. Riley also shares a parent’s streaming login.",
    "Put these in order for Riley: take the old number off, check it’s Riley’s own account, check the new way in works, add a way in only Riley controls.",
    "Decide what Riley would ask the parent about the streaming login. It’s the parent’s account, and the service may not let people in different homes share it. Riley checks its rules first.",
    "Looking at your own account is optional. Could a partner, an ex or someone close to you be watching your accounts or your phone? If you’re afraid of them, get domestic abuse advice first, from a device they can’t check.",
    "Otherwise, if you’d like to, check one account of your own privately, on a device only you control. Follow the provider’s own help. Leave it alone if you’re not sure, or if a change could put you at risk or tip someone off. You don’t need to write a list or tell anyone.",
    "Choose one if-then: “If I change number or move, then I check my own recovery details in private.”",
  ], link: { href: "/library/platforms/broadband-router", label: "Open the router guide" } },
  talk: ["What could lock Riley out after the move?", "Who needs a say before you change a shared login?", "If you’re helping: stay with Riley’s made-up account. Don’t ask about their real accounts, or how they’d get back in. If the plan has a gap, say “good find, let’s fix that one” and leave it there. Stop if it feels like a test."],
}, {
  id: "be-the-helper", title: "Being the family’s helper", pillar: "grow", minutes: 7,
  summary: "Has a relative just shared a code, or sent money? If someone who hurts or controls them could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, if a scam caller rang their landline, they should use a different phone line. “Need help now?” at the top of this page says what to do if they can’t. Then they should call their bank now, on the number on their card. This lesson can wait. After this lesson, you can help a relative without taking over or seeing their passwords, and tell them what to do when a caller wants a code.",
  practice: [
    { kind: "choice", title: "His new online banking", lead: `${THINK_BACK} Your grandad is setting up online banking. He asks you to choose a password for him and write it in his diary. What do you do?`, options: [
      no("Choose it for him and keep a copy in your phone, just in case he forgets", "It sounds helpful. But it puts the key to his money in your hands. Let him make up his own, and keep it to himself."),
      ok("Explain the steps, then look away while he sets up his own sign-in", "Yes. It’s his sign-in. He makes it up, enters it and keeps it. You don’t see it, write it down or store it."),
      hmm("Write the password in his diary for him, as he asked", "He asked, so it’s natural to want to help. But then you’d know his password, and a diary can be lost or read. Don’t write it down for him. His bank can tell him what to do if he’s worried he’ll forget it."),
      no("Set up his account with your email so you can reset it for him", "That could give you a way into his account. Use his own email and phone. If he needs more help, his bank can tell him what support it has."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "A relative may ask you for help with their phone or online banking. You can help them stay in charge of their own things.",
      "Explain, and let them do it where they can. Look away when they enter anything private. Never keep their passwords or codes. They can always say no, and so can you.",
      "Have they already shared a code, or has money gone? If someone who hurts or controls them could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, if a scam caller rang their landline, they should use a different phone line. “Need help now?” at the top of this page says what to do if they can’t. Then they should call their bank now, on the number on their card.",
    ] },
    { kind: "choice", title: "Setting up his phone", lead: "Grandad then says: “Just do it all for me, love.” What do you do?", options: [
      hmm("Do it for him quickly this once, then show him properly next time he asks", "Quicker today. But he may not know what you changed. Ask which parts he’d like to do himself, and tell him about each step as you go."),
      ok("Do it together with him tapping, and write the steps down in his words", "Yes. Trying it himself gives him a better chance of doing it again. If tapping is hard for him, he can tell you what to press."),
      no("Take his phone home and finish it there", "It’s kindly meant. But he’d be without his phone, and it may have private things on it. Do it with him there, so he sees each step."),
    ] },
    { kind: "choice", title: "When you’re not there", lead: "Gran rings you on her mobile. A caller on her landline says he is from her bank, and wants a code from one of her texts. You are at work. Nobody is with her, nobody is coming to her home, and she isn’t afraid of anyone close to her. You all live in England. What do you tell her?", options: [
      no("Hang up, then ring the bank back from the landline straight away", "Hanging up is right. But the landline can stay connected to the caller. She has her mobile, so she can ring the number on her card from that now."),
      no("Read the code to him so he can check it’s her", "A code can let someone into her account, and he rang her. Tell her to keep it to herself, hang up, and ring the bank from her mobile on the number on her card. If she’s already read it out, she should tell the bank that first."),
      hmm("Hang up, share nothing, and wait until I’m home so we can ring together", "Hanging up is right, and so is sharing nothing. But if she has already told him something, her bank needs to know now. She can ring the number on her card from her mobile while you’re at work."),
      ok("Hang up, use her mobile, and ring the number on her card", "Yes. In Scotland, she should call 999 first if the scam is happening right now. If someone who hurts or controls her could be watching her device or her accounts, she should get help first, from a device that person can’t check. In this story, her mobile is a separate line, so she can ring now. If she’s already shared a code or moved money, she should tell the bank that first."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Say it aloud, or think it through on your own. Finish this in your own words: “If a relative asks me to set up or fix something with money or logins, then I ...” Then think how you’d explain the callback rule to a grandparent.", example: ["Example: “If a relative asks me to set up something with money or logins, then I explain, they do it, I look away, and I never keep their passwords or codes.”", "The callback rule: “If a caller asks for money or a code, hang up. Don’t pay, and don’t share the code. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. In Scotland, call 999 first if the scam is happening right now. Then ring a number you found yourself, such as the one on your card.”"] },
    done17("help with one small thing, or practise with the made-up grandad.", "think of the one thing you never keep, and one helpful thing you tried.", [STILL_HAPPENING_FOR_A_RELATIVE, REPORT_FOR_A_RELATIVE]),
  ],
  mission: { title: "Help one person", steps: [
    "Has a relative asked for your help? If nobody has, or you’d rather not, use the made-up grandad. You can say no to helping.",
    "Ask what they’d like to be able to do, and how they’d like you to help.",
    "Go through one thing, at their pace. Look away when they enter anything private. Either of you can stop.",
    "If they’d like a callback card, make one together. They choose where to keep it.",
    "Choose one if-then: “If a relative asks me to take over, then I ask which part they’d like to do themselves.”",
  ], link: { href: "/code-word", label: "Make a callback card" } },
  talk: ["What can make it hard to ask for tech help?", "How do you help without seeing or keeping someone’s passwords?", "If you’re helping them practise and they feel stuck being the family’s helper, say “you can always say no”. Leave it there. Stop if it turns into a row."],
}];

/* ---------- Adults ---------- */

export const ADULTS: Activity[] = [{
  id: "talk-without-a-row", title: "Talk about online life without a row", pillar: "grow", minutes: 8,
  summary: "After this, you can open a chat calmly, leave the door open when they say “it’s nothing”, and bring up something you’ve seen.",
  practice: [
    { kind: "choice", title: "Something happened", lead: "Your 12-year-old comes out of their room, fed up. They say someone in a game chat said something nasty. What do you say first?", options: [
      no("“Right, that’s it. No more gaming tonight.”", "It can feel like looking after them. It can also teach them to keep quiet next time. Try again: start with thanks, then ask what happened."),
      hmm("“Who was it? Show me the chat.”", "Wanting to see it is natural. But asking for the chat can feel like an inspection. Try asking what happened. They can tell you in their own words. They don’t need to show you the chat or any pictures."),
      ok("“Thanks for telling me. What happened?”", "Yes. Thanks makes telling feel worth it, and “what happened?” is open. It can feel less like blame."),
      hmm("“Just ignore it. People are like that.”", "They came to you, so they need to be heard first. Ask what happened before you give advice. If anyone is in immediate danger or someone is threatening violence, call 999 now. Call the police on 101 if there are other threats, or if frightening or harassing messages keep coming. Call them too about any hate crime, such as one about race, religion, disability, sexuality or being transgender, or if you suspect abuse. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. For anything else, help them report it in the app and block the person."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can start a talk calmly, keep it going when they close up, and put it right if you got it wrong.",
      "Try three things. Talk little and often, not one big talk. Ask open questions, like “what happened?”, rather than “why did you do that?”. And say, “I’m glad you told me. I won’t blame you for telling me.”",
      "If anyone is in immediate danger or someone is threatening violence, call 999 now. If a child may be unsafe, don’t promise to keep it secret. Tell them who you’ll tell, and what happens next.",
      "You’ll try the hard moments next. You can get any of them wrong here. Your practice answers aren’t saved.",
    ] },
    { kind: "choice", title: "“It’s nothing”", lead: "Your opener worked a little. But now they shrug and say, “It’s nothing.” You can see it isn’t. What do you say?", options: [
      ok("“Okay. You’re not in trouble. I’m here when you want to talk.”", "Yes. You didn’t push, and you told them they’re not in trouble. That can make it easier to talk later."),
      no("“It’s clearly not nothing. Tell me what’s going on, right now.”", "Pushing can make a closed door close harder. Try again: step back, say they’re not in trouble, and leave the door open."),
      hmm("“Okay, if you say so. Shout if you want anything.”", "Giving space is fine. Add one line so they know the door is open, like “I’m around later if you want.”"),
      no("“Why won’t you just tell me? I’m only trying to help.”", "“Why” can sound like blame, even when you don’t mean it. Try again: say you’re not in a rush, and that you’re not cross."),
    ] },
    { kind: "choice", title: "Putting it right", lead: "Last week you snapped when your child told you about a message, and they haven’t mentioned anything since. Tonight you’re in the car together. What do you say?", options: [
      no("“Well, you shouldn’t have been on that so late anyway, should you?”", "That puts the blame back on them, and they may stop telling you. Try again: own your part first, then ask."),
      ok("“I got last week wrong, and I’m sorry I snapped. Can we talk?”", "Yes. Saying sorry can help them trust you with things again. A car journey, with no eye contact, can make talking easier."),
      hmm("“Let’s just forget about last week and move on, shall we?”", "That’s kindly meant. But they may still be waiting to see if you’ll snap again. Name it once, in a line, and say sorry."),
      no("“I said sorry already, so what’s the problem?”", "That asks them to hurry up and forgive you. Try again: say what you’d do differently, then give them time."),
    ] },
    { kind: "choice", title: "When they haven’t told you", lead: "Your 15-year-old’s phone lights up on the table. You can’t help seeing a nasty message from someone. They haven’t told you. What do you do?", options: [
      hmm("Bring it up straight away, at the table, with the whole family there to hear", "Your worry is real. But everyone at the table would hear, and one of them may be part of it. Find a private moment soon, where nobody can overhear."),
      no("Pick the phone up and read the rest", "It breaks trust, and they may hide things better next time. Try again: find a private moment soon and tell them what you saw."),
      hmm("Say nothing and hope it passes", "Giving them room can be kind. But they may be dealing with it alone. Find a private moment soon and say what you saw."),
      ok("Find a private moment soon. Say what you saw, and that they’re not in trouble", "Yes. Telling them honestly beats saying nothing. Here the thank-you line doesn’t fit, because they didn’t tell you. So you start with what you saw. If anyone is in immediate danger or someone is threatening violence, call 999 now. That can’t wait for a private moment."),
    ] },
    { kind: "say", title: "Practise what you’d say", prompt: "Say your opener for tonight, aloud or in your head, as you’d say it to your child. Then finish: “If my child says ‘it’s nothing’, then I ...”", example: ["Example opener: “What’s the funniest thing you saw online this week?”", "Example plan: “If my child says ‘it’s nothing’, then I say they’re not in trouble, and I leave the door open.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: what were the three things that help? (Little and often. Open questions. “I won’t blame you for telling me.”)",
      "Your mission: have one five-minute chat this week with no rules in it. Find the steps under “Mission” on this page.",
      "If anyone is in immediate danger or someone is threatening violence, call 999 now. If your child tells you about something real, stop the practice and listen. Then follow “If your child tells you something worrying” on this page.",
      "Come back next week and try it again. If you do this with a partner or friend, keep it light: if an answer misses, just ask, “What would that sound like to a twelve-year-old?”",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "One chat, no rules", steps: [
    "Pick a day this week and a relaxed moment alone with your child: a car journey, cooking, a walk.",
    "Ask one open question about what they like online.",
    "Just listen. Everyday rules can wait for another day. A worry that they may be unsafe can’t. If anyone is in immediate danger or someone is threatening violence, call 999 now. For anything else, follow “If your child tells you something worrying” on this page.",
    "Tell your child, in your own words, “If anything online feels odd, you can tell me. I won’t blame you for telling me, and I’ll help you.”",
    "Agree one if-then for yourself: “If my child says ‘it’s nothing’, then I say they’re not in trouble and check in again soon. If I’m worried they’re unsafe, I get help now.”",
  ], link: { href: "/guides/growing-up-online", label: "Open the growing up online guide" } },
  talk: ["What did I say last time my child told me something hard, and what would I keep?", "What makes it hard for me to stay calm?", "If a child may be unsafe, don’t wait for a helpline to open. Call 999 if they’re in immediate danger. Otherwise call the police on 101, or contact children’s social services where the child lives. In Northern Ireland, that’s the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    "Who could I talk to? For everyday worries, choose someone you trust who isn’t part of the problem. For advice about a child, try the school’s safeguarding lead, unless someone at the school may be involved. Or call the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm). If you suspect abuse, don’t wait for it to open."],
}, {
  id: "settings-arent-everything", title: "Settings aren’t the whole answer", pillar: "setup", minutes: 6,
  summary: "After this, you can respond calmly when a limit is beaten, and agree with your child which settings stay on and why.",
  practice: [
    { kind: "choice", title: "Found a way round", lead: "Your 14-year-old is still playing after the screen time limit said “time’s up”. They’ve found a way round it. What do you do?", options: [
      no("Add more restrictions and don’t tell them about it", "It can feel like closing a gap. But changing things in secret can make it harder for them to talk to you. Try again: say what you noticed, and ask about it."),
      ok("Ask what happened, then reset the limit together", "Yes. You find out what got in the way, and they get a say in what happens next."),
      hmm("Take the phone away for the whole weekend, no questions", "That may stop the game for now. But they may need the phone to get help or reach someone, and you still don’t know what happened. Ask one calm question instead: “What was it getting in the way of?”"),
      hmm("Pretend you didn’t notice", "Giving a little room is fine. But then the limit means nothing. Say what you noticed, calmly, and ask."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can explain why each setting is there, and agree changes with your child.",
      "Family controls are useful, especially early on. But they can’t cover everything. Explain why each one is there, and listen to what your child thinks.",
      "Talking about a limit together gives them a chance to say what gets in the way. You can listen and still keep a limit they need.",
    ] },
    { kind: "choice", title: "Somewhere with different settings", lead: "Your 11-year-old is sleeping at a friend’s house. The filter on your home Wi-Fi won’t cover the Wi-Fi there. Some settings on their own phone and apps may still work. Other devices may have different ones. What do you do before they go?", options: [
      hmm("Ask the friend’s parents to copy all your settings and limits", "You can ask, and that’s fine. You can’t set up every place they’ll ever be. So also make sure your child knows why."),
      no("Say no to sleepovers until you’ve checked every setting there", "That can leave them out, and settings still wouldn’t reach everywhere. Try again: think about what they can carry with them."),
      ok("Make sure they know who to tell if something upsets them", "Yes. Your settings may not cover every device there. Knowing who to tell goes with them. Check they know how to reach you too."),
    ] },
    { kind: "choice", title: "“That’s spying”", lead: "Your 16-year-old says you’ve got no right to see their screen time or their location. “That’s spying.” What do you say?", options: [
      ok("“Fair. Let’s talk, just us, about what’s on, why, and who can see it.”", "Yes. They get a say, and you find out who else can see where they are. If someone may be using a setting to track or control either of you, get advice before you change it. A change could alert them."),
      no("“While you live under my roof, you do as you’re told.”", "That can end the talk, and they may just hide more. Try again: ask what feels unfair, and agree something together."),
      hmm("“Okay, I’ll turn everything off and we’ll see how it goes.”", "It shows you listened. But some of it may still be needed. And if someone is using a setting to track or control either of you, a sudden change could alert them. Try again: talk privately first about what’s on, why, and who can see it."),
    ] },
    { kind: "say", title: "Practise what you’d say", prompt: "Choose one setting you use. Say why, aloud or in your head, as you’d say it to your child. Then finish: “If my child gets round a limit, then I ...”", example: ["Example: “I’ve switched on purchase approval to help stop accidental spending. Let’s check which purchases it covers.”", "Example plan: “If my child gets round a limit, then I ask what it was getting in the way of, and we talk about whether to keep it or change it.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: what do you ask when a limit isn’t working, and what do you check before you change location sharing? (What it’s getting in the way of. Who can see the location, and whether a change could put anyone at risk.)",
      "Your mission: explain each setting you’ve turned on to your child. Find the steps under “Mission” on this page.",
      "Come back in a month and ask which setting still feels fair. If it gets heated, stop and come back another day. Everyday limits can wait.",
      "If anyone is in immediate danger or someone is threatening violence, call 999 now. If someone may be tracking or controlling you or your child, get advice before you change any settings, from a device they can’t check. The numbers are under “Talk about it” on this page. Ring them from a phone they can’t check.",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "Explain the settings", steps: [
    "Choose one child to talk to, and a day this week.",
    "Before then, look in private at the controls you’ve turned on for them. You don’t need to write a list. If someone could be using one to track or control either of you, stop there and get advice before you change it, from a device they can’t check.",
    "On the day, explain each one in your own words, and why it’s there.",
    "Choose one setting to look at again, and a date to do it. You may decide to keep it or change it. You don’t have to relax anything to finish.",
    "Agree one if-then: “If you find a way round a limit, then you tell me, and we talk about whether to keep it or change it.”",
  ], link: { href: "/guides/screen-time-agreement", label: "Agree screen time together" } },
  talk: ["Which of my settings do I find hardest to explain?", "What would I be ready to relax as they grow?", "If a child may be unsafe, don’t wait for a helpline to open. Call 999 if they’re in immediate danger. Otherwise call the police on 101, or contact children’s social services where the child lives. In Northern Ireland, that’s the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    "Who could I talk to? For everyday worries, choose someone you trust who isn’t part of the problem. For advice about a child, try the school’s safeguarding lead, unless someone at the school may be involved. Or call the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm). If you suspect abuse, don’t wait for it to open.",
    "Domestic abuse advice, free, any time: England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414."],
}, {
  id: "posting-about-children", title: "Posting about your children", pillar: "grow", minutes: 6,
  summary: "After this, you can ask before you post a photo of your child, agree who to send it to, and put it right when they want one gone.",
  practice: [
    { kind: "choice", title: "A funny photo", lead: "You’ve got a funny photo of your 9-year-old mid-tantrum. What do you do with it?", options: [
      no("Post it on your public profile. Everyone will laugh", "It might be funny today. It’s also a hard moment for them, and other people can copy it or pass it on. Try again: keep this one private."),
      hmm("Post it, but leave their name off", "That helps a little. A photo can still show clues, like a school badge or a street, if they’re in the picture. And people who know your child will still know it’s them. Keep this one private."),
      hmm("Ask them. If yes, share it with family only", "Asking first is a good habit. But they were upset here, and even a family group can pass a photo on. Keep this one private, and ask about a different photo."),
      ok("Don’t share it. Put the phone away and check they’re all right", "Yes. A hard moment deserves privacy. Later, ask if they want the photo deleted, and do what they ask. If you’d like to share something, choose a different photo and ask them first."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can decide with your child which photos to share, and who to send them to.",
      "A child’s photo can be online long before they have a phone of their own.",
      "Some photos they’ll be glad of. Others they may not want classmates to see in five years. So ask first, and agree who you’ll send it to. If they say no or aren’t sure, don’t share it.",
      "If they say yes, check that sharing it won’t put anyone at risk, such as by showing a school or a home. Other people can copy a photo or pass it on, even in a family group.",
    ] },
    { kind: "choice", title: "Grandma’s post", lead: "Your mum posts a photo of your 7-year-old in school uniform, with their full name, on a public page. You can’t control her account. What do you do?", options: [
      hmm("Message her: “Take that down now, it’s not your photo.”", "You’re right that it should come down now. But she may not know what’s wrong with it. Ask her to take it down, and tell her what it shows."),
      ok("Ask her to take it down now, because it shows their name and school", "Yes. You’ve asked for it to come down, and she knows why. Check that it’s gone, and don’t repost it. If asking her could put anyone at risk, or the post stays up, report it in the app instead."),
      no("Say nothing, because it’s only family who’ll see it", "A public page isn’t only family, and this post shows their name and school. Try again: ask her to take it down now, and tell her why."),
    ] },
    { kind: "choice", title: "“Please delete it”", lead: "Your 13-year-old says they hate a photo of them you posted years ago, and wants it gone. What do you do?", options: [
      hmm("Say you’ll think about it, and talk at the weekend", "That can sound like no. Give them a clear answer, and a time, so they know it’s being heard."),
      no("“It’s a lovely photo, you’re being silly about it”", "They’ve shown you what matters to them. Try again: thank them for saying, and ask which others bother them."),
      ok("Thank them, delete the photo, and ask about others", "Yes. Doing it quickly shows them they can ask. If anyone else shared it, ask them to take it down too, unless asking could put someone at risk. You can also report it in the app."),
    ] },
    { kind: "say", title: "Practise what you’d say", prompt: "Say your family rule for photos of your children, aloud or in your head, as you’d tell them. Then finish: “If I want to post a photo of my child, then I ...”", example: ["Example: “We ask first. If you say no or aren’t sure, we won’t share it. If you say yes, other people could still pass it on.”", "Example plan: “If I want to post a photo of my child, then I ask them first. If they say yes, we agree who I’ll send it to, and I check it won’t put anyone at risk.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: what do you do before you share a photo of your child, and what if they aren’t sure? (Ask them, and check it won’t put anyone at risk. If they say no or aren’t sure, don’t share it.)",
      "Your mission: review your last ten posts that include your children. Find the steps under “Mission” on this page.",
      "Come back at the start of next term and ask them again. If they get upset about an old photo, just listen, then act on it.",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "Review your posts", steps: [
    "Choose one child to talk to, and a day this week.",
    "Before then, look back in private at your last ten posts with your children in them. Check who can see each one, and whether it shows a school, an address, a place or another child.",
    "On the day, tell your child your rule in your own words. Ask if there’s a photo they’d like gone.",
    "If changing a post could put anyone at risk, get advice first, from a device the person you’re worried about can’t check. Otherwise, take down any they ask you to, and check who can see the rest.",
    "Agree one if-then: “If I want to post a photo of you, then I ask you first. If you say no or aren’t sure, I won’t share it.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["Which of my posts would I think about again?", "Who sees what I share about my children?", "If a child may be unsafe, don’t wait for a helpline to open. Call 999 if they’re in immediate danger. Otherwise call the police on 101, or contact children’s social services where the child lives. In Northern Ireland, that’s the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    "Who could I talk to? For everyday worries, choose someone you trust who isn’t part of the problem. For advice about a child, try the school’s safeguarding lead, unless someone at the school may be involved. Or call the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm). If you suspect abuse, don’t wait for it to open.",
    "Domestic abuse advice, free, any time: England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414."],
}, {
  id: "help-without-taking-over", title: "Help an older relative without taking over", pillar: "setup", minutes: 7,
  summary: "After this, you can help an older relative with a login or a worrying call, and still leave them in charge. If a scam is still happening, “Need help now?” on this page says when to call 999. If someone who hurts or controls your relative could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, if a scam caller rang their landline, use a different phone line. “Need help now?” says what to do if you can’t. Then, if money or bank details are at risk, contact the bank first.",
  practice: [
    { kind: "choice", title: "Passwords", lead: "Your mum offers to give you all her passwords “just in case”. What do you say?", options: [
      hmm("“No thanks, that’s your business”", "It respects her. But she’s trying to plan for a problem, and a flat no leaves that worry. Offer another way back in."),
      ok("“Thanks. Let’s set up a way back in that you control”", "Yes. For example, she could choose someone she trusts as an Apple Recovery Contact. They can give her a code to reset her password, but can’t open her account. Or she could use a recovery email or phone number that only she controls."),
      no("“Yes please, write them all down for me”", "A list in your hands could let you into her accounts. If it’s lost, it could let others in too. Try again: help her set up a way back in that she controls. She doesn’t need to show you a password."),
      no("“Use one simple password for everything, so it’s easy”", "If someone gets hold of that password, several of her accounts could be at risk. Try again: suggest a different long password for each account, starting with her email. She makes them up and types them in privately."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can help a parent or grandparent online and leave them in charge.",
      "If a scam is still happening, “Need help now?” on this page says when to call 999. If someone who hurts or controls them could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, if a scam caller rang their landline, use a different phone line. “Need help now?” says what to do if you can’t. Then, if money has gone, or someone has their bank details or a code, contact the bank first.",
      "Helping can drift into doing everything for them. Show, don’t do. They decide who helps, and “no” is a complete answer. Don’t ask for, watch or keep their passwords or codes.",
      "Tell them the callback rule. If a caller asks for money or a code, hang up. Don’t pay, and don’t share the code. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. In Scotland, call 999 first if the scam is happening right now. Then ring a number you found yourself, such as the one on your card.",
    ] },
    { kind: "choice", title: "The phone call", lead: "Your grandad rings you on his mobile. He has left a caller waiting on his landline. The caller says he’s from the bank and wants him to move his money to a “safe account”. Nobody is with him, nobody is coming to his home, and he isn’t afraid of anyone close to him. You both live in England. What do you say?", options: [
      no("“You should never answer your phone to numbers you don’t know”", "That can sound like blame, and he may not want to ring you next time. Try again: tell him what to do right now."),
      no("“Ask for their name and a number you can ring them back on”", "A number a caller gives you can lead straight back to them. Try again: use a number you found yourself, such as the one on the back of his card."),
      ok("“Hang up on him. Use your mobile to ring the number on your card.”", "Yes. In Scotland, he should call 999 first if the scam is happening right now. If someone who hurts or controls him could be watching his device or his accounts, he should get help first, from a device that person can’t check. In this story, his mobile is a separate line, so he can ring the bank now. A real bank won’t mind. If he has already paid or shared anything, he should tell them. He can talk to you afterwards, if he wants to."),
      hmm("“Don’t do anything yet. Tell me what he said to you”", "Slowing down is right, and so is listening. But the caller is still waiting. Ask him to hang up and ring his bank now, on his mobile, using the number on his card. You can listen afterwards."),
    ] },
    { kind: "choice", title: "“I can do it myself”", lead: "A week later, he says, “I can do it myself, I don’t want you looking over my shoulder.” What do you say?", options: [
      hmm("“Okay, I’ll leave you to it then, if that’s what you want”", "You’re respecting him. But he may not know where to turn when stuck. Add that you’re at the end of the phone."),
      ok("“Of course. You’re in charge. If you ever want a second opinion, I’m here.”", "Yes. You’ve respected his choice. He decides whether to ask for help, and who to ask."),
      no("“Last time you got caught out, so I’m doing it for you”", "It takes over, and it brings up something that’s hard. Try again: let him lead, and offer to be there."),
    ] },
    { kind: "say", title: "Practise what you’d say", prompt: "Say how you’d describe your role, aloud or in your head, as you would to your relative. Then finish: “If they ask me to do it all for them, then I ...”", example: ["Example: “You’re in charge. I’m here to show you things when you’d like that. If you want a second opinion, you can ask me or anyone else you trust.”", "Example plan: “If they ask me to do it all for them, then I show them one step and let them do it.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: what does “show, don’t do” mean, and who keeps the passwords?",
      "Your mission: use the relative-going-online programme together. Find the steps under “Mission” on this page.",
      "Come back next month and ask if they’d like to try anything else. If they don’t want help, that’s a complete answer. Only leave a callback card if they’ve said they want one.",
    ], links: [{ label: "See the mission", href: "#mission" }, { label: "Money gone? What to do now", href: "/first-hour" }, { label: "Make a callback card", href: "/code-word" }] },
  ],
  mission: { title: "Start the programme", steps: [
    "Choose one relative who’d like some help, and agree a day this week.",
    "On the day, open Programmes and start “A relative going online”. Do the first step together, with them tapping.",
    "Ask if they’d like a callback card. If they would, make one together and let them choose where to keep it. The rule is: if a caller asks for money or a code, hang up. Don’t pay, and don’t share the code. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. In Scotland, call 999 first if the scam is happening right now. Then ring a number you found yourself, such as the one on your card.",
    "If they’d like one, help them choose an if-then: “If I’m unsure about a call or message, then I pause and check with someone I choose. If I’m in danger, I call 999. In Scotland, I call 999 if a scam is happening right now. If I’m afraid of someone who may be watching my accounts, I get advice first. Otherwise, if my money or bank details are at risk, I contact my bank first.”",
  ], link: { href: "/library/programmes", label: "Open Programmes" } },
  talk: ["Where do I step in too fast?", "What help have they asked for, and where would they like me to step back?", "If anyone is in immediate danger or someone is threatening violence, call 999 now. Is a scam still happening? Call 999 now if the scammer is there with you, or if someone is coming to collect cash, cards or valuables. If safe, don’t hand anything over. Use a different phone line if you can, because the scammer may still be on the landline. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. In England, Wales or Northern Ireland, if the scam is still happening and it isn’t an emergency, call the police on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    "Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you’re afraid of them, get domestic abuse advice first, from a device they can’t check. Otherwise, did a scammer ring you? Hang up. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Then, if money or bank details may be at risk, call your bank now, on the number on your card.",
    "After the bank, report it. In Scotland, call 999 if the scam is happening right now. If you live in Scotland or the fraud happened there, and it isn’t happening now, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. In England or Wales, call 101 if the victim is vulnerable, the suspect is known or easily identified in the UK, or a crime is about to happen. In Northern Ireland, call 101 if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the victim may be vulnerable, or if the police could preserve evidence or prevent a loss. For other cases in England, Wales or Northern Ireland, call Report Fraud on 0300 123 2040. In an emergency, call 999 now.",
    "Who else could I talk to? Someone you choose and trust. It doesn’t have to be a relative, and you don’t have to tell anyone else.",
    "Domestic abuse advice, free, any time: England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414."],
}];
