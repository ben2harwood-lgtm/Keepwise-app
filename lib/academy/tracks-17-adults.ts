/** Academy, ages 17 to 18, and adults. Copy rules: see tracks.ts. */
import { end, hmm, no, ok } from "./steps";
import type { Step } from "../../components/course/types";
import type { Activity } from "./tracks";

/* ---------- Ages 17 to 18 ---------- */

/** Shared adult note and return hook for the 17-18 track. The hook stores nothing: it is a prompt to say aloud. */
const NOTE_17_18 = "For the adult: if they pick a wrong option, ask what made it look right, then say what is hard about it. Asking someone you trust for help is never wrong. Keep it light, and stop if it gets tense. Nothing here is stored.";
const done17 = (mission: string, back: string, recall: string[] = []): Step => end(mission, [
  ...recall,
  "Say your if-then aloud to the adult before you finish, in your own words.",
  `Next time you open Academy: ${back}`,
  NOTE_17_18,
]);

export const AGES_17_18: Activity[] = [{
  id: "payment-apps", title: "Payment apps and requests", pillar: "spot", minutes: 10,
  summary: "After this, you can check who you’re paying before money moves, stop when a message says to hurry, and pay a real request once it checks out.",
  practice: [
    { kind: "choice", title: "Rent deposit", lead: "You’ve found a room you like. You haven’t seen it yet. What do you do?", message: { from: "Landlord (made up)", text: "Lots of interest in the room. Send the £400 deposit today to secure it, viewing next week." }, options: [
      no("Send the £400 now, so the room is held until the viewing next week", "A room can look real in photos and still not exist. Once the money has gone, it is hard to get back. Look at what you can check before any money moves."),
      hmm("Ask for a photo of their ID before you decide", "Asking is reasonable. An ID photo can be copied, so it doesn’t replace seeing the room. Ask to view first, and for a contract."),
      ok("View it first, and pay once you’ve read and signed the contract", "Yes. See it, check who they are, then pay. Take someone with you to the viewing, or tell someone you trust the address and the time."),
      no("Send £50 now as a smaller deposit to hold it", "A smaller amount can still be lost, and it makes the next ask easier to say yes to. Try asking to view first."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Bank transfers and payment apps move money in seconds. That is handy, and it is why scammers like them.",
      "The check: see what you’re paying for, check who you’re paying, then pay. A hurry is a reason to slow down.",
    ] },
    { kind: "choice", title: "Your bank warns you", lead: "You’re about to pay a landlord whose agent gave you the account details. Your bank app shows a warning. What do you do?", cards: [{ from: "Bank app (made up)", text: "The account name doesn’t match the name you entered." }], options: [
      hmm("Ring the number the landlord texted from, and ask if the name is right", "Checking is a good idea, but not on this number. It came from the message, so the person who answers may not be the agent. Ring the agent’s number from their own website or app instead."),
      no("Send £1 first to see if it works", "A small payment can go through and still tell you nothing about who owns the account. Let the warning decide."),
      ok("Pause, and check the name with the agent’s own website or a number you found", "Yes. The warning is there for a reason. Wait for a name that matches."),
      no("Send it anyway, the name is probably just spelled differently on the account", "It might be. If you can’t tell, don’t guess with money. Check the name first."),
    ] },
    { kind: "choice", title: "A bank you know, and a deadline", lead: "You get a text while you’re at work. It uses your bank’s name and a clock is ticking. What do you do?", cards: [{ from: "Northbank (made up)", text: "Northbank fraud team: £850 payment to “A. Turner” is pending. Not you? Move your money to a holding account within 30 minutes: northbank-help.example" }], options: [
      no("Tap the link and move the money, it’s your bank’s name", "A name and a logo can be copied. Be wary of any message that asks you to move money to another account. Open your bank app yourself."),
      ok("Ignore the text and open your bank app yourself", "Yes. A deadline plus a name you trust is the pattern. Go to the bank the way you always do."),
      ok("Check your bank app for the £850 payment, and leave the text alone", "Good first move. Add one thing: if the payment is there or you tapped the link, ring the number on your card straight away."),
      no("Reply STOP to cancel the payment", "A reply tells them the number works. Leave the text, and look in your bank app yourself."),
    ] },
    { kind: "choice", title: "When the rule isn’t enough", lead: "You viewed the room, met the agent and signed. The day before you move in, this email arrives. What do you do?", cards: [{ from: "Email from the agent (made up)", text: "Our bank details have changed. Please send the first month’s rent to the new account below by 5pm." }], options: [
      no("Pay it, you’ve met them in person and the email has the contract’s name on it", "You did the first checks well. An email can still be sent by someone else, so a changed account needs a new check."),
      ok("Ring the agent on the number in your contract and ask them to confirm", "Yes. Meeting someone once doesn’t cover a change that comes later. Check the change on a number you already trust."),
      no("Reply to the email and ask if the new details are right", "The reply goes to whoever sent it. Check on a number from your contract."),
      hmm("Pay the old account from your contract and tell the agent", "That avoids the new details. Still ring the agent so they know someone may be pretending to be them."),
    ] },
    { kind: "choice", title: "Dana’s request", lead: "You’ve moved in. Last night you and your housemate Dana split the gas bill at the kitchen table. This morning your payment app shows a request. What do you do?", cards: [{ from: "Payment request (made up)", text: "Dana K has requested £23.40. Note: half the gas bill" }], options: [
      no("Decline it, because any message that asks for money could be a scam", "Being careful is good. Here you know what the bill is and who paid it. Check the request against the bill, then decide."),
      ok("Check the name and the amount against the bill, then pay it", "Yes. You expected it, and the details match. A quick check is enough, so you can pay and move on."),
      no("Tap pay without opening it, as it’s only a small amount", "It may well be fine. A wrong name or amount is easy to miss, though. Open it and look before you tap."),
      hmm("Leave it until tonight and ask Dana if it’s hers", "Asking is never wrong. Here you can also check it yourself now. Do the name and amount match the bill?"),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words, then say it aloud to the adult: “If someone new asks me to pay, or a message says to hurry, then I ...”", example: ["Example: “If someone new asks me to pay, or a message says to hurry, then I stop, and check the name and who they are on a number or site I found myself.”"] },
    done17("set up payment alerts and a spending limit.", "say your payment check without looking, then pick one thing to change.", ["Recall: without scrolling up, what do you check before you pay someone new?"]),
  ],
  mission: { title: "Payment set-up", steps: [
    "Turn on instant payment notifications in your bank app.",
    "Check the daily transfer limit and lower it if you can.",
    "Save the number on your bank card in your contacts. You can also dial 159 yourself, if your bank takes part. 159 will never call you.",
    "Tell one person you trust, such as a parent, carer or flatmate, by the weekend what you changed.",
    "Agree one if-then: “If a message uses my bank’s name and says to hurry, then I open my bank app myself.”",
  ], link: { href: "/first-hour", label: "Open the first-hour steps" } },
  talk: ["Which message has used a bank’s name to hurry you, and what did you do?", "Who would you ring first if money went to the wrong account?", "Adult: if your young person got one wrong, say “that one is tricky, what would you look at next?” and move on. Stop if it turns into a row."],
}, {
  id: "tickets", title: "Tickets and festivals", pillar: "spot", minutes: 7,
  summary: "After this, you can spot what makes a ticket offer risky, find the official resale, and buy a spare ticket once you’ve checked it.",
  practice: [
    { kind: "choice", title: "Before you read on", lead: "First, from the last activity: what is your check before paying someone new? Say it, then try this. A gig you want has sold out and you see this post. What do you do?", cards: [{ from: "Social post (made up)", text: "2x tickets, can't go anymore 😭 face value, bank transfer only, first to DM" }], options: [
      no("DM fast, before someone else gets there first and the tickets are gone", "“First to DM” pushes you to hurry, and money sent by bank transfer can be hard to get back. Look for another way to buy."),
      hmm("Ask for a screenshot of the tickets first", "Asking is fine. A screenshot can be copied or sold to several people. Look for the official route as well."),
      hmm("Check whether the seller’s account is new, or has other posts", "That’s a good clue to look at. A real-looking account can still be hacked or bought, so it can’t be the only check."),
      ok("Skip it, and use the event’s official resale instead", "Yes. Official resale is the route the event itself runs, so start there, even if there’s a small fee."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "When a gig sells out, fake resale posts appear fast.",
      "A bank transfer to a stranger is hard to get back. So slow down before sending one, and look for the event’s own resale first.",
    ] },
    { kind: "choice", title: "Search for the gig", lead: "You search for the event. The top result looks like the official page. What do you do?", cards: [{ from: "Search result, marked “Ad” (made up)", text: "Official Tickets: Sold Out? Get Yours Today. Only 4 left." }], options: [
      hmm("Check for the padlock in the address bar", "A padlock shows the connection is private, not who runs the site. Read the address carefully too."),
      no("Buy from it, the word “official” is in the title and it says only 4 left", "Anyone can put a word in a title. Find the real page another way."),
      no("Pay by bank transfer, as it offers a small discount for that", "A discount for the way that is hardest to get back is a reason to pause. Use a card on a page you trust."),
      ok("Type the venue’s address yourself and find resale from there", "Yes. The rule “use official resale” only works if you arrive at the real one."),
    ] },
    { kind: "choice", title: "A friend of a friend", lead: "Tonight’s gig. A friend of a friend, who you’ve never met, has a spare ticket and says they’re on their way out. What do you do?", cards: [{ from: "Message (made up)", text: "Send £60 now and I’ll forward the ticket as soon as I'm on the train" }], options: [
      no("Send half now to show good faith, and the rest when the ticket arrives", "Half can still be lost. Ask for the ticket to arrive first."),
      hmm("Ask your friend to vouch for them before you pay anything", "A good step. Their word helps. Their account could be hacked, so check the ticket arrives in your account."),
      ok("Ask for the ticket through the ticketing app first, then pay", "Yes. Once the ticket shows in your own account, you’ve checked it, so go ahead and pay. Lots of spare tickets are real."),
      no("Turn it down, because a stranger’s ticket is never worth it", "You can always say no. But this ticket could be real, and there is a way to check. Ask for it in the ticketing app before you pay."),
    ] },
    { kind: "say", title: "Explain it, then plan", prompt: "Explain to the adult why “bank transfer only” is a warning sign, then finish: “If a ticket offer says first to DM or bank transfer only, then I ...”", example: ["Example: “If it’s a scam, a bank transfer can be harder to get back than a card payment. If a ticket offer says first to DM or bank transfer only, then I walk away and use official resale.”"] },
    done17("find the official resale for one event you’d go to.", "name the two warning signs from the post, then find one more event."),
  ],
  mission: { title: "Know the official route", steps: [
    "Pick one event you’d like to go to.",
    "Find its official ticket and resale site.",
    "Check whether your card gives you a way to ask for your money back.",
    "Show the page to one friend by Friday, so you both know where to go.",
    "Agree one if-then: “If a ticket offer says bank transfer only, then I walk away and use official resale.”",
  ] },
  talk: ["Where would you look first for a ticket to a sold-out gig?", "What would make you walk away from an offer?", "Adult: if your young person says they’ve been caught out, say “thanks for telling me, let’s sort the next step”. If any money has gone, or they shared card or bank details, they should call their bank straight away on the number on their card, or 159 if their bank takes part. Then report it to Report Fraud on 0300 123 2040, or call 101 in Scotland. Don’t press for details. Stop if it gets heated."],
}, {
  id: "moving-out-accounts", title: "Accounts when you leave home", pillar: "setup", minutes: 6,
  summary: "After this, you can move your accounts to your own recovery details, and sort out shared logins when someone moves in or out.",
  practice: [
    { kind: "choice", title: "Recovery details", lead: "First, recall: what is your check before paying someone new? Say it, then try this. You’re packing to move out. Your Apple or Google account still recovers to a parent’s phone number. What do you do?", options: [
      hmm("Leave it for now, a parent can read you a code if you’re ever locked out", "That works while the number stays the same and they are around. If they change number, you could be locked out. Plan to move it."),
      ok("Add your own number first, then agree with them when theirs comes off", "Yes. Your own number first, so you’re never without a way in."),
      no("Delete the recovery number and add nothing", "Then it can be much harder to get back in if you forget your password. Add your own before you remove theirs."),
      ok("Add your own number and leave theirs as a back-up", "That’s a fair choice if you both want it. Check what they could see or reset, and talk about it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Leaving home often means a family account becomes yours, or you join a new shared house.",
      "Whoever gets the recovery codes can get into the account. Make sure those details are yours, and shared logins are ones you are happy to share.",
    ] },
    { kind: "choice", title: "Shared house Wi-Fi", lead: "Your new house has the router’s default password on a sticker. What do you do?", options: [
      no("Leave it. It’s on the router in the house, so it’s only people living here who have seen it", "Anyone who has been in the house, including earlier tenants, could have read it. Change it."),
      hmm("Set up a guest network for visitors and keep the main one as it is", "A guest network is a good idea. The sticker password still opens the main network, so change that too."),
      ok("Change the Wi-Fi and router admin passwords together, and share the new one", "Yes. Do it together, so everyone knows the new one."),
    ] },
    { kind: "choice", title: "A housemate moves out", lead: "Sam, who shared your streaming login and the bills app, has moved out. Sam’s family still use the login on their TV. What do you do?", options: [
      hmm("Message Sam and ask them to delete the app and the saved login on their devices", "Asking is kind. Deleting the app on Sam’s phone doesn’t remove the login on other devices. Change the password as well."),
      ok("Change the password, sign out all devices and tell the housemates staying", "Yes. This isn’t about Sam. A login should only be held by the people who share the house now."),
      no("Leave it, Sam is a friend and wouldn’t misuse it", "Sam may well be a friend. The login may still be saved on TVs and phones you can’t see. Change it, and tell Sam."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words, then say it aloud to the adult: “If I move home, change number or someone leaves the house, then I ...”", example: ["Example: “If I move home, change number or someone leaves the house, then I check recovery details and shared logins, and change what is still theirs.”"] },
    done17("move one account’s recovery details to your own.", "say which two accounts you moved, and name one you haven’t yet."),
  ],
  mission: { title: "Make it yours", steps: [
    "List accounts that recover to someone else’s phone or email.",
    "Sit down with the person whose details they are, and agree which to change.",
    "Update one today, and one more by the weekend.",
    "Agree one if-then: “If I change number or move, then I update my recovery details that week.”",
  ], link: { href: "/library/platforms/broadband-router", label: "Open the router guide" } },
  talk: ["Which accounts still recover to someone else’s phone or email?", "Who needs a say before you change a shared login?", "Adult: if the plan has a gap, say “good find, let’s fix that one” and leave it there. Stop if it feels like a test."],
}, {
  id: "be-the-helper", title: "Being the family’s helper", pillar: "grow", minutes: 7,
  summary: "After this, you can help a relative without taking over or keeping their passwords, and tell them what to do when a caller wants a code.",
  practice: [
    { kind: "choice", title: "His new online banking", lead: "First, recall: what is your check before paying someone new? Say it, then try this. Your grandad is setting up online banking. He asks you to choose a password for him and write it in his diary. What do you do?", options: [
      no("Choose it for him and keep a copy in your phone, just in case he forgets", "That puts the key to his money in your hands. A password works best when only he holds it."),
      ok("Sit with him while he picks his own password or passkey and types it", "Yes. His sign-in, chosen with him, that you don’t keep."),
      hmm("Write the password in his diary for him, as he asked", "He gets to choose. But his bank may have rules about writing it down, and a diary can be lost. Let him pick the password, and look at his bank’s advice with him."),
      no("Set up his account with your email so you can reset it for him", "Then you hold the way into his money. Use his own email and phone."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Older relatives often ask younger people for tech help. You can help them stay in charge of their own things.",
      "Showing beats doing it for them. Never keep their passwords or codes. They can always say no, and so can you.",
    ] },
    { kind: "choice", title: "Setting up his phone", lead: "Grandad then says: “Just do it all for me, love.” What do you do?", options: [
      hmm("Do it for him quickly this once, then show him properly next time he asks", "Quicker today. Without trying it himself, he may need you each time. Let him tap at least one step."),
      ok("Do it together with him tapping, and write the steps down in his words", "Yes. Then he can do it again without you."),
      no("Take his phone home and finish it there", "You’d have his phone and everything on it. Do it with him there, so he sees each step."),
    ] },
    { kind: "choice", title: "When you’re not there", lead: "Gran rings you on her mobile. A caller on her landline says he is from her bank, and wants a code from one of her texts. You are at work. What do you tell her?", options: [
      no("Hang up, then ring the bank back from the landline straight away", "Hanging up is right. With some calls the line can stay open, so the next call could reach the same person. Use another phone. If the landline is her only phone, she should first ring someone whose voice she knows, or wait at least 10 to 15 minutes."),
      no("Read the code to him so he can check it’s her", "A code can let someone into her account, and he rang her. Tell her to keep it to herself, hang up, and ring the bank from her mobile on the number on her card."),
      hmm("Hang up, share nothing, and wait until I’m home so we can ring together", "Hanging up is right, and so is sharing nothing. But if she has already told him something, her bank needs to know now. She can ring the number on her card from her mobile while you’re at work."),
      ok("Hang up, use her mobile, and ring the number on her card", "Yes. Her mobile is a separate line. “Call back” on its own isn’t enough if the landline is still open."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words, then explain the callback rule to the adult as you would to a grandparent: “If a relative asks me to set up or fix something with money or logins, then I ...”", example: ["Example: “If a relative asks me to set up something with money or logins, then I sit with them, they tap, and I never keep their passwords or codes.”", "The callback rule: “If anyone asks for money or a code, hang up. Call back from a different phone, on a number you already have. If the landline is your only phone, first ring someone whose voice you know, or wait at least 10 to 15 minutes.”"] },
    done17("help one relative check one setting, with them doing it.", "say the one thing you never keep, and name who you helped."),
  ],
  mission: { title: "Help one person", steps: [
    "Choose one relative who might want help.",
    "Ask what they’d like to be able to do.",
    "Show them one thing, and let them do it, this week.",
    "Agree one if-then: “If a relative asks me to take over, then I show them and they tap.”",
  ], link: { href: "/code-word", label: "Make a callback card for them" } },
  talk: ["Who in the family asks you for tech help, and what do they find hardest?", "How do you help without holding their passwords?", "Adult: if your young person feels stuck helping, say “you can always say not today” and agree one small task. Stop if it turns into a row."],
}];

/* ---------- Adults ---------- */

export const ADULTS: Activity[] = [{
  id: "talk-without-a-row", title: "Talk about online life without a row", pillar: "grow", minutes: 8,
  summary: "After this, you can open a chat calmly, leave the door open when they say “it’s nothing”, and raise something you’ve seen without a row.",
  practice: [
    { kind: "choice", title: "Something happened", lead: "Your 12-year-old comes out of their room, fed up. They say someone in a game chat said something nasty. What do you say first?", options: [
      no("“Right, that’s it. No more gaming tonight.”", "It can feel like looking after them. It can also teach them to keep quiet next time. Try again: start with thanks, then ask what happened."),
      hmm("“Who was it? Show me the chat.”", "Wanting to see it is natural. Asking first can feel like an inspection. Try asking what happened, and let them offer to show you."),
      ok("“Thanks for telling me. What happened?”", "Yes. Thanks makes telling feel worth it, and “what happened?” is open. It doesn’t sound like blame."),
      hmm("“Just ignore it. People are like that.”", "Ignoring can be right in the end. But they came to you, so they need to be heard first. Ask what happened before you give advice."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can start a talk calmly, keep it going when they close up, and put it right if you got it wrong.",
      "Three things help most. Talk little and often, not one big talk. Ask open questions, like “what happened?”, rather than “why did you do that?”. And say the line that matters most: “You won’t be in trouble for telling me.”",
      "That line is a promise about trouble, not about action. If a child is at risk, you still act. If they’re in danger now, call 999.",
      "You’ll try the hard moments next. You can get any of them wrong here. Nothing is stored.",
    ] },
    { kind: "choice", title: "“It’s nothing”", lead: "Your opener worked a little. But now they shrug and say, “It’s nothing.” You can see it isn’t. What do you say?", options: [
      ok("“Okay. You’re not in trouble. I’m here when you want to talk.”", "Yes. You didn’t push, and you said the line that makes telling easier."),
      no("“It’s clearly not nothing. Tell me what’s going on, right now.”", "Pushing can make a closed door close harder. Try again: step back, say they’re not in trouble, and leave the door open."),
      hmm("“Okay, if you say so. Shout if you want anything.”", "Giving space is fine. Add one line so they know the door is open, like “I’m around later if you want.”"),
      no("“Why won’t you just tell me? I’m only trying to help.”", "“Why” can sound like blame, even when you don’t mean it. Try again: say you’re not in a rush, and that you’re not cross."),
    ] },
    { kind: "choice", title: "Putting it right", lead: "Last week you snapped when your child told you about a message, and they haven’t mentioned anything since. Tonight you’re in the car together. What do you say?", options: [
      no("“Well, you shouldn’t have been on that so late anyway, should you?”", "That puts the blame back on them, and they may stop telling you. Try again: own your part first, then ask."),
      ok("“I got last week wrong, and I’m sorry I snapped. Can we talk?”", "Yes. Saying sorry out loud shows them they can tell you things. A car journey, with no eye contact, can make talking easier."),
      hmm("“Let’s just forget about last week and move on, shall we?”", "That’s kindly meant. But they may still be waiting to see if you’ll snap again. Name it once, in a line, and say sorry."),
      no("“I said sorry already, so what’s the problem?”", "That asks them to hurry up and forgive you. Try again: say what you’d do differently, then give them time."),
    ] },
    { kind: "choice", title: "When they haven’t told you", lead: "Your 15-year-old’s phone lights up on the table. You can’t help seeing a nasty message from someone. They haven’t told you. What do you do?", options: [
      hmm("Bring it up straight away, at the table, with the whole family there to hear", "Your worry is real. But a calm moment suits this more than a crowded table. Try a car journey, or while you’re cooking."),
      no("Pick the phone up and read the rest", "It breaks trust, and they may hide things better next time. Try again: wait for a calm moment and tell them what you saw."),
      hmm("Say nothing and hope it passes", "Giving them room can be kind. But they may be dealing with it alone. Choose a calm moment and say one line."),
      ok("Pick a calm moment. Say what you saw, and that they’re not in trouble", "Yes. Telling them honestly beats saying nothing. Here the thank-you line doesn’t fit, because they didn’t tell you. So you start with what you saw."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Say your opener for tonight aloud, as you’d say it to your child. Then finish: “If my child says ‘it’s nothing’, then I ...”", example: ["Example opener: “What’s the funniest thing you saw online this week?”", "Example plan: “If my child says ‘it’s nothing’, then I say they’re not in trouble, and I leave the door open.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: what were the three things that help? (Little and often. Open questions. “You won’t be in trouble for telling me.”)",
      "Your mission: have one five-minute chat this week with no rules in it. The steps are below this practice round.",
      "Come back next week and try it again. If something real comes up, stop the practice and talk to them. If you do this with a partner or friend, keep it light: if an answer misses, just ask, “What would that sound like to a twelve-year-old?”",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "One chat, no rules", steps: [
    "Pick a day this week and a relaxed moment with your child: a car journey, cooking, a walk.",
    "Ask one open question about what they like online.",
    "Just listen. Save any rules for another day.",
    "Tell your child, in your own words, “If anything online feels odd, you won’t be in trouble for telling me.”",
    "Agree one if-then for yourself: “If my child says ‘it’s nothing’, then I say they’re not in trouble and ask again another day.”",
  ], link: { href: "/guides/growing-up-online", label: "Open the growing up online guide" } },
  talk: ["What did I say last time my child told me something hard, and what would I keep?", "What makes it hard for me to stay calm?", "Who could I talk to? A friend, your child’s school safeguarding lead, or the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm)."],
}, {
  id: "settings-arent-everything", title: "Settings aren’t the whole answer", pillar: "setup", minutes: 6,
  summary: "After this, you can respond calmly when a limit is beaten, and agree with your child which settings stay on and why.",
  practice: [
    { kind: "choice", title: "Found a way round", lead: "Your 14-year-old is still playing after the screen time limit said “time’s up”. They’ve found a way round it. What do you do?", options: [
      no("Add more restrictions and don’t tell them about it", "It can feel like closing a gap. It often starts a race, and it spends trust. Try again: say what you noticed, and ask about it."),
      ok("Ask what happened, then reset the limit together", "Yes. A limit they helped set is one they’re more likely to keep."),
      hmm("Take the phone away for the whole weekend, no questions", "That ends tonight’s problem. It doesn’t tell you why the limit was beaten. Add one calm question: “What was it getting in the way of?”"),
      hmm("Pretend you didn’t notice", "Giving a little room is fine. But then the limit means nothing. Say what you noticed, calmly, and ask."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can explain why each setting is there, and agree changes with your child.",
      "Family controls are useful, especially early on. But they can’t cover everything. They work best when children know why they’re there.",
      "Agreements made together last longer than settings set without telling them.",
    ] },
    { kind: "choice", title: "Somewhere with no settings", lead: "Your 11-year-old is sleeping at a friend’s house. Your home filter and limits won’t be there. What helps most?", options: [
      hmm("Ask the friend’s parents to copy all your settings and limits", "You can ask, and that’s fine. You can’t set up every place they’ll ever be. So also make sure your child knows why."),
      no("Say no to sleepovers until you’ve checked every setting there", "That can leave them out, and settings still wouldn’t reach everywhere. Try again: think about what they can carry with them."),
      ok("Make sure they know who to tell if something upsets them", "Yes. Settings stay at home. What they know goes with them."),
    ] },
    { kind: "choice", title: "“That’s spying”", lead: "Your 16-year-old says you’ve got no right to see their screen time or their location. “That’s spying.” What do you say?", options: [
      ok("“Fair. Let’s look at what’s on and agree what stays.”", "Yes. You’re treating them as someone with a say, and you keep your worry in the conversation."),
      no("“While you live under my roof, you do as you’re told.”", "That can end the talk, and they may just hide more. Try again: ask what feels unfair, and agree something together."),
      hmm("“Okay, I’ll turn everything off and we’ll see how it goes.”", "It shows you listened. But you may still want some of it. Go through the settings together and keep what you both agree on."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Choose one setting you use. Say aloud why, as you’d say it to your child. Then finish: “If my child gets round a limit, then I ...”", example: ["Example: “Purchases need my OK so nothing gets bought by accident.”", "Example plan: “If my child gets round a limit, then I ask what it was getting in the way of, and we agree a new one.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: why do agreements last longer than settings set without telling them?",
      "Your mission: explain each setting you’ve turned on to your child. The steps are below this practice round.",
      "Come back in a month and ask which setting still feels fair. If it gets heated, stop and come back another day. Nothing here needs fixing tonight.",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "Explain the settings", steps: [
    "Choose one child to talk to, and a day this week.",
    "Before then, list the controls you’ve turned on for them.",
    "On the day, explain each one in your own words, and why it’s there.",
    "Agree one you’ll relax, and the birthday or date when you’ll do it.",
    "Agree one if-then: “If you find a way round a limit, then you tell me, and we change it together.”",
  ], link: { href: "/guides/screen-time-agreement", label: "Agree screen time together" } },
  talk: ["Which of my settings do I find hardest to explain?", "What would I be ready to relax as they grow?", "Who could I talk to? A friend, your child’s school safeguarding lead, or the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm)."],
}, {
  id: "posting-about-children", title: "Posting about your children", pillar: "grow", minutes: 6,
  summary: "After this, you can ask before you post a photo of your child, choose who sees it, and put it right when they want one gone.",
  practice: [
    { kind: "choice", title: "A funny photo", lead: "You’ve got a funny photo of your 9-year-old mid-tantrum. What do you do with it?", options: [
      no("Post it on your public profile. Everyone will laugh", "It might be funny today. It’s also their worst moment, and it stays. Try again: ask them first, or keep it for family."),
      hmm("Post it, but leave their name off", "That helps a little. A photo can still show clues, like a school badge or a street, if they’re in the picture. Ask them as well."),
      ok("Ask them. If yes, share it with family only", "Yes. Asking now builds the habit for later. They may say no, and that’s a fine answer."),
      ok("Keep it in the family album", "Yes. Not everything needs posting. You can still laugh about it together."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can choose what to post about your children, and who can see it.",
      "Some children have photos online before they own a phone, shared by the adults around them.",
      "Some photos they’ll be glad of. Others they may not want classmates to see in five years. Asking them, and sharing with only the people you choose, keeps the choice with them.",
    ] },
    { kind: "choice", title: "Grandma’s post", lead: "Your mum posts a photo of your 7-year-old in school uniform, with their full name, on a public page. You can’t control her account. What do you do?", options: [
      no("Message her: “Take that down now, it’s not your photo.”", "It may be hurtful, and she meant it kindly. Try again: thank her first, then explain."),
      ok("Thank her, and ask her to share with family only", "Yes. You keep it warm, and you give her something she can do. Offer to show her the setting."),
      no("Say nothing, because it’s only family who’ll see it", "A public page isn’t only family. Say a gentle word, and offer to show her the setting."),
    ] },
    { kind: "choice", title: "“Please delete it”", lead: "Your 13-year-old says they hate a photo of them you posted years ago, and wants it gone. What do you do?", options: [
      hmm("Say you’ll think about it, and talk at the weekend", "That can sound like no. Give them a clear answer, and a time, so they know it’s being heard."),
      no("“It’s a lovely photo, you’re being silly about it”", "They’ve shown you what matters to them. Try again: thank them for saying, and ask which others bother them."),
      ok("Thank them, delete the photo, and ask about others", "Yes. Doing it quickly shows them they can ask. If anyone else shared it, ask them to take it down too."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Say your family rule for photos of your children, as you’d tell them. Then finish: “If I want to post a photo of my child, then I ...”", example: ["Example: “We ask first, and only share with family.”", "Example plan: “If I want to post a photo of my child, then I ask them, and I choose who can see it.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: who gets to decide, and what do you do first?",
      "Your mission: review your last ten posts that include your children. The steps are below this practice round.",
      "Come back at the start of next term and ask them again. If they get upset about an old photo, just listen, then act on it.",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "Review your posts", steps: [
    "Choose one child to talk to, and a day this week.",
    "Before then, look back at your last ten posts with your children in them. Check who can see each one.",
    "On the day, tell your child your rule in your own words. Ask if there’s a photo they’d like gone.",
    "Take down any they ask you to, and limit who can see the rest.",
    "Agree one if-then: “If I want to post a photo of you, then I ask you first.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["Which of my posts would I think about again?", "Who sees what I share about my children?", "Who could I talk to? A friend, your child’s school safeguarding lead, or the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm)."],
}, {
  id: "help-without-taking-over", title: "Help an older relative without taking over", pillar: "setup", minutes: 7,
  summary: "After this, you can help an older relative with a login or a worrying call, and still leave them in charge.",
  practice: [
    { kind: "choice", title: "Passwords", lead: "Your mum offers to give you all her passwords “just in case”. What do you say?", options: [
      hmm("“No thanks, that’s your business”", "It respects her. But she’s trying to plan for a problem, and a flat no leaves that worry. Offer another way back in."),
      ok("“Thanks. Let’s set up a way back in that you control”", "Yes. For example an Apple Recovery Contact, who can give her a code to reset her password but can’t open her account. Or a recovery email or phone number she chooses."),
      no("“Yes please, write them all down for me”", "A list in your hands makes you the one who can get into everything. If it’s lost, others could too. Try again: help her set up a way back in that she controls."),
      no("“Use one simple password for everything, so it’s easy”", "One password for everything means one slip opens everything. Try again: help her choose a long one for her email, and show her how to recover the rest."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can help a parent or grandparent online and leave them in charge.",
      "Helping can drift into doing everything for them. They stay more confident when they can do things themselves, and when they know the callback rule: if anyone asks for money or a code, hang up. Call back from a different phone, on a number you found yourself, such as the one on your card. If a landline is the only phone, first ring someone whose voice you know, or wait at least 10 to 15 minutes.",
      "Show, don’t do. Avoid holding their passwords.",
    ] },
    { kind: "choice", title: "The phone call", lead: "Your grandad rings you on his mobile. He has left a caller waiting on his landline. The caller says he’s from the bank and wants him to move his money to a “safe account”. What do you say?", options: [
      no("“You should never answer your phone to numbers you don’t know”", "That blames him, and it makes him less likely to ring you next time. Try again: tell him what to do right now."),
      no("“Ask for their name and a number you can ring them back on”", "A number a caller gives you can lead straight back to them. Try again: use a number you found yourself, such as the one on the back of his card."),
      ok("“Hang up on him. Use your mobile to ring the number on your card.”", "Yes. A real bank won’t mind. His mobile is a separate line, and the callback rule does the work. Ask him to ring you after."),
      hmm("“Don’t do anything yet. Tell me what he said to you”", "Slowing down is right, and so is listening. But the caller is still waiting. Get him to hang up first, then hear the story."),
    ] },
    { kind: "choice", title: "“I can do it myself”", lead: "A week later, he says, “I can do it myself, I don’t want you looking over my shoulder.” What do you say?", options: [
      hmm("“Okay, I’ll leave you to it then, if that’s what you want”", "You’re respecting him. But he may not know where to turn when stuck. Add that you’re at the end of the phone."),
      ok("“Good. Ring me before you pay or share anything.”", "Yes. He stays in charge, and he knows he won’t be told off for ringing."),
      no("“Last time you got caught out, so I’m doing it for you”", "It takes over, and it brings up something that’s hard. Try again: let him lead, and offer to be there."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Say how you’d describe your role to them, as you would to your relative. Then finish: “If they ask me to do it all for them, then I ...”", example: ["Example: “I’m here to show you, and you can always call me before you pay or share anything.”", "Example plan: “If they ask me to do it all for them, then I show them one step and let them do it.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: what does “show, don’t do” mean, and who keeps the passwords?",
      "Your mission: use the relative-going-online programme together. The steps are below this practice round.",
      "Come back next month and ask what they’ve done on their own. If they don’t want help, that’s allowed. Just leave the callback card where they can find it.",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "Start the programme", steps: [
    "Choose one relative who’d like some help, and agree a day this week.",
    "On the day, open Programmes and start “A relative going online”. Do the first step together, with them tapping.",
    "Leave them the callback card, and tell them the callback rule in your own words.",
    "Agree one if-then: “If you’re ever unsure about a call or message, then you ring me before you pay or share anything.”",
  ], link: { href: "/library/programmes", label: "Open Programmes" } },
  talk: ["Where do I step in too fast?", "What would help me trust them to try?", "Who could I talk to? A friend, or someone else in the family. If money or bank details are at risk, your relative should ring their bank first, using the callback rule on this page."],
}];
