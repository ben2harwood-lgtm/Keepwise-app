/**
 * KW-ADVLIB advanced track: grown-ups using chatbots at work. Draft wording, claims pending Ben
 * (CLM-1606, CLM-1620 to CLM-1625). Every case is made up. It never claims anyone can spot a fake by ear or eye:
 * the habit taught is checking on a route you already trust. The employer's own policy always comes first.
 * Facts, both read 21 Dec 2026:
 * - no sensitive information in queries to public chatbots; the provider can see and store them:
 *   https://www.ncsc.gov.uk/blog-post/chatgpt-and-large-language-models-whats-the-risk
 * - AI tools can present incorrect statements as facts:
 *   https://www.ncsc.gov.uk/guidance/ai-and-cyber-security-what-you-need-to-know
 */
import { hmm, no, ok } from "../../lib/academy/steps";
import type { AdvancedTrack } from "../../lib/academy/advanced";

export const AI_AT_WORK: AdvancedTrack = {
  id: "ai-at-work",
  name: "AI at work",
  who: "Grown-ups who use chatbots at work",
  how: "On your own or with another adult. Each session ends with something to bring home. About 10 to 15 minutes each.",
  claim: "CLM-1606",
  route: "alongside",
  sessions: [{
    id: "what-not-to-paste", title: "What not to paste", minutes: 7, claim: "CLM-1620",
    aim: "After this, you can check three things before you paste work text into a chatbot: the rule, the tool and the details in it.",
    summary: "What you paste into a chatbot may be kept or used by the company that runs it. Follow your employer’s rules first.",
    scene: { title: "Forty repair messages", lead: "You work for a letting agent. You need a one-page summary of forty repair messages from tenants. They include names, addresses and phone numbers. A free chatbot is already open in your browser. What do you do first?", options: [
      hmm("Take out the names, then paste in the rest", "Good thinking. An address or a phone number still points to a person, and nobody has said this tool is allowed. What would you check before that?"),
      ok("Find out which AI tools your employer allows, and for what", "Yes. The answer decides the tool, and what you may put in it."),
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
      hmm("Delete the chat, and don’t do it again", "Both are sensible. Your workplace may still need to know, as it isn’t only your information. Who would you tell?"),
      no("Say nothing, because telling people would only cause a fuss", "It’s natural to hope it blows over. An early word gives people more choices than a late one. Who looks after personal data where you work?"),
      ok("Tell your manager today, and say what went in", "Yes. Say which tool and when, too. If someone looks after personal data where you work, tell them as well."),
    ] }, { kind: "genuine", title: "The open day notice", lead: "Your employer provides an AI tool. The policy says it’s fine for general wording, with no personal details. You want plainer words for a public notice about an open day. What do you do?", options: [
      no("Use the free one you have at home, as it writes better", "It may well write better. It isn’t the tool your employer agreed to. Go back to the three checks. Which one fails?"),
      ok("Use your employer’s tool, then read the result against the notice", "Yes. The rule, the tool and the details all check out. Go ahead."),
      hmm("Write it by hand, to be on the careful side and avoid any doubt", "Nothing wrong with that. This use is allowed, though, so you don’t have to avoid it. Run the three checks. Do they pass?"),
    ] }],
    say: { prompt: "Tell someone at home or at work your three checks before you paste. Then finish: “If I want to paste work text into a chatbot, then I ...” Listener: ask “what if there isn’t a rule?”", example: ["Example: “If I want to paste work text into a chatbot, then I check the rule, the tool and the details. If there’s no rule, I ask.”"] },
    recall: "Without scrolling up, name the three checks before you paste.",
    back: "Come back in a week and say who at work you’d ask about AI tools. Nothing is stored.",
    action: { title: "Share the paste rule at home", steps: [
      "Pick a day this week. Find your workplace’s rules on AI tools, or note who to ask.",
      "At home, explain the rule to someone else in the family in one sentence.",
      "Agree a household version: no passwords, bank details or other people’s private information in a chatbot.",
      "Say it as an if-then: “If it’s about a real person, then it stays out.”",
    ] },
    talk: ["What do you paste into chatbots without thinking?", "Who at work would you ask about the rules?"],
    facilitator: "Facilitator: if someone owns up to a paste, say “lots of people have done that, who could you tell?” Don’t ask what was in it. Stop if it turns into a story about one named colleague.",
  }, {
    id: "check-the-output", title: "Check the output", minutes: 6, claim: "CLM-1621",
    aim: "After this, you can check a chatbot’s answer at its source, use what holds up, and say what you couldn’t check.",
    summary: "Chatbots can write confident answers that are wrong, including made-up sources. Check before you rely on it.",
    scene: { title: "Three links", lead: "You’re writing a briefing about bike parking at your office. The AI tool you’re allowed to use gives you three points, each with a web link. The first link opens, but the page is about car parks. What do you do?", options: [
      no("Ask the chatbot if its points are right, and go with its answer", "It’s quick. The chatbot can sound just as sure the second time. What could you look at that isn’t the chatbot?"),
      hmm("Drop the first point and keep the two that seem to be all right", "You’ve dealt with the one you know about. It’s also a hint about the others. What would back them up?"),
      ok("Open all three links and look for the line that backs each point", "Yes. A page can be real and still not say what the summary says."),
    ] },
    rule: [
      "You went to the source, and you looked for the line, not only the link.",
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
    say: { prompt: "Tell someone how you’d check a chatbot’s summary when it has links, and when it doesn’t. Then finish: “If a chatbot gives me an answer I’ll rely on, then I ...” Listener: ask “what if you can’t check part of it?”", example: ["Example: “If a chatbot gives me an answer I’ll rely on, then I find the line that backs it, and I say which parts I couldn’t check.”"] },
    recall: "Without scrolling up, what do you look for when you open a link: the page, or something on it?",
    back: "Come back in a week with one chatbot answer you checked. Say what you found. Nothing is stored.",
    action: { title: "Try a check together", steps: [
      "Pick an evening this week. Ask a chatbot a question you already know the answer to, with someone else in the family.",
      "Look at whether it got it right and whether its sources exist.",
      "Agree one thing you will always check before relying on a chatbot answer.",
      "Say it as an if-then: “If it matters, then we look it up somewhere else.”",
    ] },
    talk: ["When has a chatbot sounded sure and been wrong?", "What would you never rely on it for?"],
    facilitator: "Facilitator: if someone trusts the tidy answer, say “it does look finished, which line backs it?” Keep it to one example. Stop if it becomes a row about whether AI is good or bad.",
  }, {
    id: "the-voice-on-the-phone", title: "The boss’s voice on the phone", minutes: 6, claim: "CLM-1622",
    aim: "After this, you can check an urgent work call on a number you already had, then act on what you find.",
    summary: "A voice can be faked. If a call asks for money or secrets, hang up. Call back from a different phone, on a number you already have.",
    scene: { title: "Late shift", lead: "You’re on the late shift at a sports centre. The caller sounds just like Ruth, the area manager. “I’m locked out. A code has just gone to the office phone. Read it to me, quick, I’m about to walk into a meeting.” What do you do?", options: [
      ok("Hang up, and ring Ruth on the number in the staff list", "Yes. If it was Ruth, she’ll pick up or call you back. If it wasn’t, the code is still yours."),
      hmm("Ask her a question that only Ruth could answer", "It slows things down, which helps. Answers can be guessed or found out, though. Which number do you already have for her?"),
      no("Read it out. You’d know Ruth’s voice anywhere", "It may sound exactly like her. A voice can be copied, so it can’t be the check. What else have you got for Ruth?"),
    ] },
    rule: [
      "You didn’t try to judge the voice. You changed the route, and used a number you already had.",
      "Look at the ask, not the sound: money, a code or something private means you call back. If a landline is your only phone, first ring someone whose voice you know, or wait at least 10 to 15 minutes.",
      "If you’ve already paid or shared a work code, tell your manager at once. If it was your own money or a bank code, ring your bank straight away on the number on your card. If money has gone, also report it to Report Fraud on 0300 123 2040 (in Scotland, call Police Scotland on 101). If the code was for another account, open the real app or site yourself, change your password (and anywhere else you used it), sign out other devices, and use its official help.",
    ],
    cases: [{ kind: "changed", title: "Three faces on a screen", lead: "It’s a video call this time. You can see the finance director and two people you know. “Set up this new payee now. Don’t bring Sam in, it’s confidential.” Sam always signs off new payees. What do you do?", options: [
      no("Go ahead. You can see all three of them, so it must be real", "Faces feel like proof. Pictures can be faked as well as voices. What usually happens when there’s a new payee?"),
      ok("Leave the call and use the normal steps, with Sam", "Yes. A real request can go through the usual steps. Being told to skip one is a reason to stop."),
      hmm("Ask one of them to wave or turn round", "It’s a clever idea, and it may not show you anything. There’s a check that doesn’t rely on your eyes. Who normally signs this off?"),
    ] }, { kind: "genuine", title: "It really was Ruth", lead: "Next day, Ruth’s voice asks you to pay a pool repair firm today. You hang up and ring the number in the staff list. She answers. It was her. The order and the sign-off are in the system too. What do you do?", options: [
      hmm("Ask a colleague to look it over before you pay", "A second look is never wrong. You’ve reached Ruth, and the paperwork is there. What would you want them to look for?"),
      no("Refuse, because any urgent call about money is a trick", "Some are. This one came through your check. What did you find out when you rang the staff list number?"),
      ok("Pay the firm through the normal steps", "Yes. You checked, it held up, and now you can get on with it."),
    ] }],
    say: { prompt: "Tell someone what you’d say to a boss who sounds cross about being called back. Then finish: “If a call asks for money or a code, then I ...” Listener: play the boss and say “there’s no time!”", example: ["Example: “If a call asks for money or a code, then I hang up and ring the number I already had. I say: I do this with everyone.”"] },
    recall: "Without scrolling up, what tells you to call back: how the voice sounds, or what it asks for?",
    back: "Come back in a week and say your call-back line out loud again. Nothing is stored.",
    action: { title: "Agree a family callback rule", steps: [
      "Pick a day this week. Tell the family about the callback rule: hang up, then call back from a different phone, on a number you already have. If a landline is the only phone, first ring someone whose voice you know, or wait at least 10 to 15 minutes.",
      "Check everyone has each other’s numbers saved.",
      "Agree that nobody in the family will ever be cross about being called back.",
      "Say it as an if-then: “If one of us rings and asks for money, then we call back.”",
    ] },
    talk: ["Who at work could ask you to pay or share something?", "Which numbers do you already have for them?"],
    facilitator: "Facilitator: if someone says they’d know the voice, say “you might, and what’s your check if you’re wrong?” Don’t play fake voices to anyone. Stop if somebody has been caught out this way and doesn’t want to go over it.",
  }, {
    id: "payment-details-change", title: "New bank details by email", minutes: 6, claim: "CLM-1623",
    aim: "After this, you can check a change of bank details on a number from your own records, then act on what you find.",
    summary: "An email asking to change where money goes can be a trick. Check by phone on a number from your own records.",
    scene: { title: "Marek’s wages", lead: "You do the payroll. An email comes from Marek in the warehouse: “I’ve switched banks. Please pay my wages into this account from Friday.” It’s his name, and it sounds like him. What do you do?", options: [
      no("Change it. They’re his own wages, so who else would ask?", "It looks like it could only be Marek. Someone else could be using his email. How could you reach him without it?"),
      ok("Ring Marek on the number in his staff file", "Yes. That number was there before the email, so the email can’t have changed it."),
      hmm("Reply to the email and ask him to confirm it", "Checking is right. A reply goes back to whoever sent the message. What other way have you got to reach him?"),
    ] },
    rule: [
      "You left the email and used a number that was already in your records.",
      "It’s the same for a supplier, a landlord or a colleague. A new account means one call before you change anything.",
      "If money has already gone, ring the bank at once. If it was work money, tell your manager too. Then report it to Report Fraud on 0300 123 2040. In Scotland, call Police Scotland on 101.",
    ],
    cases: [{ kind: "changed", title: "A number that doesn’t work", lead: "A cleaning firm emails new bank details. You ring the number in your records, and it’s been cut off. The email says, “We’ve moved, use this mobile.” The invoice is due today. What do you do?", options: [
      hmm("Leave the old details in place, and wait to hear from them", "Not changing anything yet is right. Waiting could take a while, though. Where else might you find a number for them?"),
      no("Ring the mobile in the email, as it’s the only one left", "It feels like the only way through. It leads back to whoever wrote the email. Where might an older number be?"),
      ok("Hold the change, and find a number on their contract or website", "Yes. A late invoice can be sorted out. You need a route the email didn’t give you."),
    ] }, { kind: "genuine", title: "The change is real", lead: "You find the firm’s number on last year’s contract. Their accounts team says yes, the bank has changed, and reads out the same details. Your workplace asks for a second person to sign off changes. What do you do?", options: [
      ok("Make the change, and get it signed off", "Yes. You checked on your own route and it held up. The second person is the last step."),
      hmm("Leave it a month, in case something turns up", "It’s careful. The firm has confirmed it, and they’re waiting to be paid. Which step is left?"),
      no("Make the change without the sign-off, as the call has settled it", "The call was a strong check. The second person catches slips that you might miss. Who signs off where you work?"),
    ] }],
    say: { prompt: "Tell someone why replying to the email isn’t a check. Then finish: “If someone sends me new bank details, then I ...” Listener: ask “what if the number doesn’t work?”", example: ["Example: “If someone sends me new bank details, then I ring them on a number I had before the email came.”"] },
    recall: "Without scrolling up, name two places to find a number that the email didn’t give you.",
    back: "Come back in a week and try the same question on a bill at home. Nothing is stored.",
    action: { title: "Use it at home too", steps: [
      "Pick a day this week. Talk with someone at home about the household bills you pay by bank transfer, such as a builder or a landlord.",
      "Agree that any change of bank details gets a phone check on a number you already had.",
      "Save those numbers now, before anyone asks.",
      "Say it as an if-then: “If the account changes, then we ring before we pay.”",
    ] },
    talk: ["Which payments at home could someone try to redirect?", "Where would you find a number you already had?"],
    facilitator: "Facilitator: if someone would have paid, say “it was a very ordinary email, how else could you reach him?” Don’t ask anyone about their own bank details. Stop if someone has lost money this way and it’s upsetting them.",
  }, {
    id: "your-own-details", title: "Your own details in chatbots", minutes: 6, claim: "CLM-1624",
    aim: "After this, you can get useful help from a chatbot and leave out details that point to a real person.",
    summary: "Your own health, money and family details are worth keeping back from chatbots unless you’re sure where they go.",
    scene: { title: "The knee letter", lead: "A letter comes about your knee. It has your name, address, patient number and three lines you can’t follow. You think a chatbot could put it into plain words. What do you do?", options: [
      hmm("Cover your name, and photograph the rest", "A good start. The address and patient number still point to you. Which part do you need help with?"),
      no("Photograph all of it. It’s your letter, so it’s up to you", "It is up to you. Once it’s sent, you may not be able to take it back. How much of it does the chatbot need?"),
      ok("Type in only the three lines you can’t follow", "Yes. It has what it needs, and nothing that says who you are. For what it means for you, ask the clinic."),
    ] },
    rule: [
      "You asked for help with the words, not with the whole letter.",
      "The test: could someone tell who this is about? If so, take more out.",
      "The NCSC recommends not putting sensitive information into public chatbots.",
    ],
    cases: [{ kind: "changed", title: "Your brother’s money", lead: "Your brother has told you he’s behind on his loans. You want help finding the right words before you ring him. It isn’t your information this time. What do you do?", options: [
      ok("Ask for a kind way to start a talk about money, and leave him out of it", "Yes. You get the words you need, and his news stays with you."),
      no("Put in the whole story, as the advice will be better if it fits him", "More detail might make a better answer. It’s his news, and he told you. What could you ask without him in it?"),
      hmm("Ask your brother if he’d mind you using it", "Asking him is thoughtful. Even with a yes, you can leave most of it out. What’s the least it needs?"),
    ] }, { kind: "genuine", title: "A week of dinners", lead: "You want a chatbot to plan five quick dinners for four people, twenty minutes each, with no fish. What do you do?", options: [
      no("Add your names, ages and address, so it can find shops near you", "It sounds helpful. The meal plan doesn’t need any of it. What would you lose by leaving it out?"),
      ok("Ask it just like that", "Yes. It has all it needs, and nobody could tell who you are. Enjoy the help."),
      hmm("Leave out the number of people and the fish", "You can say as little as you like. These details don’t point to anyone, though. Could someone tell who this is about?"),
    ] }],
    say: { prompt: "Tell someone what you’d leave out of the knee letter, and why. Then finish: “If I want a chatbot’s help with something private, then I ...” Listener: ask “could someone still tell it’s you?”", example: ["Example: “If I want a chatbot’s help with something private, then I give it only the part I’m stuck on, with nothing that says who it’s about.”"] },
    recall: "Without scrolling up, say the test question for deciding what to take out.",
    back: "Come back in a week and try the test on the last thing you typed. Nothing is stored.",
    action: { title: "Agree what stays out", steps: [
      "Pick a day this week. Together, list what the family keeps out of chatbots: passwords, bank details, health details and other people’s information.",
      "Look at the settings of a chatbot someone in the family uses, and talk about what they say.",
      "Agree who to ask if you’re unsure.",
      "Say it as an if-then: “If someone could tell who it’s about, then we take more out.”",
    ] },
    talk: ["What would you never type into a chatbot?", "Who else’s details do you hold?"],
    facilitator: "Facilitator: if someone has shared a lot already, say “that’s common, what would you leave out next time?” Don’t ask to read their chats. Stop if the talk moves on to someone’s real health or money worries.",
  }, {
    id: "bring-it-home", title: "Bring it home", minutes: 6, claim: "CLM-1625",
    aim: "After this, you can open a calm talk about chatbots at home, and weigh up one real use with the habits you’ve learned.",
    summary: "The habits from work help at home: keep private details back, check what it says, and call back before you pay.",
    scene: { title: "Sunday lunch", lead: "Your dad reads out a poem a chatbot wrote for him. Your teenager rolls their eyes: “Everyone uses it for everything.” You’ve learned a lot about this at work. How do you bring it up?", options: [
      ok("Ask each of them to show you one thing they use it for", "Yes. You find out what really happens, and they get to go first."),
      hmm("Put your work’s AI rules in the family chat", "The rules may be good ones. They were written for work, and nobody has had a say. What could you ask first?"),
      no("Tell them both to stop until you’ve worked out some rules", "You want to get it right. A ban can end the talk before it starts. What would you like to know from them?"),
    ] },
    rule: [
      "You asked before you told. People are more open when they’ve shown you something first.",
      "Then you can bring in the three habits, one at a time.",
    ],
    cases: [{ kind: "changed", title: "It’s your turn", lead: "Your teenager says, “You told us the pool shut at six because a chatbot said so. It shut at five.” They’re right. What do you say?", options: [
      no("Point out that they’ve got plenty of things wrong with it as well", "That may be true. It turns the talk into a contest. What could you say that lets them be right?"),
      hmm("Say that you were in a rush that day", "Probably so, and it happens to all of us. It leaves out the useful part. What would you do next time?"),
      ok("“Fair point.” Then look on the pool’s own site together", "Yes. You’ve shown them the habit, and that nobody has to be perfect."),
    ] }, { kind: "genuine", title: "Dad’s invitation", lead: "Your dad asks a chatbot for an invitation. He types: “A friendly note for a street party in July. Bring a dish to share.” He asks you, “Is this all right?” What do you say?", options: [
      hmm("Offer to write the invitation for him", "That’s kind. He was doing fine, though. What could you check with him, and then leave him to it?"),
      ok("“Yes, that’s fine. Read it through before you send it”", "Yes. No private details, nothing to pay, and he’ll check it. It’s a good use."),
      no("“Better not. You can’t trust those things”", "Being careful is fair. Go through the habits: private details, checking, paying. Does his note trip any of them?"),
    ] }],
    say: { prompt: "Tell someone the three habits, in your own words. Then finish: “If someone at home shows me something from a chatbot, then I ...” Listener: say which habit would help you most.", example: ["Example: “If someone at home shows me something from a chatbot, then I ask how they used it, and we check one thing together.”"] },
    recall: "Without scrolling up, name the three habits from this track.",
    back: "Come back in a month and ask which habit has stuck. Nothing is stored.",
    action: { title: "Hold a family chat", steps: [
      "Pick a meal this week. Ask everyone how they use chatbots, and listen first.",
      "Share the three habits: keep private details back, check what it says, call back before you pay.",
      "Agree one household rule together and write it down.",
      "Say it as an if-then: “If one of us isn’t sure, then we ask each other.”",
    ] },
    talk: ["What do you find chatbots useful for?", "Which habit is hardest to keep?"],
    facilitator: "Facilitator: if someone gets lectured, say “let’s hear how they use it first”. Keep the first talk to ten minutes. Stop if it becomes two people against one, and pick it up another day.",
  }],
};
