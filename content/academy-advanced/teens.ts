/**
 * KW-ADVLIB advanced track: a parent and a teenager doing it together. Draft wording, claims pending Ben
 * (CLM-1605, CLM-1610 to CLM-1615). Every case is made up. Nothing here asks a parent to watch a teenager's
 * phone, messages or location: each family action is agreed together.
 * "AI and homework" uses one fact: https://www.ncsc.gov.uk/guidance/ai-and-cyber-security-what-you-need-to-know
 * (AI tools can present incorrect statements as facts), read 21 Dec 2026.
 */
import { hmm, no, ok } from "../../lib/academy/steps";
import type { AdvancedTrack } from "../../lib/academy/advanced";

export const TEENS: AdvancedTrack = {
  id: "teens",
  name: "Teens, together",
  who: "A parent and a teenager",
  how: "A parent and a teenager do each session side by side. The teenager reads, the parent asks. About 10 minutes each.",
  claim: "CLM-1605",
  route: "hard-cases",
  sessions: [{
    id: "group-chat-screenshots", title: "Screenshots in the group chat", minutes: 8, claim: "CLM-1610",
    aim: "After this, you can decide whether to pass on a screenshot by asking whose words they are and whether they said yes.",
    summary: "A screenshot can travel far beyond the chat it came from. Ask before you share someone else’s words or picture.",
    scene: { title: "Theo’s long message", lead: "Theo wrote one person a long message about being dropped from the team. Now a picture of it is in the year group chat, with laughing faces under it. A friend at another school texts you: “Send it, I need to see this.” What do you do?", options: [
      no("Crop out Theo’s name, then send it", "Cropping hides the name. The words are still Theo’s, and people can often work out who wrote them. Who would need to say yes?"),
      ok("Say you’re not sending it, and let Theo know quietly", "Yes. That’s one less copy, and Theo hears it from someone kind."),
      hmm("Don’t send it, then mute the chat so you don’t have to see any more", "Not sending it is a real help. Theo may not know it’s out there. What could you tell him?"),
    ] },
    rule: [
      "You looked at whose words they were, and whether he had said yes. He hadn’t.",
      "You can’t pull back the copies that are out. You can always stop yours.",
    ],
    cases: [{ kind: "changed", title: "A message that worries you", lead: "This screenshot is different. Kit has written that some older pupils said they’ll be waiting for him after school tomorrow. Kit hasn’t said you can share it. What do you do?", options: [
      ok("Show it to an adult at home or school today, and don’t pass it round", "Yes. When someone could get hurt, telling an adult who can help comes before asking. If they don’t act today, tell another adult. If Kit is in danger now, call 999."),
      no("Post it in the year chat so that everyone can look out for Kit tomorrow", "You want to help him. More copies could reach the people he’s worried about. Who is one person that could step in?"),
      hmm("Message Kit to ask if he’s all right", "Kind, and worth doing. It still leaves the two of you holding this. Which adult could help today?"),
    ] }, { kind: "genuine", title: "The revision plan", lead: "Priya made a revision plan. She posts a picture of it in the chat and writes: “Pass this on to anyone who missed the lesson.” Your cousin missed it. What do you do?", options: [
      hmm("Ask Priya again before you send it", "Asking is never wrong. Here she has already said yes, in writing. What else in the picture is worth a look?"),
      no("Don’t send it. Screenshots shouldn’t be passed on", "The question is whose words they are and if they said yes. Read Priya’s message again. What did she say?"),
      ok("Look the picture over, then send it to your cousin", "Yes. It’s hers, and she said yes. A quick look makes sure nothing else is showing."),
    ] }],
    say: { prompt: "Teenager, tell your parent why you’d send Priya’s plan but not Theo’s message. Then finish: “If someone asks me for a screenshot, then I ...” Parent: ask “what if you were worried about them?”", example: ["Example: “If someone asks me for a screenshot, then I ask whose words they are and if they said yes. If I’m worried, I tell an adult.”"] },
    recall: "Without scrolling up, name the two questions to ask about a screenshot, and the one time you’d go to an adult first.",
    back: "Come back in a week and say how you’d answer a friend who says “just send it”. Nothing is stored.",
    action: { title: "Agree a screenshot rule", steps: [
      "Pick a day this week. Talk about a time a screenshot was shared that someone didn’t want shared. No names needed.",
      "Agree one family rule for sharing other people’s messages and pictures, for parents too.",
      "Write the rule down somewhere you’ll both see it.",
      "If someone is threatened for real, tell a parent, carer or your school’s safeguarding lead straight away. If anyone is in danger now, call 999. If you’re under 19 and can’t tell an adult you know, call Childline free on 0800 1111.",
      "Finish it with an if-then: “If I want to share someone’s words, then I ask them first.”",
    ] },
    talk: ["Is there anything you’d be upset to see screenshotted?", "What makes it hard to say no in a group chat?"],
    facilitator: "Adult: if an answer goes wrong, say “lots of people would do that, whose words are they?” Don’t ask to see the real chat. Stop if it gets close to something that has really happened, and just listen.",
  }, {
    id: "asking-before-posting", title: "Asking before you post", minutes: 8, claim: "CLM-1611",
    aim: "After this, you can get a clear yes before you post someone’s photo, and stick to what they said yes to.",
    summary: "If other people are in your photo, ask them before you share it. Asking first works both ways in a family.",
    scene: { title: "The climbing wall clip", lead: "You filmed your friends at a climbing wall. In the clip, Ines slips, shrieks and lands flat on the mat. Everyone laughed, and so did she. You want to post it tonight. What do you do?", options: [
      ok("Show Ines the clip and ask if she’s happy for you to post it", "Yes. She gets to see what other people will see, and then decide."),
      hmm("Ask the group “anyone mind?” and wait an hour", "Asking is the right idea. No reply isn’t the same as yes. Whose answer do you need most?"),
      no("Post it. Ines was laughing as much as anyone", "She laughed with a few friends in the room. A post reaches more people than that. What could you ask her?"),
    ] },
    rule: [
      "You looked for a clear yes from the person in the clip. Laughing at the time isn’t a yes, and nor is silence.",
      "A yes also has edges. It covers this photo, in this place, for these people.",
    ],
    cases: [{ kind: "changed", title: "The parent’s turn", lead: "Swap seats: the parent answers this one. Your teenager said you could put their exam day photo in the family chat. Now your work newsletter wants pictures of proud families. What do you do?", options: [
      hmm("Send the newsletter a photo of the cake instead", "That leaves them out of it, which is thoughtful. They might like to be asked, though. What would you say?"),
      no("Send it. They’ve already said yes to that photo", "They said yes to the family chat. Your workmates are a new crowd. What has changed since they agreed?"),
      ok("Ask again, because this is for new people", "Yes. Same photo, new audience, new question."),
    ] }, { kind: "genuine", title: "Four yeses", lead: "You want to post a photo from a charity car wash. All four people in it have seen it and said yes to your page. Dev added, “but don’t tag me”. What do you do?", options: [
      no("Post it and tag all four, so that they can find it easily", "Three of them won’t mind. Dev’s yes came with one condition. Read it again. What did he ask for?"),
      ok("Post it on your page and leave Dev’s tag off", "Yes. You asked, you got an answer, and you stuck to it."),
      hmm("Keep it to yourself in case someone changes their mind", "Holding back is never wrong. You do have four clear answers here. If someone changes their mind, what could you do then?"),
    ] }],
    say: { prompt: "Teenager, explain to your parent what a clear yes sounds like. Then finish: “If I want to post someone’s photo, then I ...” Parent: finish the same line about photos of your teenager.", example: ["Example: “If I want to post someone’s photo, then I show it to them, ask, and post it only where they said yes.”"] },
    recall: "Without scrolling up, name two things that look like a yes but aren’t one.",
    back: "Come back in a week and say if either of you asked before posting. Nothing is stored.",
    action: { title: "Swap the ask", steps: [
      "Pick a day this week. Parent: show the teenager the last three photos of them you shared, and ask if they’re happy with each.",
      "Teenager: say which ones, if any, you’d like taken down or kept to family.",
      "Agree that from now on you both ask before posting a photo of the other.",
      "Say it as an if-then: “If you’re in the photo, then I ask you first.”",
    ] },
    talk: ["Which photos of you would you rather keep private?", "How would you like to be asked?"],
    facilitator: "Adult: go first with your own slip. Try “I posted that one without asking. Sorry. Shall I take it down?” Don’t argue for a photo they dislike. Stop if it turns into a list of old complaints.",
  }, {
    id: "who-sees-where-you-are", title: "Who sees where you are", minutes: 8, claim: "CLM-1612",
    aim: "After this, you can decide about sharing your location by asking who sees it, what it’s for and when it stops.",
    summary: "Some apps can show your location to friends. Choose together who sees it, and when it is switched off.",
    scene: { title: "The running app", lead: "You’ve started using a running app. It draws each run on a map, and all 63 of your followers can see it. Most of your runs start at your front door. You like the app. What do you change first?", options: [
      hmm("Swap your real name for a nickname, so the map isn’t linked to you", "A good step. The map still shows where each run starts. Who can see the map?"),
      no("Nothing. They chose to follow you, so you must know them", "Some of them, yes. How many of the 63 have you met? What does the map tell the rest?"),
      ok("Look for a setting that limits the map to people you pick", "Yes. You keep the app, and you choose who sees your front door."),
    ] },
    rule: [
      "You asked who could see it. Two more questions help: what is it for, and when does it stop?",
      "If you can answer all three, you can choose. If you can’t, turn it off until you can.",
    ],
    cases: [{ kind: "changed", title: "“If you trusted me”", lead: "Someone you’re seeing texts: “If you trusted me, you’d share your location all the time. I share mine.” You like them a lot. What do you say?", options: [
      no("Turn it on, to show you’ve got nothing to hide", "Trust and a map are two different things. You can like someone and still say no. What is it for, and when would it stop?"),
      ok("“I like you, and I don’t share it all the time. I’ll text when I’m there”", "Yes. It’s warm and it’s clear. If they keep pushing, that’s worth telling someone you trust."),
      hmm("Say you’ll think about it, and talk to someone you trust", "Never wrong, and it gives you time. What could you say to them when you’ve thought it over?"),
    ] }, { kind: "genuine", title: "A day in the city", lead: "You, two friends and your older cousin are off to a big outdoor music day. Your cousin says, “Let’s share locations until ten tonight, so we don’t lose each other.” What do you do?", options: [
      ok("Share it with the three of them, set to end at ten", "Yes. You know who, what for and when it stops. That’s a good use of it."),
      hmm("Leave it off and pick a place to meet if anyone gets lost", "A meeting place is a good plan, and it works with a flat battery. Sharing for one day can be fine too. Can you answer the three questions?"),
      no("Share it and leave it running for next time you all go out", "You’ve got who and what for. An open end is easy to forget about. What’s the third question?"),
    ] }],
    say: { prompt: "Teenager, teach your parent the three questions about sharing a location. Then finish: “If someone asks for my location, then I ...” Parent: say how the questions work for your own phone.", example: ["Example: “If someone asks for my location, then I ask who sees it, what it’s for and when it stops.”"] },
    recall: "Without scrolling up, say the three questions about sharing where you are.",
    back: "Come back in a week and see if anything you turned on is still running. Nothing is stored.",
    action: { title: "Check location together", steps: [
      "Pick a day this week to sit down together. Teenager: open each app you use that has a map and show the parent who can see your location.",
      "Change anything that shows more than you want, with the teenager deciding.",
      "Agree how either of you can bring it up if something changes.",
      "Say one if-then each: “If I turn it on, then I choose when it stops.”",
    ] },
    talk: ["Who would you be happy to share your location with?", "Is there anyone you’d want to stop seeing it?"],
    facilitator: "Adult: keep your hands off the phone. Try “show me what you’d change”. If they name someone who is pushing them, say “thank you for telling me” and drop the exercise. Stop if it starts to feel like an inspection.",
  }, {
    id: "ai-and-homework", title: "AI and homework", minutes: 8, claim: "CLM-1613",
    aim: "After this, you can check what a task allows, use a chatbot inside that, and test its answer before you rely on it.",
    summary: "Chatbots can help you understand homework, but schools have their own rules, and the answers can be wrong.",
    scene: { title: "The river case study", lead: "Your geography write-up is due on Thursday. A chatbot gives you a neat page about a river flood, with dates, figures and the name of a report. The task sheet doesn’t mention AI. What do you do?", options: [
      no("Use it as it is. It names a report, so the figures must be real ones", "A named report looks solid. The name can be made up, or the report may say something else. Where could you look it up?"),
      hmm("Put it all into your own words, so that it’s your work", "That makes you think about it. It doesn’t tell you if the figures are right, or if this use is allowed. Which would you check first?"),
      ok("Ask what’s allowed, and check the figures in a class source", "Yes. Two checks, and both are done before Thursday."),
    ] },
    rule: [
      "You split it into two checks. Is this use allowed? Is this answer right?",
      "The UK’s National Cyber Security Centre says AI tools can present incorrect statements as facts. A confident tone tells you nothing.",
    ],
    cases: [{ kind: "changed", title: "Your partner’s slide", lead: "You and Ravi are giving a talk together tomorrow. You see that one of his slides is pure chatbot, down to “Here is your slide!” at the top. Your teacher said no AI writing. What do you do?", options: [
      ok("Tell Ravi what you’ve seen, and redo that slide together tonight", "Yes. It’s fair to Ravi, and the talk ends up as work you can both explain."),
      hmm("Fix the slide yourself and don’t mention it", "That sorts the slide. Ravi won’t know why it changed, and he has to speak about it. What could you say to him?"),
      no("Leave it. It’s his slide, so any trouble over it is his as well", "It feels like his problem. Both your names are on the talk. What’s one friendly line you could send?"),
    ] }, { kind: "genuine", title: "Your teacher says yes", lead: "Your Spanish teacher says: “You can use a chatbot to ask you practice questions before the speaking test.” What do you do?", options: [
      hmm("Leave it alone and use your flashcards", "Flashcards work well. This is allowed too, so you can pick. How would you test what it tells you?"),
      ok("Let it quiz you, and look up any answer that surprises you", "Yes. You’re inside the rule, you do the thinking, and you check it."),
      no("Get it to write you some full answers, and learn those by heart", "The yes was for practice questions. This way the chatbot does the Spanish. What could you ask it to do instead?"),
    ] }],
    say: { prompt: "Teenager, explain to your parent the two checks you make before you use a chatbot’s answer. Then finish: “If I use a chatbot for school, then I ...” Parent: ask “what if the task doesn’t say?”", example: ["Example: “If I use a chatbot for school, then I find out what’s allowed and check its answer somewhere else.”"] },
    recall: "Without scrolling up, name the two checks: one about the rules and one about the answer.",
    back: "Come back in a week with one thing a chatbot got wrong, or one you checked and found right. Nothing is stored.",
    action: { title: "Find the school’s rule", steps: [
      "Pick a day this week. Look together for what the school says about AI tools in homework, or plan to ask a teacher.",
      "Teenager: show the parent one way you use a chatbot that helps you learn.",
      "Agree what you’ll do when you’re not sure if a use is allowed.",
      "Say it as an if-then: “If the task doesn’t say, then I ask before I start.”",
    ] },
    talk: ["When does a chatbot help you learn, and when does it do it for you?", "Have you seen it get something wrong?"],
    facilitator: "Adult: ask “show me how you’d use it”, not “did you cheat?” If they tell you they’ve handed in chatbot work, say “thanks for being straight, what’s the next step?” Stop if they’re tired or it turns into a telling-off.",
  }, {
    id: "friends-made-online", title: "Friends made online", minutes: 8, claim: "CLM-1614",
    aim: "After this, you can keep back the details that show where to find you, and check who someone is before you share more.",
    summary: "Friends you meet in games and apps can be real friends. Keep personal details back from anyone you only know online.",
    scene: { title: "Saturday’s match", lead: "You’ve built a whole town in a game with someone called Fen. You’ve never met. Tonight Fen writes: “You play football, right? Which club? What time’s the match on Saturday?” What do you say?", options: [
      hmm("Say you play, but not for which club", "Less is good. Small clues can still add up over time. Is there a line that closes the question in a friendly way?"),
      ok("“I keep that stuff private. Shall we finish the bridge?”", "Yes. It’s friendly and it’s clear. If Fen asks again, stop chatting and tell an adult you trust."),
      no("Tell Fen. After all these weeks it would be rude not to", "It can feel rude. A club and a time say where you’ll be, though. What’s a friendly way to say you keep that private?"),
    ] },
    rule: [
      "You kept back the detail and stayed friendly. If someone keeps asking, stop chatting and tell an adult.",
      "The details to hold on to are the ones that say where to find you: school, club, street, times and phone number.",
    ],
    cases: [{ kind: "changed", title: "Another app", lead: "Next week Fen writes: “Chat here is so slow. Add me on this other app, you just need your phone number.” What do you do?", options: [
      no("Add Fen, as you can always block them later if it gets weird", "Blocking later sounds like a way out. It doesn’t take your number back. Who could you show this to before you reply?"),
      hmm("Leave the message where it is, carry on playing together as normal, and just hope Fen forgets about asking", "You don’t owe Fen an answer. Carrying on as normal leaves you dealing with this alone, though. Which adult could you show the message to today?"),
      ok("Don’t share your number or switch apps. Pause the chat and tell a trusted adult before replying", "Yes. When someone you’ve only met in a game asks for your number or to move to another app, it’s a warning sign, even if they’ve been friendly. You’ve done nothing wrong. Your adult can help you save the message, then block and report Fen in the game."),
    ] }, { kind: "genuine", title: "Is it Jaya?", lead: "A friend request comes from “MangoToast”: “It’s Jaya from orchestra! New account.” You see Jaya at rehearsal on Thursday. What do you do?", options: [
      ok("Ask Jaya on Thursday, and accept if it’s hers", "Yes. A quick check with the real person, and then you can say yes."),
      no("Accept it now. Only Jaya would know about orchestra", "It could well be her. Other people know you’re both in the orchestra too. Where will you see her next?"),
      hmm("Ignore it, as you can’t be sure who it is", "Nothing goes wrong if you wait. If it is Jaya, she might feel left out. How could you find out this week?"),
    ] }],
    say: { prompt: "Teenager, tell your parent why you’d say yes to Jaya but keep your club from Fen. Then finish: “If an online friend asks where I’ll be, then I ...” Parent: just listen, then ask “what would you say, word for word?”", example: ["Example: “If an online friend asks where I’ll be, then I say I keep that private. If they ask again, or want to move to another app, I stop and tell an adult.”"] },
    recall: "Without scrolling up, name three details that show someone where to find you.",
    back: "Come back in a week and try your “I keep that private” line again, in your own words. Nothing is stored.",
    action: { title: "Agree what stays private", steps: [
      "Pick a day this week. Together, list the details you keep back from people you only know online: school, address, where you’ll be.",
      "Teenager: say who you’d tell if something online felt off.",
      "Parent: say how you’ll react calmly if they do tell you.",
      "Know where to get help. If a child is in danger now, call 999. If you’re worried about how someone is behaving towards a child online, report it to CEOP at ceop.police.uk. For advice, adults can call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm. Anyone under 19 can call Childline free on 0800 1111.",
      "Say it as an if-then: “If someone online asks where to find me, then I say I keep that private. If they ask again, or want to move to another app, I stop and tell an adult.”",
    ] },
    talk: ["How can you tell when an online friend is who they say they are?", "What would make it easier to tell a parent?"],
    facilitator: "Adult: don’t run online friends down. Try “what do you like about playing with them?” Stop if your teenager tells you about something real, and say “thank you for telling me, I’m listening”. Leave the rest of the session for another day.",
  }, {
    id: "spending-in-apps", title: "Spending in apps and games", minutes: 8, claim: "CLM-1615",
    aim: "After this, you can work out the real cost of something in a game and check it against a plan before you pay.",
    summary: "Games and apps are built to make spending quick. Agree a spending plan before the next offer appears.",
    scene: { title: "The storm chest", lead: "A chest costs 900 gems. You have 250. Gems come in packs of 500, at four pounds a pack. A clock says the chest goes in eight minutes. What do you do?", options: [
      ok("Work out the total in pounds and check it with your plan", "Yes. You need 650 more gems. That’s two packs, so eight pounds. Now it’s a real choice."),
      no("Buy two packs quickly, before the clock runs out and it’s gone", "The clock makes it hard to think. Say the total out loud in pounds first. Would you still want it tomorrow?"),
      hmm("Let the clock run out and look again tomorrow", "Waiting is never wrong. You’ll still want to know the total. How many packs would it take?"),
    ] },
    rule: [
      "You turned gems back into pounds. Coins, gems and packs make it harder to see what you’re paying.",
      "Then you checked it with a plan made on a calm day, not with a clock running.",
    ],
    cases: [{ kind: "changed", title: "The mystery box", lead: "You want one rare hat. It isn’t sold on its own. It might be in a mystery box that costs two pounds. Your friend got it on her second go. What do you do?", options: [
      no("Keep opening boxes until the hat turns up", "It worked for your friend, so it’s tempting. Nobody can say how many boxes you’d need. What are you sure to get for two pounds?"),
      hmm("Set a limit of one box, whatever you get", "A limit is a good idea. One box may have nothing you want in it. Would you be happy with that?"),
      ok("Skip it, unless you’d like anything in the box", "Yes. You can’t work out the cost of the hat, only the cost of a try."),
    ] }, { kind: "genuine", title: "The new levels", lead: "You’ve played one game all year. It has new levels for eight pounds. The full cost is on the screen. Your family plan says up to ten pounds a month, from your own gift card. You’ve spent nothing yet. What do you do?", options: [
      hmm("Save the card for something bigger later on", "Saving is a fine choice. This one fits the plan too, so you’re free to enjoy it. Which would you like more?"),
      ok("Check the total once more, then buy it", "Yes. You know the cost, it’s in the plan and it’s your card. Enjoy it."),
      no("Use the card saved on your parent’s phone and pay them back", "You mean to pay it back, and it’s quicker. The plan says your own card. Whose yes would you need for theirs?"),
    ] }],
    say: { prompt: "Teenager, show your parent how you’d work out what 900 gems cost. Then finish: “If an offer has a clock on it, then I ...” Parent: say one time a sale hurried you.", example: ["Example: “If an offer has a clock on it, then I work out the total in pounds and check the plan first.”"] },
    recall: "Without scrolling up, say what the storm chest would really cost, and how you worked it out.",
    back: "Come back in a month and see if the plan still suits you both. Nothing is stored.",
    action: { title: "Make a spending plan", steps: [
      "Pick a day this week. Agree a monthly amount, if any, the teenager can spend in apps and games.",
      "Agree whose card or gift card is used and who says yes to a purchase.",
      "Agree what happens if something is bought by mistake.",
      "Finish with an if-then: “If it isn’t in the plan, then we talk before anyone pays.”",
    ] },
    talk: ["Which offers are hardest to say no to?", "What would you spend your own money on?"],
    facilitator: "Adult: don’t call the game a waste of money. Try “what makes that one worth it to you?” If they’ve overspent, say “thanks for telling me, let’s look at it together”. Stop if you both start adding up the past.",
  }],
};
