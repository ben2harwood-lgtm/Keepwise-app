/**
 * KW-ADVLIB advanced track: grown-ups using chatbots at work. Draft wording, claims pending Ben
 * (CLM-1606, CLM-1620 to CLM-1625). Every case is made up. It never claims anyone can spot a fake by ear or eye:
 * the habit taught is checking on a route you already trust. The employer's own policy always comes first.
 * Facts, both read 21 Dec 2026 and again 27 Dec 2026:
 * - no sensitive information in queries to public chatbots; the provider can see and store them:
 *   https://www.ncsc.gov.uk/blog-post/chatgpt-and-large-language-models-whats-the-risk
 * - AI tools can present incorrect statements as facts:
 *   https://www.ncsc.gov.uk/guidance/ai-and-cyber-security-what-you-need-to-know
 * Facts read 27 Dec 2026:
 * - staff pass a data incident on promptly; the employer may have 72 hours to report it:
 *   https://ico.org.uk/for-organisations/advice-and-services/audits/data-protection-audit-framework/toolkits/accountability/breach-response-and-monitoring/
 * - check changed bank details another way, and have more than one person approve:
 *   https://www.reportfraud.police.uk/payment-diversion-fraud/
 * - who to report fraud to, and bank first: https://www.reportfraud.police.uk/should-i-report-to-report-fraud/
 */
import { hmm, no, ok } from "../../lib/academy/steps";
import type { AdvancedTrack } from "../../lib/academy/advanced";

