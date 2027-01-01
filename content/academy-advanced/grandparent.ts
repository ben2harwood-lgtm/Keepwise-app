/**
 * KW-ADVLIB advanced track: grandparents helping with a grandchild's first phone. Draft wording, claims pending Ben
 * (CLM-1607, CLM-1630 to CLM-1635). Every case is made up. The grandchild's parents set the rules; grandparents
 * ask rather than fix, and never look through a grandchild's phone.
 * A worry about harm doesn't wait for a parent, who may be the person causing it.
 * Facts read 27 Dec 2026:
 * - a bank never calls to ask you to move money: https://stopthinkfraud.campaign.gov.uk/how-to-spot-fraud/how-to-spot-phone-fraud/
 * - who to report fraud to, and bank first: https://www.reportfraud.police.uk/should-i-report-to-report-fraud/
 * - reporting a worry about a child: https://www.gov.uk/report-child-abuse, https://www.mygov.scot/report-child-abuse,
 *   https://www.nidirect.gov.uk/articles/reporting-child-abuse-and-neglect
 * - never talk to the person the child is worried about: https://learning.nspcc.org.uk/child-abuse-and-neglect/recognising-and-responding-to-abuse
 * - NSPCC Helpline number and hours: https://www.nspcc.org.uk/about-us/our-services/nspcc-helpline/
 * - deleting an app doesn't cancel a subscription: https://support.google.com/googleplay/answer/7018481?hl=en-GB
 * - a free trial may charge you unless you cancel in time: https://support.apple.com/en-gb/118428
 */
import { hmm, no, ok } from "../../lib/academy/steps";
import type { AdvancedTrack } from "../../lib/academy/advanced";

