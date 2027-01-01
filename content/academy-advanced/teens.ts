/**
 * KW-ADVLIB advanced track: a parent and a teenager doing it together. Draft wording, claims pending Ben
 * (CLM-1605, CLM-1610 to CLM-1615). Every case is made up. Nothing here asks a parent to watch a teenager's
 * phone, messages or location: every family action uses a made-up example, and "no" is always a full answer.
 * One option in each choice continues, so that option takes in saying no, waiting or getting help. Nothing that
 * keeps something private or money unspent is ever sent back to "choose again".
 * "AI and homework" uses one fact: https://www.ncsc.gov.uk/guidance/ai-and-cyber-security-what-you-need-to-know
 * (AI tools can present incorrect statements as facts), read 21 and 27 Dec 2026.
 */
import { hmm, no, ok } from "../../lib/academy/steps";
import type { AdvancedTrack } from "../../lib/academy/advanced";

export const TEENS: AdvancedTrack = {
  id: "teens",
  name: "Teens, together",
  who: "A teenager and an adult they trust",
  how: "A teenager and an adult they trust do each session side by side. Either of you can read aloud or ask the questions. Make up your answers if you like, and stop at any time without saying why. About 10 minutes each.",
  claim: "CLM-1605",
  route: "hard-cases",
  sessions: [{
    id: "group-chat-screenshots", title: "Screenshots in the group chat", minutes: 10, claim: "CLM-1610",
    aim: "After this, you can check who and what a screenshot shows, decide when to keep it private, and know when to get help straight away.",
    summary: "A screenshot can travel far beyond the chat it came from. With everyday messages, ask before you share someone else’s words or picture. If someone could get hurt, get help now. You don’t need permission for that.",
    scene: { title: "Theo’s long message", lead: "Theo wrote one person a long message about being dropped from the team. Now a picture of it is in the year group chat, with laughing faces under it. A friend at another school texts you: “Send it, I need to see this.” What do you do?", options: [
      no("Crop out Theo’s name, then send it", "Cropping hides the name. Someone may still know the words are Theo’s. If you’ve already sent it, ask your friend to delete it and not pass it on. Whose yes would you need?"),
      ok("Don’t send it. Say no, or just don’t answer", "Yes. That’s one less copy, and you don’t have to give a reason. You could tell Theo you’re sorry it’s going round, if you want to. If people keep laughing at him, tell an adult you trust. You don’t have to sort it out alone."),
      hmm("Don’t send the picture, but tell your friend what it says", "That’s one less copy, which helps. Theo’s private words still get passed on. Has he said you can share them?"),
    ] },
    rule: [
      "You thought about whose words they were. You hadn’t heard Theo say yes, so you didn’t pass them on.",
      "If you’ve already shared something like this, take it down where you can and stop there. If someone is upset or being picked on, tell an adult you trust. A teacher is fine too.",
      "Some pictures must never be passed on, whatever anyone says. Don’t open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18. Tell an adult you trust now.",
    ],
    cases: [{ kind: "changed", title: "A message that worries you", lead: "This screenshot is different. Kit has written that some older pupils said they’ll be waiting for him after school tomorrow. Kit hasn’t said you can share it. What do you do?", options: [
      ok("Tell an adult you trust now what it says, and don’t pass it round", "Yes. You don’t need Kit’s permission to get help. If anyone is in immediate danger or someone is threatening violence, call 999 now. If it isn’t an emergency, call the police on 101 with the adult. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. If that adult doesn’t help, tell a different one straight away."),
      no("Post it in the year chat so that everyone can look out for Kit tomorrow", "You want to help him. More copies could reach the people he’s worried about. If anyone is in immediate danger or someone is threatening violence, call 999 now. Otherwise, tell an adult you trust now. The police are on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. What could an adult do that the chat can’t?"),
      hmm("Message Kit to ask if he’s all right", "That’s kind. It still leaves the two of you holding this. If anyone is in immediate danger or someone is threatening violence, call 999 now. Otherwise, tell an adult you trust now. The police are on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. What could an adult do that you two can’t?"),
    ] }, { kind: "genuine", title: "The revision plan", lead: "Priya made a revision plan. She posts a picture of it in the chat and writes: “Pass this on to anyone who missed the lesson.” Your cousin missed it. What do you do?", options: [
      hmm("Send it straight on, as Priya has said yes", "She has said yes to this. A picture can show more than we notice, though, like someone’s name or another message. What would you look for before you send it?"),
      no("Post it on your page too, so that anyone can use it", "It’s a helpful thought. Priya said yes to people who missed the lesson, and your page could reach many more. If you’ve already posted it, take it down. Who did she say it was for?"),
      ok("Check it shows only her plan. Then send it, or don’t", "Yes. It’s hers, and she said who it’s for. If another message, a name or a private detail is showing, don’t send it. Ask Priya for just the plan. You can also leave it to her."),
    ] }],
    say: { prompt: "Say it, write it or think it: why might you send Priya’s plan but not Theo’s message? Then finish: “If someone asks me for a screenshot, then I ...” Adult: you could ask, “What if someone might get hurt?” Anyone can pass.", example: ["Example: “If someone asks me for a screenshot, then I can say no. Before I share one, I check what it shows and who said yes. If someone could get hurt, I tell an adult I trust now.”"] },
    recall: "Without scrolling up, think of two things to check before you share a screenshot. When would you get help straight away, without asking first?",
    back: "Come back in a week and think of a way to say no to “just send it”. Your practice answers aren’t saved.",
    action: { title: "Agree a screenshot rule", steps: [
      "If someone is being threatened for real, don’t wait for a family talk. If anyone is in immediate danger or someone is threatening violence, call 999 now. Otherwise, tell an adult you trust now, and call the police on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. If you’re under 19 and can’t tell an adult you know, call Childline free on 0800 1111.",
      "Pick a day this week. Use Theo’s made-up message. What might have upset him? What could a friend do? You don’t need to talk about a real chat.",
      "Agree one family rule for sharing other people’s messages and pictures, for adults too.",
      "Write the rule down somewhere you’ll both see it.",
      "Finish it with an if-then: “If I want to share someone’s everyday words, then I ask them first. If someone could get hurt, then I get help first.”",
    ] },
    talk: ["Why might Theo not want his message passed round?", "What makes it hard to say no in a group chat?"],
    facilitator: "Adult: if an answer goes wrong, say “that’s a tempting one, whose words are they?” Don’t ask to see a real chat or picture. They can tell you what happened. Stop if it gets close to something that has really happened, and just listen. Then use the help at the top of this page if you’re worried.",
  }, {
    id: "asking-before-posting", title: "Asking before you post", minutes: 9, claim: "CLM-1611",
    aim: "After this, you can get a clear yes before you post someone’s photo, and stick to what they said yes to.",
    summary: "If other people are in your photo, ask them before you share it. Asking first works both ways in a family.",
    scene: { title: "The climbing wall clip", lead: "You filmed your friends at a climbing wall. In the clip, Ines slips, shrieks and lands flat on the mat. Everyone laughed, and so did she. You want to post it tonight. What do you do?", options: [
      ok("Keep it to yourself, unless everyone in it has seen it and said yes", "Yes. Show each person the clip. Say where you want to post it and who could see it. If anyone says no, isn’t sure or doesn’t reply, don’t post it. You never have to post it."),
      hmm("Ask the group “anyone mind?” and wait an hour", "Asking is the right idea. No reply isn’t the same as yes, and it can be hard to say no in front of a group. How could you ask each person?"),
      no("Post it. Ines was laughing as much as anyone", "She laughed with a few friends in the room. A post could reach more people than that. If you’ve already posted it, take it down and tell the people in it. What could you ask them?"),
    ] },
    rule: [
      "You looked for a clear yes from everyone people could recognise, not only Ines. Laughing at the time isn’t a yes, and nor is silence.",
      "A yes is for this photo, these people and this place. Ask again if anything changes. Anyone can take a yes back. If they do, take the post down and ask anyone who shared it to do the same.",
      "Has someone posted a picture that upsets you? Report it in the app and tell an adult you trust now. A teacher is fine too. Don’t copy it or pass it on.",
    ],
    cases: [{ kind: "changed", title: "The adult’s turn", lead: "Swap seats: the adult answers this one. Imagine your teenager said you could put their exam day photo in the family chat. Now your work newsletter wants pictures of proud families. What do you do?", options: [
      hmm("Blur their face, then send it in", "That hides their face. Workmates who know you could still guess who it is. They said yes to the family chat only. What could you ask them?"),
      no("Send it. They’ve already said yes to that photo", "They said yes to the family chat. Your workmates are a new crowd. What has changed since they agreed?"),
      ok("Leave them out of it, or ask them again", "Yes. You could send a photo of the cake and leave it there. If you’d like to use theirs, it’s a new crowd, so it’s a new question. They can say no."),
    ] }, { kind: "genuine", title: "Four yeses", lead: "You want to post a photo from a charity car wash. All four people in it have seen it and said yes to your page. Dev added, “but don’t tag me”. What do you do?", options: [
      no("Post it and tag all four, so that they can find it easily", "They said yes to the photo. Nobody said yes to a tag, and Dev said no. If you’ve already tagged people, take the tags off. What did each person agree to?"),
      ok("Post it on your page with no tags, or keep it to yourself", "Yes. Both are fine. All four said yes to this photo on your page. Leave every tag off, unless that person says yes to it."),
      hmm("Tag the other three, and leave Dev’s tag off", "You listened to Dev. The others said yes to the photo, and nobody asked them about tags. What could you ask them first?"),
    ] }],
    say: { prompt: "Say it, write it or think it: what does a clear yes sound like? Then finish: “If I want to post someone’s photo, then I ...” Adult: finish the same line about photos of your teenager. Anyone can pass.", example: ["Example: “If I want to post someone’s photo, then I show it to them, ask, and post it only where they said yes. If they say no, aren’t sure or don’t reply, I don’t post it.”"] },
    recall: "Without scrolling up, name two things that look like a yes but aren’t one.",
    back: "Come back in a week and think of a friendly way to ask before you post. Your practice answers aren’t saved.",
    action: { title: "Practise asking first", steps: [
      "Pick a day this week. Make up a family photo, such as a birthday cake with everyone round it. Nobody needs to show a real photo or talk about one.",
      "Take turns to ask if you can post it, and say where. The other person says yes, no or not sure. If it isn’t a yes, you stop asking.",
      "Adult: if your teenager ever wants a photo of them taken down, listen and take it down where you can. They don’t have to say why.",
      "Agree that from now on you both ask before posting a photo of the other.",
      "Say it as an if-then: “If you’re in the photo, then I ask you first.”",
    ] },
    talk: ["What makes it easier to say no to a photo?", "How would you like to be asked?"],
    facilitator: "Adult: go first. Try “if I’ve posted a photo you don’t like, you can tell me any time and I’ll take it down.” Don’t ask to see their photos, and don’t argue for a photo they dislike. Stop if anyone is upset or has had enough.",
  }, {
    id: "who-sees-where-you-are", title: "Who sees where you are", minutes: 9, claim: "CLM-1612",
    aim: "After this, you can say no to sharing your location. If you do want to share it, you can check who sees it, what it’s for and when it stops.",
    summary: "Some apps can show other people where you are. You can say no to sharing. If you can’t control the setting, or changing it could put you at risk, ask a trusted adult for help first. If you want to share, choose who sees it and when it stops.",
    scene: { title: "The running app", lead: "You’ve started using a running app. It draws each run on a map, and all 63 of your followers can see it. Most of your runs start at your front door. You like the app. What do you change first?", options: [
      hmm("Swap your real name for a nickname, so the map isn’t linked to you", "A nickname hides your name. It doesn’t hide the route, or where your runs start. What could you change about the map?"),
      no("Nothing. They chose to follow you, so you must know them", "Following you doesn’t mean you know them. Even someone you know could pass the map on. It can show them where you live. What could you stop sharing?"),
      ok("Keep the map private, or don’t share your runs at all", "Yes. You can still use the app for running. Check your older runs too, as those maps may still be showing. If you can’t hide where you live, don’t share the route."),
    ] },
    rule: [
      "You can always say no to sharing where you are, to family and friends too. You don’t have to give a reason, and you don’t owe anyone a message instead.",
      "If you do want to share, ask three questions. Who sees it? What is it for? When does it stop? Keep it short, with people you and an adult you trust have agreed on. Never share it with someone you only know online.",
      "Is someone watching where you go, or pushing you to share? If you’re worried what they’ll do, don’t change any settings yet. They might notice. Talk to an adult you trust first, on a phone or computer that person can’t check.",
    ],
    cases: [{ kind: "changed", title: "“If you trusted me”", lead: "Someone you’re seeing texts: “If you trusted me, you’d share your location all the time. I share mine.” You like them a lot. What do you do?", options: [
      no("Turn it on, to show you’ve got nothing to hide", "Trust and a map are two different things. You can like someone and still say no. If you’ve already turned it on and it worries you, talk to an adult you trust before you change it. What would you say if you weren’t worried about their reply?"),
      ok("Say no, don’t reply, or talk to someone you trust first", "Yes. Any of those is right. You don’t owe anyone your location or a check-in. If this worries or scares you, tell an adult you trust now. You don’t have to wait for it to happen again."),
      hmm("Share it for one evening, so that they don’t get upset with you", "One evening can feel like a fair deal. Sharing so that someone won’t be upset isn’t a free choice. If this worries you, tell an adult you trust now. What would you like to do?"),
    ] }, { kind: "genuine", title: "A day in the city", lead: "You, two friends and your older cousin are off to a big outdoor music day. The adults at home know the plan. You and an adult you trust have agreed that your cousin and your two friends could see where you are today. Your cousin says, “Let’s share locations until ten tonight, so we don’t lose each other.” What do you do?", options: [
      ok("Pick a place to meet, or share until ten if you all want to", "Yes. Either is fine. A meeting place works without sharing anything, even with a flat battery. If you all choose to share, you know who sees it, what it’s for and when it stops. At ten, check that it really has stopped."),
      hmm("Share it, because your cousin asked you to", "Your cousin has a good reason. That’s still not the same as you wanting to, and you can say no to family. What would you choose if nobody had asked?"),
      no("Share it and leave it running for next time you all go out", "You’ve got who and what for. An open end is easy to forget about. What’s the third question?"),
    ] }],
    say: { prompt: "Say it, write it or think it: what are the three questions about sharing a location? Then finish: “If someone asks for my location, then I ...” Adult: say how the questions would work for a made-up phone. Anyone can pass.", example: ["Example: “If someone asks for my location, then I can say no. If I want to share it, I ask who sees it, what it’s for and when it stops.”"] },
    recall: "Without scrolling up, think of the three questions about sharing where you are. What can you say if you don’t want to share?",
    back: "Come back in a week and try saying no to sharing your location, in your own words. Your practice answers aren’t saved.",
    action: { title: "Practise with a made-up map", steps: [
      "Pick a day this week. Leave real phones and settings closed. Nobody needs to name real people or places.",
      "Imagine a map that three people can see. Would you share it at all? Who could see it, what for, and when would it stop?",
      "Take turns to ask, and to say no. When you hear “no”, say “that’s fine” and leave it there.",
      "A real check is up to you. Just opening some apps can update the location you’re sharing. If someone might be watching you or a check could put you at risk, leave the app and settings closed. Talk to an adult you trust first, in person or on a device the person you’re worried about can’t check.",
      "Say one if-then each: “If I don’t want to share, then I say no. If I turn it on, then I choose when it stops.”",
    ] },
    talk: ["What can make it hard to say no to sharing where you are?", "How could someone get help if they felt watched?"],
    facilitator: "Adult: leave real phones out of it. Don’t ask who can see their location, or who they share it with. Try “you can say no to me too”. If they say someone is pushing them, say “thank you for telling me” and stop the exercise. If that person could be watching this device, get help first, from a device they can’t check. Otherwise, open “has a child told you something worrying?” at the top of this page. Don’t change any settings yet, because that person might notice. Stop if it starts to feel like an inspection.",
  }, {
    id: "ai-and-homework", title: "AI and homework", minutes: 9, claim: "CLM-1613",
    aim: "After this, you can find out whether a task allows a chatbot, follow the rule, and check an answer before you rely on it.",
    summary: "Chatbots can help you understand homework, and their answers can be wrong. Ask what your school and the task allow.",
    scene: { title: "The river case study", lead: "Your geography write-up is due on Thursday. A chatbot gives you a neat page about a river flood, with dates, figures and the name of a report. The task sheet doesn’t mention AI. What do you do?", options: [
      no("Use it as it is. It names a report, so the figures must be real ones", "A named report looks solid. A chatbot can make up a report, or the real one may say something else. If you’ve already handed it in, ask your teacher how to put it right. Where could you check the figures?"),
      hmm("Put it all into your own words, so that it’s your work", "New words don’t settle it. You still don’t know if the figures are right, or if this use is allowed. Which would you check first?"),
      ok("Ask if AI is allowed, and check the figures in your class notes", "Yes. Ask your teacher what this task allows. Check each figure in your textbook or class notes. You can also do it without a chatbot. If you’ve already handed it in, ask your teacher how to put it right."),
    ] },
    rule: [
      "You split it into two checks. Is this use allowed? Is this answer right?",
      "The UK’s National Cyber Security Centre says AI tools can present incorrect statements as facts. An answer can sound sure and still be wrong.",
      "You never have to use a chatbot. If you do, check that it’s allowed for your age, and keep names and private details out of it.",
    ],
    cases: [{ kind: "changed", title: "Your partner’s slide", lead: "You and Ravi are giving a talk together tomorrow. You see that one of his slides is pure chatbot, down to “Here is your slide!” at the top. Your teacher said no AI writing. What do you do?", options: [
      ok("Tell Ravi what you’ve seen, and redo that slide together tonight", "Yes. It’s fair to Ravi, and the talk ends up as work you can both explain. If you can’t sort it out together, or it’s already handed in, ask your teacher what to do."),
      hmm("Fix the slide yourself and don’t mention it", "That sorts the slide. Ravi won’t know why it changed, and he has to speak about it. If it’s hard to raise, you can ask your teacher. What could you say to him?"),
      no("Leave it. It’s his slide, so any trouble over it is his as well", "It feels like his problem. Both your names are on the talk. If it’s already handed in, ask your teacher what to do. What’s one friendly line you could send Ravi?"),
    ] }, { kind: "genuine", title: "Your teacher says yes", lead: "Your Spanish teacher says: “You can use a chatbot to ask you practice questions before the speaking test.” What do you do?", options: [
      hmm("Let it quiz you, and look up any answer that surprises you", "You’re inside the rule, and you’re checking. A wrong answer can sound right, though. Where could you check the ones you plan to learn?"),
      ok("Use your flashcards, or let it quiz you and check its answers", "Yes. Flashcards are fine, and you don’t need a chatbot. If you use one, check every answer you plan to learn in your textbook or class notes. Ask your teacher if they don’t match."),
      no("Get it to write you some full answers, and learn those by heart", "The yes was for practice questions. This way the chatbot does the Spanish. What could you ask it to do instead?"),
    ] }],
    say: { prompt: "Say it, write it or think it: what two checks would you make before you use a chatbot’s answer? Then finish: “If I use a chatbot for school, then I ...” Adult: you could ask, “What if the task doesn’t say?” Anyone can pass.", example: ["Example: “If I use a chatbot for school, then I find out what’s allowed and check its answer in my textbook or class notes.”"] },
    recall: "Without scrolling up, name the two checks: one about the rules and one about the answer.",
    back: "Come back in a week and think how you’d check one figure in the river story. Your practice answers aren’t saved.",
    action: { title: "Find the school’s rule", steps: [
      "Pick a day this week. Look together for what the school says about AI tools in homework, or plan to ask a teacher.",
      "Use the made-up river story. Talk about how you’d check one figure in class notes or a textbook. You don’t need to open a chatbot, show your chats or type in any schoolwork.",
      "Agree what you’ll do when you’re not sure if a use is allowed.",
      "Say it as an if-then: “If the task doesn’t say, then I ask before I start.”",
    ] },
    talk: ["When does a chatbot help you learn, and when does it do it for you?", "Have you seen it get something wrong?"],
    facilitator: "Adult: ask “how would you check that?”, not “did you cheat?” Don’t ask to see their chats. If they tell you they’ve handed in chatbot work, say “thank you for telling me, you can ask your teacher how to put it right”. Stop if they’re tired or it turns into a telling-off.",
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
      ok("Leave it, or ask Jaya on Thursday", "Yes. You don’t have to accept, and you don’t have to say why. If you’d like to connect, a quick check with the real Jaya comes first."),
      no("Accept it now. Only Jaya would know about orchestra", "It could well be her. Other people know you’re both in the orchestra too. Where will you see her next?"),
      hmm("Message MangoToast and ask who else is in the orchestra", "That slows things down. Someone else might know the answer too. How could you ask Jaya herself?"),
    ] }],
    say: { prompt: "Say it, write it or think it: why might someone say yes to Jaya, but keep their club from Fen? Then finish: “If an online friend asks where I’ll be, then I ...” Trusted adult: just listen, then ask “what would you say, word for word?” Answers can be made up, and anyone can pass.", example: ["Example: “If an online friend asks where I’ll be, then I say I keep that private. If they ask again, or want to move to another app, I stop and tell an adult.”"] },
    recall: "Without scrolling up, name three details that show someone where to find you.",
    back: "Come back in a week and try your “I keep that private” line again, in your own words. Your practice answers aren’t saved.",
    action: { title: "Agree what stays private", steps: [
      "Pick a day this week. Together, list the details you keep back from people you only know online: school, address, where you’ll be.",
      "Teenager: think of a trusted adult you’d tell if something online felt off. You can make one up, or pass.",
      "Trusted adult: say how you’ll stay calm if a teenager tells you something.",
      "Know where to get help. If a child is in danger now, call 999. If you’re worried someone is grooming or sexually abusing a child online, report it to CEOP at ceop.police.uk. For bullying, tell an adult you trust and report it in the game or app. For advice, adults can call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm. Anyone under 19 can call Childline free on 0800 1111.",
      "Say it as an if-then: “If someone online asks where to find me, then I say I keep that private. If they ask again, or want to move to another app, I stop and tell an adult.”",
    ] },
    talk: ["How can you tell when an online friend is who they say they are?", "What would make it easier to tell a trusted adult?"],
    facilitator: "Adult: don’t run online friends down. Try “what do you like about playing with them?” Stop if your teenager tells you about something real, and say “thank you for telling me, I’m listening”. Leave the rest of the session for another day.",
  }, {
    id: "spending-in-apps", title: "Spending in apps and games", minutes: 9, claim: "CLM-1615",
    aim: "After this, you can work out what something in a game would really cost you, check it against a plan, and let it go if you want to.",
    summary: "Some games and apps make it quick to spend. Agree a spending plan before the next offer appears.",
    scene: { title: "The storm chest", lead: "A chest costs 900 gems. You have 250. Gems come in packs of 500, at four pounds a pack. A clock says the chest goes in eight minutes. Your plan says up to six pounds this month, and you’ve spent nothing yet. What do you do?", options: [
      ok("Let it go, or work out the total in pounds and check the plan", "Yes. You can always let it go. You need 650 more gems. That’s two packs, so eight pounds. It’s over the six in your plan, so this one goes."),
      no("Buy two packs quickly, before the clock runs out and it’s gone", "The clock makes it hard to think. If you’ve already paid more than you meant to, stop there and tell an adult you trust now. What do two packs cost, and what does the plan say?"),
      hmm("Buy one pack now, and get the other one later", "One pack fits the plan. It only takes you to 750 gems, so you’d have paid and still have no chest. What’s the full cost?"),
    ] },
    rule: [
      "You turned gems back into pounds. In this game, the pack sizes make the cost harder to see. You’d pay eight pounds and have 350 gems left over.",
      "Then you checked it with the plan. A plan is a limit. You don’t have to spend it.",
      "Bought something by mistake, or used someone else’s card? Stop buying and tell an adult you trust now. If you’re afraid of the card’s owner, tell a different adult you trust first, such as a teacher, and let them help you decide what happens next. Otherwise, if the owner didn’t agree to it, they need to know now. If someone who hurts or controls the owner could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, they should call their bank now, on the number on the card. “Need help now?” at the top of this page has the rest.",
    ],
    cases: [{ kind: "changed", title: "The mystery box", lead: "You want one rare hat. It isn’t sold on its own. Each mystery box costs two pounds and gives you one random thing. You might never get the hat. Your friend got it on her second go. What do you do?", options: [
      no("Keep opening boxes until the hat turns up", "Your friend’s luck doesn’t tell you what you’ll get. The hat might never turn up. If you’ve already spent more than you meant to, stop there and tell an adult you trust now. What are you sure to get for two pounds?"),
      hmm("Set a limit of one box, whatever you get", "A limit stops it growing. You could still pay two pounds and have no hat. Would you like to keep the two pounds?"),
      ok("Skip it, as you only want the hat", "Yes. You keep your two pounds. The box would give you one random thing, and you might never get the hat."),
    ] }, { kind: "genuine", title: "The new levels", lead: "You’ve played one game all year. It has new levels for eight pounds. The full cost is on the screen. Your family plan says up to ten pounds a month, from your own gift card. You’ve spent nothing yet. What do you do?", options: [
      hmm("Buy it straight away, as there’s money left in the plan", "It does fit the plan. A quick tap can buy the wrong thing, or something you pay for every month. What would you look at first?"),
      ok("Keep your money, or check the total and the plan, then buy", "Yes. Either is fine. It’s in the plan and it’s your own card. If someone at home has to say yes first, ask them before you tap. You can also save it."),
      no("Use the card saved on your parent’s phone and pay them back", "You mean to pay it back, and it’s quicker. It’s not your card to use without a yes. If you’ve already used it, stop there and tell an adult you trust now, so the card’s owner can check with the bank. What does the plan say to use?"),
    ] }],
    say: { prompt: "Say it, write it or think it: how much more money would you need to get the storm chest? Then finish: “If an offer has a clock on it, then I ...” Adult: make up a sale that hurries people. Anyone can pass.", example: ["Example: “If an offer has a clock on it, then I let it go, or work out the total in pounds and check the plan first.”", "The chest: 900 gems take away your 250 is 650 more. That’s two packs, so eight pounds."] },
    recall: "Without scrolling up, how much more money would you need for the storm chest, and did it fit the plan?",
    back: "Come back in a month and see if the plan still suits you both. Your practice answers aren’t saved.",
    action: { title: "Make a spending plan", steps: [
      "Pick a day this week. Agree a monthly amount, if any, the teenager can spend in apps and games.",
      "Agree which gift card or card is used, and who says yes to a purchase. Nobody uses a card unless its owner has said yes. Keep passwords and payment codes private.",
      "Agree what happens if something is bought by mistake: stop buying and tell an adult you trust now. If you’re afraid of the card’s owner, tell a different adult you trust first, such as a teacher, and let them help you decide what happens next. Otherwise, if the owner didn’t agree to it, they need to know now. If someone who hurts or controls the owner could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, they should call their bank now, on the number on the card. “Need help now?” at the top of this page has the rest. Then they can ask the shop or game about a refund. They may not get one.",
      "Finish with an if-then: “If it isn’t in the plan, then we talk before anyone pays.”",
    ] },
    talk: ["Which offers are hardest to say no to?", "What would you spend your own money on?"],
    facilitator: "Adult: don’t call the game a waste of money. Try “what makes that one worth it to you?” If they’ve overspent, say “thanks for telling me, let’s stop it there and look at it now”. If a card was used without its owner’s yes, first ask whether your teen is afraid of the owner. If so, don’t tell the owner yet: get safeguarding advice. Otherwise, tell the owner now. If someone who hurts or controls the owner could be watching their device or their accounts, they should get help first, from a device that person can’t check. Otherwise, they should call their bank now, on the number on the card. “Need help now?” at the top of this page has the rest. Stop if you both start adding up the past.",
  }],
};