export const AI_AT_WORK: AdvancedTrack = {
  id: "ai-at-work",
  name: "AI at work",
  who: "Grown-ups who use chatbots at work",
  how: "On your own or with another adult. Each session ends with something to bring home. About 6 to 9 minutes each.",
  claim: "CLM-1606",
  route: "alongside",
  sessions: [{
    id: "what-not-to-paste", title: "What not to paste", minutes: 7, claim: "CLM-1620",
    aim: "After this, you can check three things before you paste work text into a chatbot: the rule, the tool and the details in it.",
    summary: "What you paste into a chatbot may be kept or used by the company that runs it. Follow your employer’s rules first.",
    scene: { title: "Forty repair messages", lead: "You work for a letting agent. You need a one-page summary of forty repair messages from tenants. They include names, addresses and phone numbers. A free chatbot is already open in your browser. What do you do first?", options: [
      hmm("Take out the names, then paste in the rest", "Good thinking. An address or a phone number still points to a person, and nobody has said this tool is allowed. What would you check before that?"),
      ok("Find out which AI tools your employer allows, and for what", "Yes. Your employer decides which tool you may use for this, and what may go in it. Even in a tool that’s allowed, leave out personal details it doesn’t need."),
      no("Paste them all in, and delete the chat once you have the summary", "Clearing up afterwards feels tidy. The company that runs the chatbot may still have a copy. What could you check before anything goes in?"),
    ] },
    rule: [
      "You started with the rule, not the tool. Then come two more checks: is this the tool my employer allows, and are there private details in the text?",
      "The UK’s National Cyber Security Centre (NCSC) recommends not putting sensitive information into public chatbots.",
    ],
    cases: [{ kind: "changed", title: "No rule yet", lead: "New job, small charity, no AI rules. You have to write up a meeting about closing one of the sites, which staff don’t know about yet. Your manager says, “Use whatever you like.” What do you do?", options: [
      ok("Write it yourself, and ask for a clear rule on confidential papers", "Yes. With no rule, keep confidential work out and ask the question."),
      hmm("Ask a chatbot for a blank layout, and tell it nothing about the meeting", "That keeps the news out of it. The next person will still have no rule to follow. Who could you ask for one?"),
      no("Go ahead, as your manager has said yes", "A quick yes to a tool may not have been meant for papers like these. What would you point out before you use it?"),
    ] }, { kind: "changed", title: "It’s already in there", lead: "You remember that last week you pasted a colleague’s sick note into a free chatbot. Nobody has noticed. What do you do?", options: [
      hmm("Delete the chat, and don’t do it again", "It feels like tidying up. The company that runs the chatbot may still have a copy, and it isn’t your information. Ask at work before you delete anything. Who would you tell?"),
      no("Say nothing, because telling people would only cause a fuss", "It’s natural to hope it blows over. This is your colleague’s health information, and your workplace may have only a short time to act. Who looks after personal data where you work?"),
      ok("Report it at work now, without repeating what the note says", "Yes. Tell the person or team who looks after personal data. If you don’t know who that is, tell your manager now. Say which tool, when, and that it was health information. Then ask what to do about the chat."),
    ] }, { kind: "genuine", title: "The open day notice", lead: "Your employer provides an AI tool. The policy says it’s fine for general wording, with no personal details. You want plainer words for a public notice about an open day. You’ve read it through. It names nobody, and there are no personal phone numbers or private plans in it. What do you do?", options: [
      no("Use the free one you have at home, as it writes better", "It may well write better. It isn’t the tool your employer agreed to. Go back to the three checks. Which one fails?"),
      ok("Use your employer’s tool, then read the result against the notice", "Yes. The policy allows this job, it’s the right tool, and you’ve checked the notice for private details. Go ahead."),
      hmm("Write it by hand, to be on the careful side and avoid any doubt", "Nothing wrong with that. This use is allowed, though, so you don’t have to avoid it. Run the three checks. Do they pass?"),
    ] }],
    say: { prompt: "Say your three checks before you paste, aloud or in your head. Then finish: “If I want to paste work text into a chatbot, then I ...” If you’re with someone, they can ask “what if there isn’t a rule?”", example: ["Example: “If I want to paste work text into a chatbot, then I check the rule, the tool and the details. If there’s no rule, I ask.”"] },
    recall: "Without scrolling up, name the three checks before you paste.",
    back: "Come back in a week and think of who at work you’d ask about AI tools. Your practice answers aren’t saved.",
    action: { title: "Use the paste rule at home", steps: [
      "Pick a day this week. Find your workplace’s rules on AI tools, or work out which job or team to ask.",
      "Choose your own rule for home: no passwords, bank details or other people’s private information in a chatbot.",
      "If you like, explain the idea to someone in your own words. Work papers, real examples and colleagues’ names stay at work.",
      "Say it as an if-then: “If it’s about a real person, then it stays out.”",
    ] },
    talk: ["What kinds of things should stay out of a chatbot?", "Which job or team at work would you ask about the rules?"],
    facilitator: "Facilitator: if someone says they’ve pasted something private, say “thank you for saying, please don’t tell us what was in it”. If it was work information, they should report it at work now, in the way their employer asks. Stop if it turns into a story about one named colleague.",
  }, {
    id: "check-the-output", title: "Check the output", minutes: 6, claim: "CLM-1621",
    aim: "After this, you can check a chatbot’s answer at its source, use what holds up, and say what you couldn’t check.",
    summary: "Chatbots can write confident answers that are wrong, including made-up sources. Check before you rely on it.",
    scene: { title: "Three links", lead: "You’re writing a briefing about bike parking at your office. The AI tool you’re allowed to use gives you three points, each with a web link. The first link opens, but the page is about car parks. What do you do?", options: [
      no("Ask the chatbot if its points are right, and go with its answer", "It’s quick. The chatbot can sound just as sure the second time. What could you look at that isn’t the chatbot?"),
      hmm("Drop the first point and keep the two that seem to be all right", "You’ve dealt with the one you know about. It’s also a hint about the others. What would back them up?"),
      ok("Find each source yourself, and look for the line that backs it", "Yes. Look up the organisation’s own site, not the chatbot’s link, as a link may not go where you expect. A page can be real and still not say what the summary says."),
    ] },
    rule: [
      "You went to the source by your own route, and you looked for the line, not only the link.",
      "The NCSC says AI tools can present incorrect statements as facts. A polished page isn’t a sign that it’s right.",
    ],
    cases: [{ kind: "changed", title: "Your own notes", lead: "This time there’s nothing to look up. The tool has turned your own meeting notes into a summary. It says, “The team agreed to close on Fridays.” You remember talking about it. You don’t remember agreeing. What do you do?", options: [
      hmm("Send it round, marked “AI summary, please check”", "The label is honest. It also hands the job to busy people who may skim it. What could you compare it with first?"),
      ok("Read it line by line against your notes before you send it", "Yes. Here your notes are the source. A summary can turn “discussed” into “agreed”."),
      no("Send it. It came from your notes, so it can’t have added anything", "It feels like it could only repeat what you wrote. It can still change the meaning. Which word in that line would you check?"),
    ] }, { kind: "genuine", title: "Two out of three", lead: "You asked for the closing date, the form and the area rule for a small grant. The funder’s own page backs the date and the form. It says nothing about which areas can apply. Your manager wants an update now. What do you do?", options: [
      ok("Pass on the date and form, and say the area rule isn’t checked yet", "Yes. You use what holds up, and you’re open about the gap."),
      no("Pass on all three, since two were right and the third looks the same", "Two good answers make the third feel solid. Each one stands or falls by itself. What would you say about the area rule?"),
      hmm("Pass on nothing until you’ve checked it all again", "Careful, and fine if there’s time. Two of the points are already backed by the funder. What could you tell your manager now?"),
    ] }],
    say: { prompt: "Say, aloud or in your head, how you’d check a chatbot’s summary when it has links, and when it doesn’t. Then finish: “If a chatbot gives me an answer I’ll rely on, then I ...” If you’re with someone, they can ask “what if you can’t check part of it?”", example: ["Example: “If a chatbot gives me an answer I’ll rely on, then I find the line that backs it, and I say which parts I couldn’t check.”"] },
    recall: "Without scrolling up, what do you look for in a source: a page that exists, or a line that backs the answer?",
    back: "Come back in a week and try the check on another everyday question. You don’t need to open an old chat. Your practice answers aren’t saved.",
    action: { title: "Try a check", steps: [
      "Pick an evening this week. Choose an everyday question you already know the answer to, with nothing private in it. You can do this on your own.",
      "Ask a chatbot you’re allowed to use. If a child joins in, you do the typing, and don’t open old chats.",
      "Find the original source yourself. Does it really say what the chatbot said?",
      "Choose one thing you will always check before relying on a chatbot answer.",
      "Say it as an if-then: “If it matters, then I look it up somewhere else.”",
    ] },
    talk: ["When has a chatbot sounded sure and been wrong?", "What would you never rely on it for?"],
    facilitator: "Facilitator: if someone trusts the tidy answer, say “it does look finished, which line backs it?” Keep it to one example. Stop if it becomes a row about whether AI is good or bad.",
  }, {
    id: "the-voice-on-the-phone", title: "The boss’s voice on the phone", minutes: 9, claim: "CLM-1622",
    aim: "After this, you can check an urgent work call on a number you already had, then act on what you find.",
    summary: "A voice can be faked. If a call asks for money or secrets, hang up. Call back from a different phone line if you can, on a number you already have.",
    scene: { title: "Late shift", lead: "You’re on the late shift at a sports centre. The caller sounds just like Ruth, the area manager. “I’m locked out. A code has just gone to the office phone. Read it to me, quick, I’m about to walk into a meeting.” What do you do?", options: [
      ok("Hang up, keep the code to yourself, and ring Ruth on her staff list number", "Yes. Use a different phone line if you can. Even if it was Ruth, don’t read out the code. If someone rings you back, that doesn’t prove who it is, so make your own call. Then tell IT that a code turned up."),
      hmm("Ask her a question that only Ruth could answer", "It slows things down, which helps. Answers can be guessed or found out, though. Which number do you already have for her?"),
      no("Read it out. You’d know Ruth’s voice anywhere", "It may sound exactly like her. A voice can be copied, so it can’t be the check. A code like that isn’t for reading out, whoever asks. How else could you reach Ruth?"),
    ] },
    rule: [
      "You didn’t try to judge the voice. You changed the route, and used a number you already had.",
      "Look at the ask, not the sound: money, a code or something private means you hang up and check. Never read out a sign-in code, even after you’ve checked. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999.",
      "If anyone is in immediate danger, call 999 now. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. If you’re afraid of someone who may be watching your accounts or phone, get domestic abuse advice first, from a device they can’t check. Otherwise, if it has really happened, act now. For your own money or a bank code, contact your bank first, on the number on your card. For work money, tell the people who handle payments, so the bank hears straight away. For a work code, tell IT. If you think someone at work is involved, use another way to report it there. If you gave out a code for another account of your own, use the real app or site’s official help now to secure the account. Change the password if it has one, and sign out other devices. If you can’t get in, follow the account recovery steps. Then, if the scam is still happening, open “Is a scam still happening?” near the top of this page to see who to call. Then report it. In England and Wales, call the police on 101 if a crime is about to happen, the suspect is known or easily identified in the UK, or the person may be vulnerable. For other fraud in England, Wales or Northern Ireland, call Report Fraud on 0300 123 2040. In Scotland, if the scam isn’t happening now, call Police Scotland on 101. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    ],
    cases: [{ kind: "changed", title: "Three faces on a screen", lead: "It’s a video call this time. You can see the finance director and two people you know. “Set up this new payee now. Don’t bring Sam in, it’s confidential.” Sam always signs off new payees. What do you do?", options: [
      no("Go ahead. You can see all three of them, so it must be real", "Faces feel like proof. Pictures can be faked as well as voices. What usually happens when there’s a new payee?"),
      ok("Leave the call and use the normal steps, with Sam", "Yes. A real request can go through the usual steps. Being told to skip one is a reason to stop."),
      hmm("Ask one of them to wave or turn round", "It’s a clever idea, and it may not show you anything. There’s a check that doesn’t rely on your eyes. Who normally signs this off?"),
    ] }, { kind: "genuine", title: "It really was Ruth", lead: "Next day, Ruth’s voice asks you to pay a pool repair firm today. You hang up. From another phone line, you ring the number in the staff list. She answers. It was her. The order and the sign-off are in the system too. What do you do?", options: [
      hmm("Ask a colleague to look it over before you pay", "A second look can help, if it’s someone whose job it is. You’ve reached Ruth, and the paperwork is there. What do your normal steps ask for?"),
      no("Refuse, because any urgent call about money is a trick", "Some are. This one came through your check. What did you find out when you rang the staff list number?"),
      ok("Pay the firm through the normal steps", "Yes. You checked, it held up, and now you can get on with it."),
    ] }],
    say: { prompt: "Say, aloud or in your head, what you’d tell a boss who sounds cross about being called back. Then finish: “If a call asks for money or a code, then I ...” If you’re with someone and you’re both happy to, they can say “there’s no time!”", example: ["Example: “If a call asks for money or a code, then I hang up. I never read out a code. For money, I ring a number I already had, from a different phone line if I can. I do this with everyone.”"] },
    recall: "Without scrolling up, what tells you to call back: how the voice sounds, or what it asks for?",
    back: "Come back in a week and practise your call-back line again, aloud or in your head. Your practice answers aren’t saved.",
    action: { title: "Choose your callback rule", steps: [
      "Pick a day this week. Choose your own rule for calls that ask for money: hang up, then call back on a number you already had. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999.",
      "Think through how you’d check a request from someone you know. Your contacts stay private. Nobody has to swap, save or show numbers.",
      "If you like, let people close to you know that you check every time, whoever is asking.",
      "Say it as an if-then: “If a call asks for money, then I hang up and check on a number I already had, before I pay.”",
    ] },
    talk: ["What kinds of request at work should always go through the normal steps?", "Where could the person in the story find a number to trust?"],
    facilitator: "Facilitator: if this has really happened to you or anyone here, stop the practice. If anyone is in immediate danger, or the scam is happening right now in Scotland, call 999 now. If you’re afraid of someone who may be watching your accounts or phone, get domestic abuse advice first, from a device they can’t check. Otherwise, if your own money or bank details may be at risk, contact your bank now. If they rang your landline, use a different phone line. If you can’t, hang up and wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Then use the number on your card. For work money, tell the people who handle payments now, so they can contact the bank. For a work code, tell IT now. If it’s still happening, “Need help now?” at the top of this page says who to call. In the practice, if someone says they’d know the voice, say “you might, and what’s your check if you’re wrong?” Don’t play fake voices to anyone. Stop if it’s upsetting anyone.",
  }, {
    id: "payment-details-change", title: "New bank details by email", minutes: 8, claim: "CLM-1623",
    aim: "After this, you can check a change of bank details on a number from your own records, then act on what you find.",
    summary: "An email asking to change where money goes can be a trick. Check by phone on a number from your own records.",
    scene: { title: "Marek’s wages", lead: "You do the payroll. An email comes from Marek in the warehouse: “I’ve switched banks. Please pay my wages into this account from Friday.” It’s his name, and it sounds like him. What do you do?", options: [
      no("Change it. They’re his own wages, so who else would ask?", "It looks like it could only be Marek. Someone else could be using his email. How could you reach him without it?"),
      ok("Ring Marek on the number in his staff file", "Yes. That number was on file before the email came. Make sure it’s Marek you’re speaking to, and check the new details with him. Then follow your employer’s steps for changing them."),
      hmm("Reply to the email and ask him to confirm it", "Checking is right. A reply could reach whoever is using his email, though. What other way have you got to reach him?"),
    ] },
    rule: [
      "You left the email and used a number that was already in your records.",
      "It’s the same for a supplier, a landlord or a colleague. A new account means a check, on a contact you already had, before anything changes. At work, the call doesn’t replace the sign-off.",
      "If anyone is in immediate danger, call 999 now. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. If you’re afraid of someone who may be watching your accounts or phone, get domestic abuse advice first, from a device they can’t check. Otherwise, if it has really happened, act now. If your own money has gone, contact your bank first, on the number on your card. If work bank details have been changed or work money has gone, tell the people who handle payments, so they can stop what hasn’t gone and contact the bank. If you think someone at work is involved, use another way to report it there. Then, if the scam is still happening, open “Is a scam still happening?” near the top of this page to see who to call. Then report it. In England and Wales, call the police on 101 if a crime is about to happen, the suspect is known or easily identified in the UK, or the person may be vulnerable. For other fraud in England, Wales or Northern Ireland, call Report Fraud on 0300 123 2040. In Scotland, if the scam isn’t happening now, call Police Scotland on 101. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    ],
    cases: [{ kind: "changed", title: "A number that doesn’t work", lead: "A cleaning firm emails new bank details. You ring the number in your records, and it’s been cut off. The email says, “We’ve moved, use this mobile.” The invoice is due today. What do you do?", options: [
      hmm("Leave the old details in place, and wait to hear from them", "Not changing anything yet is right. Waiting could take a while, though. Where else might you find a number for them?"),
      no("Ring the mobile in the email, as it’s the only one left", "It feels like the only way through. The number came in the same email you’re trying to check. Where might an older number be?"),
      ok("Hold the change, and find a number on an old contract", "Yes. You need a route the email didn’t give you. The firm’s website works too, if you look it up yourself. If you still can’t check, don’t pay yet, and tell whoever handles payments that it will be late."),
    ] }, { kind: "genuine", title: "The change is real", lead: "You find the firm’s number on last year’s contract. Their accounts team says yes, the bank has changed, and reads out the same details. Your workplace asks for a second person to sign off changes. What do you do?", options: [
      ok("Get the change signed off before it goes live", "Yes. You checked on your own route and it held up. Nothing changes, and nothing is paid, until the second person has said yes."),
      hmm("Leave it a month, in case something turns up", "It’s careful. The firm has confirmed it, and they’re waiting to be paid. Which step is left?"),
      no("Make the change without the sign-off, as the call has settled it", "The call was a strong check. The second person can catch slips that you might miss. What has to happen before the change goes live?"),
    ] }],
    say: { prompt: "Say, aloud or in your head, why replying to the email isn’t a check. Then finish: “If someone sends me new bank details, then I ...” If you’re with someone, they can ask “what if the number doesn’t work?”", example: ["Example: “If someone sends me new bank details, then I check with them on a number I had before the email came. At work, I wait for the sign-off too.”"] },
    recall: "Without scrolling up, name two places to find a number that the email didn’t give you.",
    back: "Come back in a week and try the same question on a made-up bill. Your practice answers aren’t saved.",
    action: { title: "Use it at home too", steps: [
      "Pick a day this week. Make up a bill from a builder who says his bank details have changed. Work out how you’d check. You can do this on your own.",
      "Think of places to find a number you already had, such as an old bill or a contract.",
      "Keep real bills, payments and contacts private. Nobody needs to see them for this.",
      "Say it as an if-then: “If the account changes, then I check on a number I already had, before I pay.”",
    ] },
    talk: ["What kinds of bill could someone try to redirect?", "Where would you find a number you already had?"],
    facilitator: "Facilitator: if this has really happened to you or anyone here, stop the practice and get help first. If anyone is in immediate danger, call 999 now. In Scotland, call 999 if the scam is happening right now. If you’re afraid of someone who may be watching your accounts or phone, get domestic abuse advice first, from a device they can’t check. Otherwise, if your own money or bank details may be at risk, contact your bank now, on the number on your card. For work money, or work bank details that have been changed, tell the people who handle payments now, so they can contact the bank. Then, if the scam is still happening, open “Is a scam still happening?” near the top of this page to see who to call. In the practice, if someone would have paid, say “it was a very ordinary email, how else could you reach him?” Don’t ask anyone about their own bank details. Stop if it’s upsetting anyone.",
  }, {
    id: "your-own-details", title: "Your own details in chatbots", minutes: 6, claim: "CLM-1624",
    aim: "After this, you can get useful help from a chatbot and leave out anything private or that points to a real person.",
    summary: "Keep your own health, money and family details out of public chatbots. Ask a general question instead.",
    scene: { title: "The knee letter", lead: "A letter comes about your knee. It has your name, address, patient number and three lines you can’t follow. You think a chatbot could put it into plain words. What do you do?", options: [
      hmm("Cover your name, and photograph the rest", "It’s a start. The address and patient number still point to you, and what the letter says about your health is private too. Who else could explain it?"),
      no("Photograph all of it. It’s your letter, so it’s up to you", "It is up to you. Once it’s sent, you may not be able to take it back. Who already knows what those lines mean?"),
      ok("Ask the clinic to explain the three lines", "Yes. They know your knee, and your letter stays private. If you’re stuck on one general word, you can look up that word by itself, without copying the letter."),
    ] },
    rule: [
      "You asked the people who wrote the letter, and kept it out of the chatbot.",
      "The test: is it private, or could someone tell who it’s about? If so, leave it out. Taking off the name isn’t enough.",
      "The NCSC recommends not putting sensitive information into public chatbots.",
    ],
    cases: [{ kind: "changed", title: "Your brother’s money", lead: "Your brother has told you he’s behind on his loans. You want help finding the right words before you ring him. It isn’t your information this time. What do you do?", options: [
      ok("Ask for a kind way to start a talk about money, and leave him out of it", "Yes. You get the words you need, and his news stays with you."),
      no("Put in the whole story, as the advice will be better if it fits him", "More detail might make a better answer. It’s his news, and he told you. What could you ask without him in it?"),
      hmm("Ask your brother if he’d mind you using it", "Asking him is thoughtful. Even with a yes, you can leave most of it out. What’s the least it needs?"),
    ] }, { kind: "genuine", title: "A week of dinners", lead: "You want a chatbot to plan five quick dinners for four people, twenty minutes each, with no fish. What do you do?", options: [
      no("Add your names, ages and address, so it can find shops near you", "It sounds helpful. The meal plan doesn’t need any of it. What would you lose by leaving it out?"),
      ok("Ask it just like that", "Yes. It has what it needs for the plan, without names or addresses. Enjoy the help."),
      hmm("Leave out the number of people and the fish", "You can say as little as you like. These details don’t point to anyone, though. Could someone tell who this is about?"),
    ] }],
    say: { prompt: "Say, aloud or in your head, what you’d do with the knee letter, and why. Then finish: “If I want help with something private, then I ...” If you’re with someone, they can ask “what if you took your name off?”", example: ["Example: “If I want help with something private, then I ask the right person, such as the clinic. If I use a chatbot, I ask a general question and leave the private part out.”"] },
    recall: "Without scrolling up, say the test question for deciding what to leave out.",
    back: "Come back in a week and try the test on a made-up question. Your practice answers aren’t saved.",
    action: { title: "Choose what stays out", steps: [
      "Pick a day this week. Choose what you’ll keep out of chatbots: passwords, bank details, health details and other people’s information. Think of the kinds of thing, not the real ones.",
      "If you like, read what a chatbot company’s own help page says about privacy. Nobody needs to open or show an account.",
      "Think of who you’d ask when something is private, such as the clinic or your bank.",
      "Say it as an if-then: “If it’s private, or someone could tell who it’s about, then it stays out.”",
    ] },
    talk: ["What would you never type into a chatbot?", "What kinds of information might belong to someone else?"],
    facilitator: "Facilitator: if someone has shared something private already, say “thank you for saying, you don’t need to show us”. If they’re afraid of someone who may be watching their accounts or phone, they should get domestic abuse advice first, from a device that person can’t check. Otherwise, if it was bank details, they should contact their bank now, on the number on their card. If it was a password, they should change it on a device only they control. If it was about work, report it at work. Stop if the talk moves on to someone’s real health or money worries.",
  }, {
    id: "bring-it-home", title: "Bring it home", minutes: 6, claim: "CLM-1625",
    aim: "After this, you can open a calm talk about chatbots at home, and weigh up one real use with the habits you’ve learned.",
    summary: "The habits from work help at home: keep private details back, check what it says, and use a number you already had to check before you pay.",
    scene: { title: "Sunday lunch", lead: "Your dad reads out a poem a chatbot wrote for him. Your teenager rolls their eyes: “Everyone uses it for everything.” You’ve learned a lot about this at work. How do you bring it up?", options: [
      ok("Ask if they’d like to tell you one thing they use it for", "Yes. They get to go first, and they choose what to share. Nobody has to show a phone or a chat."),
      hmm("Put your work’s AI rules in the family chat", "The rules may be good ones. They were written for work, and may not be yours to share. Nobody at home has had a say. What could you ask first?"),
      no("Tell them both to stop until you’ve worked out some rules", "You want to get it right. A ban can end the talk before it starts. What would you like to know from them?"),
    ] },
    rule: [
      "You asked before you told, and you left them to choose what to share.",
      "Then you can bring in the three habits, one at a time.",
    ],
    cases: [{ kind: "changed", title: "It’s your turn", lead: "Your teenager says, “You told us the pool shut at six because a chatbot said so. It shut at five.” They’re right. What do you say?", options: [
      no("Point out that they’ve got plenty of things wrong with it as well", "That may be true. It turns the talk into a contest. What could you say that lets them be right?"),
      hmm("Say that you were in a rush that day", "Perhaps you were. It leaves out the useful part, though. What would you do next time?"),
      ok("“Fair point.” Then look on the pool’s own site together", "Yes. You’ve shown them the habit, and that nobody has to be perfect."),
    ] }, { kind: "genuine", title: "Dad’s invitation", lead: "Your dad asks a chatbot for an invitation. He types: “A friendly note for a street party in July. Bring a dish to share.” He asks you, “Is this all right?” What do you say?", options: [
      hmm("Offer to write the invitation for him", "That’s kind. He was doing fine, though. What could you check with him, and then leave him to it?"),
      ok("“Yes, that’s fine. Read it through before you send it”", "Yes. No private details, nothing to pay, and he’ll check it. It’s a good use."),
      no("“Better not. You can’t trust those things”", "Being careful is fair. Go through the habits: private details, checking, paying. Does his note trip any of them?"),
    ] }],
    say: { prompt: "Say the three habits in your own words, aloud or in your head. Then finish: “If someone at home shows me something from a chatbot, then I ...” If you’re with someone, they can say which habit they’d like to try.", example: ["Example: “If someone at home shows me something from a chatbot, then I listen first. If they’d like to, we check one thing together.”"] },
    recall: "Without scrolling up, name the three habits from this track.",
    back: "Come back in a month and see which habit has stuck. Your practice answers aren’t saved.",
    action: { title: "Choose one habit", steps: [
      "Pick a meal this week, or a quiet moment on your own. Think about how you use chatbots. Anyone with you can join in, or not.",
      "Go over the three habits: keep private details back, check what it says, and use a number you already had to check before you pay.",
      "Choose one habit to try this week. You don’t need to write it down.",
      "Say it as an if-then: “If I’m not sure, then I stop and ask someone I trust.”",
    ] },
    talk: ["What do you find chatbots useful for?", "Which habit is hardest to keep?"],
    facilitator: "Facilitator: if someone gets lectured, say “let’s hear how they use it first”. Nobody has to show a phone, a chat or an account. Keep the first talk to ten minutes. Stop if anyone feels under pressure, and only come back to it if everyone wants to.",
  }],
};