export const GRANDPARENT: AdvancedTrack = {
  id: "grandparent",
  name: "Grandparents and a first phone",
  who: "Grandparents and other relatives",
  how: "For grandparents, on their own or with the grandchild’s parent. About 10 minutes each.",
  claim: "CLM-1607",
  route: "alongside",
  sessions: [{
    id: "new-number-text", title: "“Hi Gran, it’s me on a new number”", minutes: 8, claim: "CLM-1630",
    aim: "After this, you can check a message from a new number through someone you already know, then act on the answer.",
    summary: "A message from a new number saying it’s a grandchild can be a trick. Call back on the number you already have.",
    scene: { title: "A phone in the sink", lead: "A text comes in from a number you don’t know: “Hi! Dropped my phone in the sink. This is my new number, can you save it?” It doesn’t ask for anything else. Your granddaughter Lily has just got her first phone. What do you do?", options: [
      hmm("Text back and ask for Lily’s middle name", "It feels like a check. You could give a stranger Lily’s name without meaning to, though, and answers can be guessed or found out. You don’t have to reply at all. Which number do you already have?"),
      no("Save it. It isn’t asking for money, so there’s no harm", "It does look harmless. A first message can be there to get you chatting. Notice that it doesn’t give a name. Who could you ring?"),
      ok("Ring Lily’s old number, or one of her parents", "Yes. You’re using numbers you had before the text came."),
    ] },
    rule: [
      "You didn’t have to work out if the text was real. You chose a separate way to check.",
      "If Lily asks why you rang, you can say, “I do this with everyone.”",
      "If anyone is in immediate danger, call 999 now. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. If you’re afraid of someone who may be watching your accounts or phone, get domestic abuse advice first, from a device they can’t check. Otherwise, if you’ve already paid or shared bank or card details, contact your bank straight away, on the number on your card. Then, if the scam is still happening, open “Is a scam still happening?” near the top of this page to see who to call. Then report it. In England and Wales, call the police on 101 if a crime is about to happen, the suspect is known or easily identified in the UK, or the person may be vulnerable. For other fraud in England, Wales or Northern Ireland, call Report Fraud on 0300 123 2040. In Scotland, if the scam isn’t happening now, call Police Scotland on 101. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    ],
    cases: [{ kind: "changed", title: "The next text", lead: "Lily’s old number rings and rings. Then another text comes: “I’m in a shop and my card won’t work. Can you send eighty pounds? Don’t tell Mum, she’ll go mad.” What do you do?", options: [
      no("Send half now, and the rest when she rings", "Half feels like a fair middle. You still don’t know who’s asking. Has this really happened? If anyone is in immediate danger, call 999 now. In Scotland, call 999 if the scam is happening right now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. In this story, who else could you ring?"),
      ok("Don’t pay, and ring someone you and Lily both trust", "Yes. Being hurried and asked to keep a secret are good reasons to stop and check. If Lily might be afraid of someone at home, don’t tell that person. Ring someone else."),
      hmm("Text back that you’ll sort it out when you see her", "Your money stays put. A reply keeps the chat going, though, and you still don’t know who it is. Who could you ring now?"),
    ] }, { kind: "genuine", title: "It really is her", lead: "A month later there’s another new number. You ring Lily’s dad on the number you’ve always had. He laughs: “Yes, that’s her new one”, and reads out the same digits. What do you do?", options: [
      ok("Save the number, and send Lily a hello", "Yes. You checked, it’s hers, and now you can chat."),
      hmm("Wait until you next see Lily before you save it", "There’s no rush, so that’s fine. Her dad has already given you the answer, though. What else would you need?"),
      no("Save it, and trust anything that comes from it from now on", "It is her number now. A phone can still be lost or borrowed. What would you do if it asked for money?"),
    ] }],
    say: { prompt: "Say, aloud or in your head, what you’d do about a new number. Then finish: “If a new number says it’s family, then I ...” If you’re with someone, they can ask “what if nobody picks up?”", example: ["Example: “If a new number says it’s family, then I ring the number I already have. If nobody answers, I ring someone else I trust. I don’t pay while I’m not sure.”"] },
    recall: "Without scrolling up, say what you’d do if a grandchild didn’t answer.",
    back: "Come back in a week and go over your plan again. Your practice answers aren’t saved.",
    action: { title: "Plan how you’d check", steps: [
      "Pick a day this week. Think of two ways you could check on a grandchild, such as their own number and someone you both trust.",
      "If you’d like a number saved, use a phone only you control. You don’t have to share or show your contacts.",
      "Decide that a text is never enough for you to send money. Check first, on a number you had before the text came.",
      "A family code word is up to you. Keep it private, and still check before you send money.",
      "Say it as an if-then: “If it’s a new number, then I check on one I already had.”",
    ] },
    talk: ["Who would you call first?", "What would make you feel rushed?"],
    facilitator: "Facilitator: if this has really happened to you or anyone here, stop the practice. If anyone is in immediate danger, the scammer is there, or someone is coming to collect cash, cards or valuables, call 999 now. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. If you’re afraid of someone who may be watching your accounts or phone, get domestic abuse advice first, from a device they can’t check. Otherwise, if money, bank details or card details may be at risk, contact your bank, on the number on your card. Then, if the scam is still happening, open “Is a scam still happening?” near the top of this page to see who to call. In the practice, if someone would have saved it or paid, say “it was written to sound like her, who could you ring?” Never laugh at an answer. Stop if it’s upsetting anyone.",
  }, {
    id: "calls-aimed-at-you", title: "Calls and messages aimed at you", minutes: 9, claim: "CLM-1631",
    aim: "After this, you can answer a surprise call or message by using a number or website you already trust.",
    summary: "Calls saying they are from your bank or a delivery firm can be a trick. Hang up. Use a different phone line if you can, and a number you already trust.",
    scene: { title: "A parcel on hold", lead: "You’ve ordered a birthday present for your grandson. The phone rings. “Hello, it’s the parcel firm. Your delivery is on hold. There’s two pounds to pay, and I can take your card now.” What do you do?", options: [
      ok("Hang up, and look up the order with the shop yourself", "Yes. Go to the shop’s own site or app, the way you usually do. You can check without the caller."),
      no("Pay it. It’s only two pounds, and there is a parcel coming", "A small amount is easy to say yes to. He’d still have your card number. Is this real? If anyone is in immediate danger, or the scam is happening right now in Scotland, call 999 now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, if they rang your landline, use a different phone line. “Need help now?” at the top of this page says what to do if you can’t. Then call your bank now, on the number on your card. Where could you check the order?"),
      hmm("Ask for his name and a number to ring him back on", "Good, that ends the hurry. He could give you a number that reaches him, though. Where could you find one yourself?"),
    ] },
    rule: [
      "You left the call and picked your own way in: the shop, a bill, the back of a card. It works for a real call too. You can always end it and check.",
      "Is a scam still happening? Call 999 now if the scammer is there with you, or if someone is coming to collect cash, cards or valuables. If safe, don’t hand anything over. Use a different phone line if you can, because the scammer may still be on the landline. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. If you’re afraid of someone who may be watching your accounts or phone, get domestic abuse advice first, from a device they can’t check.",
      "Otherwise, did someone ring you out of the blue? Hang up before you ring your bank or the firm. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Then use a number you already trust. If you’ve already paid or shared bank or card details, contact your bank straight away, on the number on your card. Then report it. In England, Wales or Northern Ireland, if the scam is still happening and it isn’t an emergency, call the police on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. In England and Wales, also call 101 if a crime is about to happen, the suspect is known or easily identified in the UK, or the person may be vulnerable. For other fraud in England, Wales or Northern Ireland, call Report Fraud on 0300 123 2040. In Scotland, for a scam that isn’t happening now, call Police Scotland on 101. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss.",
    ],
    cases: [{ kind: "changed", title: "A caller who knows a lot", lead: "This caller says he’s from your bank. He knows your name and the last thing you paid for. “Don’t hang up. We need to move your money to a new account.” What do you do?", options: [
      hmm("Put the phone down and talk to someone in the family", "Hanging up is right, and talking can help. The bank needs to know soon, though. In this story, where could you find its number?"),
      ok("Hang up and call the number on the back of your bank card", "Yes. He can’t change that number, and a bank won’t ring you out of the blue and ask you to move money. Is this real? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, if they rang your landline, use a different phone line. “Need help now?” at the top of this page says what to do if you can’t. Then call your bank now, on the number on your card."),
      no("Stay on the line, since he knows what you paid for", "Knowing about you makes him sound real. It doesn’t prove who he is. What number do you have that he didn’t give you?"),
    ] }, { kind: "genuine", title: "The flu jab", lead: "A text says: “Your flu jab is due. Please ring the surgery to book.” There’s no link, and it doesn’t ask for any details. You know your surgery’s number by heart. What do you do?", options: [
      no("Delete it. Any message you didn’t expect is a trick", "It’s good to be careful. Some surprise messages are real, though. How could you find out from the surgery?"),
      hmm("Ask at the desk next time you’re passing", "That works, and you’d get a real answer. Is there a quicker way that you already trust?"),
      ok("Ring the surgery on the number you know, and ask", "Yes. You can ask the surgery whether the text is genuine and where to book your jab. You used the number you already knew, not the text."),
    ] }],
    say: { prompt: "Practise ending a call politely, aloud or in your head. Then finish: “If someone rings me out of the blue, then I ...” If you’re with someone and you’re both happy to, they can say “please don’t hang up”.", example: ["Example: “No thank you, I’ll ring you back myself.” “If someone rings me out of the blue, then I hang up. I use a different phone line if I can, and a number I already trust.”"] },
    recall: "Without scrolling up, name two places to find a number you trust.",
    back: "Come back in a week and practise your polite goodbye once more. Your practice answers aren’t saved.",
    action: { title: "Make a callback list", steps: [
      "Pick a day this week. Choose the few numbers you’d need most, such as your bank’s number from your card.",
      "Keep them somewhere private that you can reach quickly. Your phone’s contacts can do the job.",
      "Leave out card numbers, passwords and PINs.",
      "If you like, explain the rule to a grandchild with a made-up call. You don’t need to show anyone your list.",
      "Say it as an if-then: “If a call surprises me, then I hang up and use my own list, from a different phone line if I can.”",
    ] },
    talk: ["Which calls or messages worry you most?", "Who could you ring to talk one through?"],
    facilitator: "Facilitator: if this has really happened to you or anyone here, stop the practice. If anyone is in immediate danger, the scammer is there, or someone is coming to collect cash, cards or valuables, call 999 now. In Scotland, call 999 if the scam is happening right now. If you’re afraid of someone who may be watching your accounts or phone, get domestic abuse advice first, from a device they can’t check. Otherwise, if the caller rang your landline, use a different phone line. “Need help now?” at the top of this page says what to do if you can’t, and who to call if the scam is still happening. Then, if money, bank or card details may be at risk, contact your bank straight away, on the number on your card. In the practice, if someone would have paid, say “he sounded very helpful, where could you check?” Play the caller kindly, not as a villain. Stop if it’s upsetting anyone.",
  }, {
    id: "ask-dont-fix", title: "Ask, don’t fix", minutes: 7, claim: "CLM-1632",
    aim: "After this, you can answer something on a grandchild’s phone with a question, and work out who to turn to if it’s a worry.",
    summary: "When a grandchild shows you their phone, ask questions rather than taking it over. Leave everyday settings to their parents.",
    scene: { title: "The quiz app", lead: "Your grandson Noah is 11. He’s giggling at a quiz: “Which biscuit are you?” It wants his full name and birthday before it tells him. He holds the phone out to show you. What do you do?", options: [
      no("Take the phone and delete the app for him", "You want to sort it out. It may stop him showing you the next thing. What could you ask him?"),
      ok("“What does it want to know? Why do you think it’s asking?”", "Yes. He gets to think, and the phone stays in his hands. The quiz doesn’t need his name or birthday, so leave both blank. If it won’t work without them, close it together."),
      hmm("“I’d leave that bit blank if I were you, it doesn’t need your birthday”", "That’s a good tip, and his name can stay blank too. A question gives him a chance to work out why. What could you ask?"),
    ] },
    rule: [
      "You asked a question and gave him a chance to think it through. His name and birthday stayed out of the quiz.",
      "Everyday settings and apps are for his parents to decide. If you’re worried that someone is using the phone to frighten or control him, get advice before you change anything, and don’t tell that person.",
    ],
    cases: [{ kind: "genuine", title: "The horse drawing", lead: "Your granddaughter has a drawing app that her mum set up for her. Her mum is happy for her to send you pictures with it. She’s drawn a horse and wants to send it to your phone. What do you do?", options: [
      hmm("Ask her mum if the app is allowed", "Fine if you’re not sure. Her mum has already said she can send you pictures, though. What could you ask about the horse?"),
      no("Tell her to put it away, as visits aren’t for phones", "It’s nice to have her full attention. She was sharing something she’s proud of. What would you like to know about it?"),
      ok("Say yes please, and ask how she did it", "Yes. Her mum has agreed, and it’s only going to you. There’s nothing to fix here."),
    ] }, { kind: "changed", title: "“Don’t tell Mum”", lead: "Noah reads a message and turns his phone over. He’s gone quiet. “Someone’s being horrible in the class chat. Don’t tell Mum.” What do you say?", options: [
      ok("“Thank you for telling me. I can’t promise not to tell. Let’s find someone to help”", "Yes. You’ve been kind and honest. If anyone is in immediate danger or someone is threatening violence, call 999 now. Otherwise, listen, and don’t ask to see the messages. Then help him tell a parent or another adult he trusts. If he’s frightened of someone at home or school, find another trusted adult together. Don’t tell the person he fears."),
      no("“I promise I won’t tell a soul, it’s just between us. Now, what did they say to you?”", "You want him to feel he can talk. Don’t promise a secret, though, because you may need to get him help. What could you say that’s kind and still true?"),
      hmm("Give him a hug and put the kettle on", "A hug can help, if he’d like one. He’s told you something that matters, though. What could you say when he’s ready?"),
    ] }],
    say: { prompt: "Say, aloud or in your head, what you’d say to Noah. Then finish: “If a grandchild shows me something on their phone, then I ...” If you’re with someone, they can ask “when wouldn’t you tell a parent first?”", example: ["Example: “If a grandchild shows me something on their phone, then I ask about it before I say what I think. If it’s a worry, I get help, even if they seem calm. I don’t tell anyone who could put them at risk.”"] },
    recall: "Without scrolling up, what can you say in place of a promise not to tell?",
    back: "Come back after your next visit and think about which question you liked asking. Your practice answers aren’t saved.",
    action: { title: "Practise asking", steps: [
      "Before the next visit, pick three questions to ask: what do you like about it, who do you play with, what would you do if something felt wrong?",
      "Pick a day this week and ask the parents what they’d like you to do about everyday things, such as a new app. If you’re worried a child is being harmed, you don’t need a parent’s permission to get help.",
      "Leave the grandchild’s phone in their hands.",
      "Know who to call. If anyone is in immediate danger or someone is threatening violence, call 999 now. If you suspect abuse, or a child has been hurt or threatened, call the police on 101 or contact children’s services where the child lives. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. Do this even if you’ve told a parent. In Scotland, children’s services means council social work. In Northern Ireland, it’s the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times. For advice, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm. If you suspect abuse, don’t wait for the helpline to open: use 999 in immediate danger, otherwise the police on 101 or children’s services. In Northern Ireland, tell police about suspected serious crime against a child even if you’ve told children’s services.",
      "Say it as an if-then: “If a child is in danger now, then I call 999. If I suspect abuse, I call the police on 101 or children’s services. If something else worries me, I tell their parents that day. If the worry is about a parent or someone at home, or telling them could put the child at risk, I don’t tell them. I ask children’s services what to do.” In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    ] },
    talk: ["What would you like the grandchild to show you?", "When would it be wrong to tell a parent first, and who could help instead?"],
    facilitator: "Facilitator: if anyone is in immediate danger or someone is threatening violence, call 999 now. If any other real worry about a child comes up, stop the practice and go straight to “Know who to call”, in the steps under “Practise asking” on this page. In the practice, if someone would take the phone, say “you’d want to help, what could you ask first?” Keep it to made-up children. Stop if it gets close to something real.",
  }, {
    id: "photos-of-grandchildren", title: "Photos of the grandchildren", minutes: 6, claim: "CLM-1633",
    aim: "After this, you can get the right yes before you share a grandchild’s photo, and share it only where that yes covers.",
    summary: "Ask the child and their parent or carer before you share a photo of them, even with family. A no counts at any age.",
    scene: { title: "Buried in the sand", lead: "You’re at the seaside until Saturday. Your grandson Sol, 8, has buried your feet in the sand, and it’s a lovely photo. The sign for the caravan park is behind him. You’d like to put it on your walking group’s page, which has 200 members. What do you do?", options: [
      hmm("Wait until you’re home, then post it", "Good thought. It won’t show where you’re staying while you’re there. The sign still shows where he stayed, and nobody has asked Sol or his parents. What could you ask them?"),
      ok("Keep it private for now. Ask Sol and his parents", "Yes. Tell them what’s in it and who would see it. You don’t need to send it. If they all say yes, wait until you’re home and leave the sign out. If anyone says no, or you’re not sure, don’t post it."),
      no("Post it. The walking group are all lovely people", "They may well be. Do you know all 200 of them, and what the sign tells them? Whose yes do you need?"),
    ] },
    rule: [
      "You asked the people whose choice it is: the child, in a way they understand, and a parent or carer who looks after them.",
      "A yes covers one photo in one place. Ask again if different people would see it, or if anyone changes their mind.",
    ],
    cases: [{ kind: "changed", title: "Two answers", lead: "You have a photo of your granddaughter Maya, 13, asleep on the sofa with the dog. Her dad says, “Ha, yes, post it.” Maya says, “Please don’t.” What do you do?", options: [
      ok("Keep it to yourself, and tell her that’s fine", "Yes. It’s a photo of her, and she said no. You listened."),
      hmm("Ask Maya if there’s another photo she’d rather you used", "She may like being asked. This one is still a no. What would you do if she says no to them all?"),
      no("Post it, because her dad has said you can", "You did ask, and he said yes. It’s Maya in the photo, though. What did she say?"),
    ] }, { kind: "genuine", title: "The family album", lead: "Sol’s parents have set up a private album for the family. You know everyone who can see it. You’ve just taken a photo of Sol with his first lost tooth. Sol wants it in the album. You asked his parents about this photo, and they said, “Yes, put it in the album.” What do you do?", options: [
      no("Put it in the album and on your own page as well", "You’ve got a yes for the album. Your own page has other people on it. What did his parents agree to?"),
      hmm("Ask his parents again before you add it", "You can always ask. Here, Sol is happy, and his parents have already said yes to this photo in this album. What would you be asking?"),
      ok("Add it to the album and enjoy the replies", "Yes. Sol is happy, his parents have agreed, and you know who’ll see it. Keep it to the album."),
    ] }],
    say: { prompt: "Say, aloud or in your head, whose yes you need for a photo of an 8-year-old, and of a 13-year-old. Then finish: “If I want to share a photo of a grandchild, then I ...” If you’re with someone, they can ask “what if one of them says no?”", example: ["Example: “If I want to share a photo of a grandchild, then I ask them and their parent or carer. If anyone says no, I don’t share it. If they all say yes, I stick to the place we agreed.”"] },
    recall: "Without scrolling up, what would make you ask again before sharing?",
    back: "Come back in a week and go over your photo rule again. Your practice answers aren’t saved.",
    action: { title: "Agree a photo rule", steps: [
      "Pick a day this week. Ask the parents what they’re happy for you to share, and where.",
      "If you like, look at your own last few posts in private, and check who can see them. If one goes further than you agreed, take it down or limit who sees it. Other people may still have copies.",
      "Ask the grandchild too, whatever their age, in a way they understand.",
      "Say it as an if-then: “If I want to share a photo of them, then I ask first.”",
    ] },
    talk: ["Which photos do you most like to share?", "Who usually sees what you post?"],
    facilitator: "Facilitator: if someone has already posted lots, say “you were proud of them, who could you ask now?” Nobody needs to open their page. Stop if it stirs up an old family falling-out.",
  }, {
    id: "rules-at-your-house", title: "Rules at your house", minutes: 6, claim: "CLM-1634",
    aim: "After this, you can agree phone rules with the parents before a visit, and stay calm when something comes up that they don’t cover.",
    summary: "Agree the everyday phone rules before a visit, with the adult who arranged it. A child can always use a phone to get help.",
    scene: { title: "The first sleepover", lead: "Your grandson Eli, 12, is staying on Friday with his new phone. You ask about rules. His parent texts back: “Oh, whatever works for you!” What do you do?", options: [
      no("Leave it there, as they don’t seem worried, and see how Friday goes", "It’s a friendly reply, so it’s easy to leave it. Bedtime is a harder time to start guessing. What do you most need to know?"),
      hmm("Make up some clear rules yourself, and tell Eli when he comes", "Clear rules help. You don’t know yet if they match home. What’s one thing you could ask?"),
      ok("Ask: “Where does the phone go at night? Can he buy things on it?”", "Yes. You asked two clear questions. Wait for the answers before Friday."),
    ] },
    rule: [
      "You turned a vague “whatever” into two clear questions, before anyone was tired.",
      "The parents set the everyday rules, and you carry them on. Homes can have different rules, and the child doesn’t have to explain them or pass on messages. If a child is worried or needs help, no phone rule stands in the way. If they need the phone for their health, to communicate or because of a disability, it stays with them, day and night.",
    ],
    cases: [{ kind: "changed", title: "Five to nine", lead: "You all agreed that the phone goes downstairs at nine. At five to nine, Eli says, “Dad lets me keep it till eleven at weekends.” His dad is at work and can’t answer. What do you say?", options: [
      hmm("“All right, half an hour more, then downstairs”", "It’s a kind middle way. A new rule at bedtime can grow each visit, though. What did you all agree?"),
      ok("“Let’s stick to nine tonight, and we’ll both ask Dad tomorrow”", "Yes. You keep to the plan, and you’ve said when you’ll ask. If Eli needs the phone because he’s worried or wants help, that’s different. Let him have it."),
      no("“That’s not true. You’re only trying it on”", "He might be trying it on. He might also be right. What could you say that works either way?"),
    ] }, { kind: "genuine", title: "A call from Mum", lead: "Your granddaughter’s phone is downstairs for the night. At nine she asks for it: “Mum said she’d call.” Her mum is working away. She did ring you this morning to set it up. What do you do?", options: [
      ok("Say yes, and put the phone back downstairs after the call", "Yes. It’s real, it’s agreed and it ends. The rule still works tomorrow."),
      no("Say no. If you bend a rule once, it’s gone", "It can feel that way. This one was set up by her mum, though. What makes it different from “just this once”?"),
      hmm("Ask if they could plan it for before bedtime the next time she’s away", "A fair idea for next time. Tonight has been arranged already. What would you do about tonight’s call?"),
    ] }],
    say: { prompt: "Say, aloud or in your head, the two questions you’d ask before a visit. Then finish: “If a grandchild says the rule is different at home, then I ...” If you’re with someone, they can say “but Dad lets me”.", example: ["Example: “If a grandchild says the rule is different at home, then I keep to what we agreed tonight, and we ask tomorrow. If they need help, they can use the phone straight away.”"] },
    recall: "Without scrolling up, name the two things to ask before a visit.",
    back: "Come back after the next visit and think about which rule needs another look. Your practice answers aren’t saved.",
    action: { title: "Agree the visit rules", steps: [
      "Pick a day before the next visit. Ask the parents about phones at night, screen time and buying in apps.",
      "If it helps, keep a short reminder of the rules. Leave off anything private about either home.",
      "Tell the grandchild which rules you’ve agreed for the visit, and that they can always use a phone to get help, day or night.",
      "Say it as an if-then: “If it isn’t on the list, then we ask before we change it, unless someone needs help.”",
    ] },
    talk: ["Which rules would be hardest to keep at your house?", "What would you like the parents to know?"],
    facilitator: "Facilitator: if someone would give in, say “you’d want a nice evening, what did you agree?” Some children have two homes with different rules. Agree what applies for this visit with the adult who arranged it, and don’t ask the child to explain the other home. Stop if it turns into blaming a parent.",
  }, {
    id: "buying-in-games", title: "When they ask you to buy something", minutes: 7, claim: "CLM-1635",
    aim: "After this, you can check with the parents before you pay for anything in a game, and stick to what they agree.",
    summary: "A grandchild may ask you to pay for something in a game. You can always say no. If you’d like to pay, check with their parents first.",
    scene: { title: "The dragon", lead: "Your granddaughter Ava, 10, is playing on your tablet. “Unlock the dragon! Start your free trial. Just add a card.” She looks up. “It’s free, Nana! Can we?” What do you do?", options: [
      hmm("Say no, put the tablet away and offer to bake something with her", "Baking sounds good, and nothing gets paid. You can always say no to spending your money. If you’d be happy to pay, who could you check with first?"),
      no("Add your card, as it’s free, and cancel it later", "It says free, so it’s tempting. A free trial can turn into a payment if you don’t cancel in time. Who could you ask first?"),
      ok("“Let’s ask your dad first”, and leave your card where it is", "Yes. You haven’t said no to the dragon. Her dad can say if the game is all right, and it’s still up to you if you pay."),
    ] },
    rule: [
      "You checked with her parents, so you don’t have to know about every game. Even if they say yes, you can still say no to spending your money.",
      "Your card stayed out of it. If a card is saved, it may be used again, even on your own tablet.",
      "If you’ve already started a trial, look in the account or app store you used, and cancel it there if you don’t want it. Deleting the app may not cancel it. Seen a payment you didn’t agree to? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest.",
    ],
    cases: [{ kind: "changed", title: "Mum’s on a plane", lead: "Another day, Ava is close to tears. “It ends tonight, and all my friends have got it!” Her mum is on a flight until morning. What do you do?", options: [
      ok("Say it has to wait for Mum, and plan something else for tonight", "Yes. She may be cross for a bit. You’ve been kind, and nothing gets bought in a hurry."),
      hmm("Say you’ll ask Mum some time, and hope that Ava forgets all about it", "Asking Mum is right. Ava doesn’t know when that will be, though. What could you tell her?"),
      no("Buy it just this once, and tell her mum tomorrow", "It’s hard to see her upset. By tomorrow it’s already been bought, though. What could you say to Ava now?"),
    ] }, { kind: "genuine", title: "A birthday yes", lead: "It’s Ava’s birthday. You ask her dad about the game. He says, “Yes, a five-pound gift card would be great. Not a card number, please.” What do you do?", options: [
      no("Make it twenty pounds, since it’s her birthday", "It’s a generous thought. Her dad agreed to one amount. What did he say yes to?"),
      ok("Buy the five-pound gift card and wrap it up", "Yes. You asked, he said yes, and you kept to it. Enjoy giving it."),
      hmm("Give her dad the money, and let him do it", "That works too. He’s said that a gift card from you is fine, though. Would you like to be the one to give it?"),
    ] }],
    say: { prompt: "Say, aloud or in your head, what you’d tell Ava. Then finish: “If a grandchild asks me to pay in a game, then I ...” If you’re with someone, they can say “but it ends tonight!”", example: ["Example: “If a grandchild asks me to pay in a game, then I don’t pay straight away. I can say no. If I’d like to say yes, I ask their mum or dad first.”"] },
    recall: "Without scrolling up, what was wrong with adding a card to the “free” trial?",
    back: "Come back before the next birthday and go over what you’re happy to give. Your practice answers aren’t saved.",
    action: { title: "Agree how gifts work", steps: [
      "Pick a day this week. Ask the parents how they’d like you to give gifts in games, if at all.",
      "Don’t leave your card saved where a child can use it: in a game, on their phone or on your own tablet.",
      "Tell the grandchild what you agreed, so there are no surprises.",
      "Say it as an if-then: “If you ask me to buy something, then I decide if I’m happy to pay, and I check with your parents first.”",
    ] },
    talk: ["What gifts do you like to give?", "What would you say if asked again?"],
    facilitator: "Facilitator: if someone has given card details to a page they don’t trust, or sees a payment they didn’t agree to, stop the practice. If they’re afraid of someone who may be watching their accounts or phone, they should get domestic abuse advice first, from a device that person can’t check. Otherwise, they should contact their bank now, on the number on their card. In the practice, if someone would have paid, say “you’d love to say yes, who could you ask first?” Keep it off how much anyone has spent. Stop if money is a sore subject today.",
  }],
};
