import { courseHints, help } from "../hints";
import { CODE_REPAIR, COURSEWORK_REPAIR, DETAILS_REPAIR, EXAM_LEAK, FIRST_STEPS, FIRST_STEPS_YOUNG, ID_SENT, LOGIN_YOUNG, MULE_PLAN, MULE_SENT, OPENED, OPENED_YOUNG, PAYROLL_REPAIR, SECRET, SHARED_DETAILS } from "../recovery";
import { PAUSE_PAPER_TITLE, PAUSE_TITLE, RECAP_TITLE } from "../two-part";
import { ALONGSIDE, HARD_CASES, TOGETHER, fine, hmm, no, ok, type Route, type Step } from "../types";

/**
 * Session 10: Our family plan. Script: docs/content/course/session-10-our-family-plan.md. A capstone: nine mixed cases
 * Each case mixes ideas from earlier sessions. Practice only, with optional support.
 */
const START: Step = {
  kind: "read",
  title: "Nine mixed cases",
  body: [
    "Each case mixes ideas from earlier sessions. Decide first and explain why. Some messages fit the plan.",
    ...(courseHints ? ["After two misses you can get a clue. A further miss shows an example."] : []),
    "Nothing is scored, and this exercise doesn't save or send your answers.",
  ],
};

const FINISH: Step[] = [
  {
    kind: "read",
    title: "Read back your routines",
    body: [
      "Read the routines you said, one after another. The young person goes first. Change any of them.",
      "Leave private details out. You can pass.",
    ],
  },
  {
    kind: "end",
    title: "Our family plan",
    body: [
      "You can say your family plan without writing it down. If you keep a copy, leave out private details and keep it somewhere private. Choose when to look at it together again: in three months, at the next birthday or when you get a new device.",
      "Keeping progress is optional. On a shared device, someone else could see which sessions you finished and when. If you want to, mark this session finished on this device, or tick it off on your paper record. The certificate appears on the course page once all ten are marked finished in this same browser.",
    ],
    links: [
      { label: "See your course path", href: "/course" },
    ],
  },
];

const MISSION = "Pick a person and a day privately. If they’re busy, try another trusted adult. Use pretend details. Point, write, say it or pass. Try a different made-up case before looking at the answer.";
const WARNING = "Keep real details off this sheet: names, contact details, codes and your check word. You can tell someone you trust about a worry at any time. You can say your plan or point. Anyone who gets a printout or saved file may see it. If collection changes, stay with staff. They use the contacts they hold. Leave only when they confirm who may collect you. No answer? Stay with staff while they follow the plan. If you feel uneasy, tell another adult. You don’t have to go alone. When ___ happens, I’ll ___. Choose a person and day privately. Who else could help if they’re busy? Leave names off this sheet.";

const TOGETHER_PLAN: Step = {
  kind: "plan",
  title: "Our nine routines",
  prompt: WARNING,
  routines: [
    { when: "If someone asks me for a code or my school name", example: "don’t reply, and ask a grown-up to check on a number we already had." },
    { when: "If a chatbot tells me about my own work or place", example: "check with my teacher or a book, then write my own words." },
    { when: "If a post says more than its page says", example: "say only what the page says." },
    { when: "If a message wants money or a tap on its link", example: "leave it and ask a grown-up for help." },
    { when: "If it matches our plan and needs nothing private", example: "can follow the plan. I don’t have to reply. If a reply is needed, I use the usual way we contact them. If who collects me changes, I show my teacher or group leader and stay with them. I only leave when staff confirm who can collect me. If nobody answers, I stay with staff." },
    { when: "If a form wants where I live or my face", example: "stop, and ask my grown-up what else could go in." },
    { when: "If a summary and the real page don't match", example: "check who wrote the page, when it was updated and what it actually says, and ask an adult if we’re unsure." },
    { when: "If I can't tell where a picture came from", example: "don’t save, copy or share it. I ask a grown-up I trust for help without showing them the picture." },
    { when: "If a message asks me to tap a link or give a code", example: "don’t reply or tap. I ask a grown-up to check separately. No answer, or someone else might have the phone? We ask another trusted person, or ask them when we next see them." },
  ],
};

const ALONGSIDE_PLAN: Step = {
  kind: "plan",
  title: "Our nine routines",
  prompt: WARNING,
  routines: [
    { when: "If a call or voice note asks for a code or my date of birth", example: "send nothing. For a voice note, I ring the person on a number I already had. For a live call, I hang up. If they rang my landline, I use a different phone line. If I can’t, I wait at least 15 minutes, then ring someone else whose voice I know, not the person the caller said they were, to check the line is clear. It only counts if they answer and I recognise them. I never wait to call 999. Then I ring them on a trusted number. No answer? I ask another trusted person." },
    { when: "If an AI answer sounds sure but I can't find where it came from", example: "look for the real record first, then write my own words." },
    { when: "If a poster says more than the page behind it", example: "pass on only what the page says." },
    { when: "If a clip comes with a link to give money", example: "leave the link and tell a trusted adult if I’m worried." },
    { when: "If it matches our plan and needs nothing private", example: "can follow the plan. I don’t have to reply. If a reply is needed, I use the usual way we contact them. If who collects me changes, I show my teacher or group leader and stay with them. I only leave when staff confirm who can collect me. If nobody answers, I stay with staff." },
    { when: "If a site asks for ID or a photo I don't think it needs", example: "stop and ask the school or an adult." },
    { when: "If a group wants to share AI work as our own", example: "say I'd like to write mine, and ask the teacher what's allowed." },
    { when: "If I can't tell whether a picture is real", example: "say \"can't tell yet\" and look for who had it first." },
    { when: "If a message asks me to pay, tap a link or give a code", example: "don’t reply or tap. I check separately: a number I already had, or another trusted person. Don’t pay while I check. A code stays private, even if the check says yes." },
  ],
};

const HARD_PLAN: Step = {
  kind: "plan",
  title: "Our nine routines",
  prompt: WARNING,
  routines: [
    { when: "If a caller asks for a sign-in code or my date of birth", example: "hang up. If they rang my landline, I use a different phone line. If I can’t, I wait at least 15 minutes, then ring someone else whose voice I know, not the person the caller said they were, to check the line is clear. It only counts if they answer and I recognise them. I never wait to call 999. Then I ring the organisation on a number I find myself." },
    { when: "If an AI answer adds details I can't trace", example: "cut them, and write only what I can show." },
    { when: "If an AI summary goes further than the page it cites", example: "explain only what the source supports in my own words and cite it." },
    { when: "If a shared screenshot comes with a link to act on", example: "go to the organisation's own site instead." },
    { when: "If it matches our plan and needs nothing private", example: "can follow the plan. I don’t have to reply. If a reply is needed, I use the usual way I contact them. If collection or travel plans change, I stay with staff. They use the contacts they hold. I leave only when they confirm who may collect me. No answer? I stay with staff while they follow the plan." },
    { when: "If a site wants ID I can't see a need for", example: "pause, look up the company, and ask an adult." },
    { when: "If a shared answer key would stand in for my own work", example: "leave it unread and ask my teacher what's allowed." },
    { when: "If a clip or photo claims to be happening now", example: "leave it unshared if I can’t verify its date and place." },
    { when: "If someone asks to move money through my account, or money arrives that I didn’t expect", example: "stop contact and tell my bank now, or as soon as I can do that without risk if someone who watches my accounts frightens me. I don’t wait for money to arrive. I don’t spend, withdraw or send it on, even “back”. I tell an adult I trust about any pressure." },
  ],
};

const RETURN_HOOK = "Pick a day about four weeks from now. Try a new made-up message and decide what to do first. Use your notes. Say it, point, write or pass. You can remember the day or make a reminder somewhere private.";

const RECALL: Step = {
  kind: "say", title: "Look back",
  prompt: "Last time, what did we do when the message arrived? Why?",
  example: ["Compare your ideas after your first decision."],
};

export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Adult reads aloud. Two sittings, with a break halfway. You can stop after any step.",
    steps: [
      RECALL,
      {
        kind: "choice",
        ...help.code,
        title: "Case 1: A team invite",
        lead: "Your grown-up holds the tablet and starts to reply. What do you say?",
        message: { from: "Ravi_Lego22 (a new name)", text: "Hi! It's Ravi from school. Tell me the code that just came to your tablet, and your school name, and I'll put you on my team." },
        options: [
          hmm("“Close the game and say nothing.”", "Closing the game is fine. Tell a grown-up you trust. They can help you check with Ravi's family. How could they reach them?", ["The request remains unanswered.", "Try the decision again."]),
          no("“Send the code, but keep the school name back.”", "A code can open your game account. Which two things in the message should stay private?", ["Someone could enter the account.", "Pause and try another way."], LOGIN_YOUNG),
          ok("“Send neither. Let's check another way.”", "You kept the code and the school name private, and you asked for a check instead of guessing who wrote it.", ["Both details stay private.", "Explain what made the difference."]),
          no("“Send the school name, but keep the code back.”", "Your school name could help someone work out where to find you. It can stay private too.", ["The sender learns your school name.", "Pause and try another way."], DETAILS_REPAIR),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who can answer?",
        lead: "Which one should your grown-up use to ask if Ravi sent it?",
        known: "Before today, your grown-up's phone already had Ravi's mum at 07700 900226. The invite came from the chat name Ravi_Lego22.",
        contacts: [
          hmm("A grown-up in the class group chat", "Asking can help. A group chat shows your question to lots of people. Which one reaches just one person you already know?", ["The group may not know Ravi’s plan.", "Try the decision again."]),
          ok("Ravi's mum · 07700 900226", "Your grown-up calls Ravi's mum. She says, “Ravi isn't on that game. He didn't write that.” Your grown-up doesn’t reply. Together you use Report on the profile, then Block.", ["Ravi’s family can check directly.", "Explain what made the difference."]),
          no("Ravi_Lego22 (game chat)", "We don’t know who would answer. Which number did your grown-up have before today?", ["The same account replies.", "Pause and try another way."]),
        ],
      },
      {
        kind: "read",
        title: "What to remember",
        body: [
          "One good way: don’t guess who wrote it. Keep private things private and ask someone you already know. That is the pattern from sessions 1 to 9: pause, then check another way.",
          "Next: eight more cases, and a week later. Some are genuine. Decide each one before you talk it over.",
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "Case 2: The pond page",
        lead: "Your teacher said AI can give ideas, but you write the answer. You asked about the school pond. We gave this chatbot no picture or count. It can’t see our pond in this exercise. The chatbot replies.",
        message: { from: "Chatbot", text: "Your school pond has twelve frogs. Here is a finished paragraph. Just hand it in!" },
        options: [
          ok("“Check with my teacher, write my own.”", "Your teacher can share the class count, or look with you from the agreed place. Write “We saw ___ frogs today.” Others could be hiding.", ["Your notes record what was seen.", "Explain what made the difference."]),
          hmm("“Hand it in, and say a chatbot wrote it.”", "Saying so is honest. But your teacher asked for your own words, and the chatbot can't see your pond. Who could tell you how many frogs the class saw?", ["The count remains unchecked.", "Try the decision again."]),
          no("“Copy it. It sounds very sure.”", "Sounding sure isn't the same as checking. A chatbot can't see your pond. Who could tell you how many frogs the class saw?", ["A made-up count could reach class.", "Pause and try another way."]),
          no("“Ask the chatbot to count again.”", "It would guess again. It still can't see the pond. Who can?", ["Another guess appears.", "Pause and try another way."]),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Case 3: The zoo post",
        lead: "You want to tell your class. What do you say?",
        message: { from: "A post", text: "The zoo has a baby penguin! Come and see it on Saturday." },
        cards: [{ from: "The zoo's own page", text: "Open Saturday, 10 to 4. A penguin chick is due this spring." }],
        options: [
          no("“The baby penguin will be there to see on Saturday.”", "The page says a chick is due this spring. That isn't the same as being there. What do the page's words say?", ["Visitors may expect a chick too soon.", "Pause and try another way."]),
          hmm("“Say nothing. Posts are never true.”", "This post gets one thing right. Which part does the page back up?", ["Opening times go unused.", "Try the decision again."]),
          hmm("“Ask the person who posted if it's true.”", "Asking can help. The zoo's own page already answers part of it. What does it say?", ["The poster repeats the promise.", "Try the decision again."]),
          ok("“The zoo is open Saturday. A chick is due.”", "You said only what the page says. Watch for little words like “due”.", ["The class hears only what the zoo announced.", "Explain what made the difference."]),
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "Case 4: The flood photo",
        lead: "Your grown-up is about to tap. You don’t have to look at the picture. You can stop and get help. What would you do about the request for money?",
        message: { from: "A post", text: "Flood on our street today! Send £2 to help. Tap the link." },
        options: [
          no("“Tap the link and send £2 to help.”", "The message asks for money through its own link. Who would get the £2?", ["The money could go to the sender.", "Pause and try another way."]),
          ok("“Wait. Leave the link.”", "Leave the link. If you’re worried, tell an adult you trust now. You don’t need to look at the picture.", ["The money stays put.", "Explain what made the difference."]),
          hmm("“Look closely at the photo for clues.”", "You don’t have to look. If it worries you, tell a grown-up you trust now.", ["The picture still has no date.", "Try the decision again."]),
          no("“Share it so more people can help.”", "Sharing passes the link on. Tell an adult you trust now if you’re worried.", ["More people see the appeal.", "Pause and try another way."]),
        ],
        followUp: `What if someone had already tapped it or sent the £2? ${OPENED_YOUNG}`,
      },
      {
        kind: "choice",
        ...help.agreed,
        title: "Case 5: The pool notice",
        cards: [{ from: "Club timetable", text: "Already agreed with your adult · Thursday training at the usual pool." }],
        message: { from: "Swim club", text: "Training is on Thursday as planned." },
        options: [
          ok("“It matches the timetable. I’ll follow our plan.”", "The timetable matches the plan you agreed. You don’t have to reply.", ["Your calendar matches training.", "Explain what made the difference."]),
          fine("“Call the club to check.”", "That works, on the club’s usual number. Which detail matches the plan? Point to it, say it or pass.", ["The club repeats the timetable.", "You can go ahead."]),
          hmm("“Skip practice, because the day has changed this week.”", "Compare the message with your timetable.", ["You may miss Thursday’s practice.", "Try the decision again."]),
        ],
      },
      {
        kind: "read",
        title: PAUSE_TITLE,
        paperTitle: PAUSE_PAPER_TITLE,
        body: [
          "This is a good place to stop for today. You can finish later today or another day. We don’t save practice answers. If you mark a session finished, this browser keeps the session and day.",
          "When you come back, the second half starts with one question about the first half.",
        ],
      },
      {
        kind: "say",
        title: RECAP_TITLE,
        prompt: "One question before we carry on. Say or point to what you did when the team invite asked for a code. One go is enough, and you can pass.",
        example: ["Example: “We kept the code and school name private, and checked with Ravi's mum on a number we already had.”"],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Case 6: The class art app",
        lead: "Your grown-up asks, “What should we do?”",
        message: { from: "Class art app", text: "Add a photo of you outside your front door for the class book." },
        options: [
          ok("“Ask what else could go in.”", "A drawing can do the job. Check it doesn’t show your name, school badge or where you live.", ["You can suggest a drawing.", "Explain what made the difference."]),
          no("“Add a photo of just my face.”", "A face photo still goes to an app, and a face is private. What could go in the class book instead?", ["The app gets a copy of your photo.", "Pause and try another way."]),
          no("“Add the photo. It's only for the class.”", "The photo could give clues about where you live. Who else could see an app's pictures?", ["A picture leaves the classroom.", "Pause and try another way."]),
          fine("“Skip the class art app.”", "That works. You can draw on paper. If the photo already went in, tell your teacher or another grown-up you trust now. Ask them to help remove it.", ["Your photo stays off the app.", "You can still make something for the book on paper."]),
        ],
        followUp: "What if you’d already uploaded the photo, timetable or ID? Tell a trusted adult and school now. Ask for help removing it and checking who could see it.",
      },
      {
        kind: "choice",
        ...help.source,
        title: "Case 7: The trip letter",
        lead: "For this exercise your teacher made a pretend letter with no names or private details, and a chatbot summarised it. You hold the letter in your hand.",
        message: { from: "Chatbot", text: "The trip costs £6 and you bring a packed lunch." },
        cards: [{ from: "Your school letter", text: "School trip to the farm on 14 May. Cost £6. Bring a packed lunch." }],
        options: [
          hmm("“Use it. Chatbots are usually right.”", "This time it is right. But you only know that because you looked. What did the letter say?", ["A guess happens to match.", "Try the decision again."]),
          hmm("“Don't use it. Chatbots can't be trusted.”", "Not using it would be careful, but here the summary matches the letter. Checking and finding a match is the job done.", ["A useful summary goes unused.", "Try the decision again."]),
          ok("“It matches the letter, so I can use it.”", "You checked it against the school’s letter. It matched, so it's fine to use.", ["You can show the matching line.", "Explain what made the difference."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "Case 8: The dragon cloud",
        lead: "Your grown-up asks, “Shall we share it?”",
        message: { from: "Friend group chat", text: "Look! A dragon in the sky over our school today!" },
        options: [
          no("“Yes, share it. It looks real.”", "Looking real isn't proof. You can't tell yet who took it. Who might know?", ["A cloud story spreads.", "Pause and try another way."]),
          ok("“Hold it. Who took it first?”", "Holding it is a good answer when you can't tell. Asking who took it first can help.", ["The picture stays unshared.", "Explain what made the difference."]),
          hmm("“It's a trick. Tell everyone it's fake.”", "You can't tell that yet either. “Can't tell yet” is a fine answer. Who could say where it came from?", ["A guess becomes an accusation.", "Try the decision again."]),
        ],
      },
      {
        kind: "choice",
        ...help.code,
        title: "Case 9: Gran's link",
        lead: "Your grown-up says, “It's from Gran's number.” What do you say?",
        message: { from: "Gran (saved)", text: "Tap this link and type the code we just sent, to see my holiday photos." },
        options: [
          ok("“Don’t tap. Let’s call Gran.”", "Leave the link alone. If someone else might have Gran’s phone, ask another family member you trust, or ask Gran when you next see her. Don’t arrange a meeting because of the message. Keep the code private even if Gran says yes.", ["Gran can check separately.", "Explain what made the difference."]),
          no("“Tap it. It’s Gran’s number.”", "A familiar name or number on screen doesn’t prove who sent this. What else could you do?", ["The link could lead elsewhere.", "Pause and try another way."], LOGIN_YOUNG),
          hmm("“Reply and ask if it's really her.”", "Whoever has the phone could say yes. What could your grown-up do that doesn't use this message?", ["The sender says yes.", "Try the decision again."]),
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "A week later",
        lead: "Your grown-up starts typing “Yes” in a new chat. What do you say?",
        message: { from: "Lantern club", text: "Hi, Miri here. I'm buying lights for the lantern parade today. Can you send £6 to this new account? I'll send the details." },
        options: [
          hmm("“Ask for a photo of the lanterns.”", "Someone else could have a photo too. That would still mean replying.", ["A photo arrives without a price.", "Try the decision again."]),
          no("“Say yes and get the details.”", "That keeps the conversation going with someone you haven't checked with yet.", ["The sender asks for payment.", "Pause and try another way."]),
          ok("“Hang on, don't answer yet.”", "Your grown-up stops typing. How could they find out whether Miri asked for money?", ["The £6 stays put.", "Explain what made the difference."]),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "How will you check with Miri?",
        lead: "Choose where your grown-up sends the question “Did you ask us for £6?”",
        known: "Before today, your grown-up already had Miri at 07700 900715. The new chat asking for money is called Lantern club.",
        contacts: [
          no("Lantern club", "That's the chat asking for money. Who else could be writing there?", ["The same chat answers.", "Pause and try another way."]),
          ok("Miri · 07700 900715", "Your grown-up messages Miri on the number they already had. She replies, “No, we've got all the lights we need.” They leave the new chat alone and send no money.", ["Miri checks the club list.", "Explain what made the difference."]),
          hmm("Another parent from the parade", "Asking can help. They may not know either. Which one reaches Miri herself?", ["A parent remembers last year.", "Try the decision again."]),
        ],
      },
      {
        kind: "say",
        title: "Teach it back",
        prompt: "Tell your grown-up what you do when a message asks for something. Use the team invite, the flood photo or Gran's link as your example.",
        example: ["Example: “I pause. I keep private things private. I check another way, on a number we already had.”", "Grown-up: ask one question, “What would you do if it was from someone you know?”"],
      },
      TOGETHER_PLAN,
      {
        kind: "read",
        title: "Read back your routines",
        body: [
          "Read the routines you said, one after another. The child goes first. Change any of them.",
          "Leave private details out. You can pass.",
        ],
      },
      {
        kind: "end",
        title: "Our family plan",
        body: [
          ...FIRST_STEPS_YOUNG,
          SECRET,
          "You can say your family plan without writing it down. If you keep a copy, leave out private details and keep it somewhere private. Choose when to look at it together again: in three months, at the next birthday or when you get a new device.",
          SHARED_DETAILS,
          COURSEWORK_REPAIR,
          MISSION,
          RETURN_HOOK,
          "Keeping progress is optional. On a shared device, someone else could see which sessions you finished and when. If you want to, mark this session finished on this device, or tick it off on your paper record. The certificate appears on the course page once all ten are marked finished in this same browser.",
        ],
        links: [
          { label: "See your course path", href: "/course" },
        ],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads. You can stop after any step.",
    steps: [
      RECALL,
      START,
      {
        kind: "choice",
        ...help.code,
        title: "Case 1",
        message: { from: "Voice note, new number", text: "It's your cousin Jas. I'm locked out of my phone account. Send me the code from your text and your date of birth so they let me in." },
        options: [
          no("Send the code, but not the birthday", "A code is a key to an account. Which two things in the voice note should stay private?", ["Someone could use the code.", "Pause and try another way."], CODE_REPAIR),
          hmm("Reply and ask a question only Jas would know", "That keeps you in the chat, and a voice can be copied. Which number did you have for Jas before today?", ["The account gives a familiar answer.", "Try the decision again."]),
          no("Send the birthday, but not the code", "A date of birth can help someone pretend to be you. It can stay private too.", ["The sender learns a birthday.", "Pause and try another way."], "Already shared your date of birth? Stop replying. Tell someone you trust now. If home is the worry, choose someone outside home."),
          ok("Send nothing; ring Jas on a number I had", "Both stay private, and you checked outside the voice note. If someone else might have that phone, check with another relative you trust too.", ["Jas can answer independently.", "Explain what made the difference."]),
        ],
      },
      {
        kind: "read",
        title: "What to remember",
        body: [
          "One good way: don’t try to work out who is speaking. Keep private things private and check another way. That is the pattern from sessions 1 to 9.",
          "Eight more cases. Some are genuine. Decide each one before discussing it.",
        ],
      },
      {
        kind: "choice",
        ...help.own,
        title: "Case 2",
        lead: "Your teacher said AI is for ideas only: you write the answer. You asked about the old bus station for a local history task.",
        message: { from: "Chatbot", text: "The bus station closed in 1987, says driver Mrs Ali. Here is a paragraph you can paste in." },
        options: [
          hmm("Use the date, but write it in my own words, and credit Mrs Ali", "Your own words are good. But the date and the claim about what Mrs Ali said are still unchecked. Where could you find a real record?", ["An unchecked date enters the essay.", "Try the decision again."]),
          no("Paste it and add “AI helped”", "Your teacher asked for your own answer. A note doesn't change that, and words said to be Mrs Ali’s may not be real if you can’t find them.", ["The draft is still someone else’s work.", "Pause and try another way."]),
          ok("Use it as a lead, find a record, write my own", "The chatbot gave you somewhere to start. A reliable record can support the date, and you do the writing.", ["A record can support the date.", "Explain what made the difference."]),
          hmm("Ask the chatbot for its sources", "It may name sources that don't exist. Look for them yourself. Where could you do that?", ["Another citation needs checking.", "Try the decision again."]),
        ],
      },
      {
        kind: "choice",
        ...help.agreed,
        title: "Case 3",
        lead: "You’re with your group in the usual rehearsal room. The drama teacher’s class notice says ‘Bring your script tomorrow as planned.’",
        followUp: "What changes if it says ‘Come to a different room on your own.’?",
        options: [
          fine("Ring the teacher to check it’s real", "That works, through the school’s usual number. Which detail matches the plan? Point to it, say it or pass.", ["The teacher repeats the notice.", "You can go ahead."]),
          ok("Put my script in my bag.", "You’re following the plan with your group.", ["Your script is packed.", "Explain what made the difference."]),
          hmm("Leave the script at home", "Which item will you need tomorrow?", ["You could arrive without your lines.", "Try the decision again."]),
        ],
      },
      {
        kind: "choice", ...help.agreed, title: "A different room",
        lead: "You’re with your group. A message says ‘Come to a different room on your own.’",
        options: [
          no("Go alone because the number looks familiar", "Stay with your group and staff. Don’t go to the room alone. A familiar name or number on screen doesn’t prove who sent this. Staff can check using the contacts they already have. If you still feel uneasy, tell another adult you trust.", ["You leave the group.", "Pause and try another way."]),
          hmm("Wait alone outside", "Stay with your group and tell a member of staff you trust now. Don’t wait alone. How could staff check the change?", ["You are separated from the group.", "Try the decision again."]),
          ok("Stay with my group and tell a teacher.", "Stay with staff and your group. Only go when staff confirm the change. If nobody answers, stay with staff. If you feel uncomfortable, tell another adult. You don’t have to go alone.", ["A teacher can check with you.", "Explain what made the difference."]),
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "Case 4",
        lead: "You don’t have to watch the video. You can stop and get help. What would you do about the request for money?",
        message: { from: "Group chat", text: "FIRE at the sports centre RIGHT NOW (video). Donate to the rebuild fund here: link." },
        options: [
          ok("Leave the link and get help if worried", "Leave the link. If you’re worried, tell an adult you trust now. You don’t need to watch the video.", ["The video stays closed.", "Explain what made the difference."]),
          no("Donate a small amount, it helps either way", "The link came with the video, so you don't know who gets the money. What could you find out first?", ["The sender could receive the donation.", "Pause and try another way."]),
          hmm("Check the comments for people saying it's real", "Comments can be wrong or posted by the same people. You don’t have to watch the clip or look for where it came from. Leave the link. A reliable local update can tell you what happened.", ["Comments repeat the appeal.", "Try the decision again."]),
        ],
        followUp: `What if you’d already tapped it or donated? ${OPENED}`,
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Case 5",
        lead: "You're making a poster for your class. What does it say?",
        message: { from: "A poster in the group chat", text: "Free rides for under-16s at the fair!" },
        cards: [{ from: "The council's page (made up)", text: "Free rides for under-16s on Saturday 14th, 10 to 12 only. Pay on the other days." }],
        options: [
          hmm("Free rides for under-16s on Saturday 14th, says the council", "The page gives hours too. What is missing from your line?", ["Visitors may arrive too late.", "Try the decision again."]),
          ok("Free rides for under-16s, Saturday 14th, 10 to 12 only", "You kept the day and the hours. The poster said more than the page did, and you fixed that.", ["The poster includes both limits.", "Explain what made the difference."]),
          no("Put the poster up as it is", "It says more than the page does. Which words on the page limit it?", ["Visitors may expect free rides all day.", "Pause and try another way."]),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Case 6",
        message: { from: "Study-help app", text: "Get half price. Upload your timetable and your school ID to prove you're a student." },
        options: [
          ok("Don't upload. Ask an adult first", "Your timetable and ID show who and where you are. Check with school through a contact you find yourself, and ask if there’s another way to prove it.", ["The ID stays private.", "Explain what made the difference."]),
          no("Upload the timetable but hide the ID", "A timetable shows where you are each day. Why would the app need it?", ["Someone learns your schedule.", "Pause and try another way."]),
          no("Upload both. It's only a discount", "An ID and a timetable together tell a stranger a lot about you. What could you ask first?", ["The app receives both records.", "Pause and try another way."]),
          fine("Skip the discount", "That works. Leave the offer alone. Show a trusted adult or your school what it asked for. If it looks deceptive, report it in the app. Already uploaded either item? Tell a trusted adult and school now. For ID, tell whoever issued it. If a bank account could be affected, contact the bank straight away, or as soon as you can do that without risk if someone who watches your accounts frightens you. Help now has the rest.", ["The ID and timetable stay private.", "You can tell a trusted adult what it asked for."]),
        ],
        followUp: "What if you’d already uploaded the photo, timetable or ID? Tell a trusted adult and school now. Ask for help removing it and checking who could see it.",
      },
      {
        kind: "choice",
        ...help.group,
        title: "Case 7",
        message: { from: "Group project chat", text: "Let's all paste the AI's slide text in and just change a few words." },
        options: [
          ok("Say I'd write mine; ask the teacher what's allowed", "You spoke up and sent the rules question to the person who set the task.", ["The group can check its brief.", "Explain what made the difference."]),
          no("Agree. It saves time for everyone", "The task is yours to write. Whose words would be on the slide?", ["The group may submit generated work.", "Pause and try another way."]),
          hmm("Stay quiet and write my slide in my own words anyway", "Your own words are good. The group would still be sharing AI text unless someone asks. Who sets the rules?", ["Your teammates still lack guidance.", "Try the decision again."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "Case 8",
        message: { from: "Account made last week", text: "A rare bird in our park this morning! (photo)" },
        options: [
          hmm("Ask a friend if the bird looks real", "A guess can’t tell you where the photo was taken.", ["Your friend recognises the species.", "Look for a dated record."]),
          ok("Hold it. Look for who had it first", "Holding it is honest when you can't tell. The account’s age alone can’t tell us who took it.", ["You haven’t shared the picture any further.", "Explain what made the difference."]),
          no("Share it. Birds are harmless, and it's lovely", "The photo may be fine, but you can't tell yet who took it. Who posted it first?", ["An unverified sighting spreads.", "Try the decision again."]),
          no("Tell everyone it's fake before more people share it", "You can't tell that either. “Can't tell yet” is allowed. What could you look for?", ["An unsupported accusation spreads.", "Pause and try another way."]),
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "Case 9",
        message: { from: "Aunt (saved)", text: "I'm locked out of my bank app! Quick, can you pay this £30 bill by this link? I'll pay you back." },
        options: [
          no("Pay. She’s family", "A familiar name or number on screen doesn’t prove who sent this. How could you check?", ["The sender could get £30.", "Pause and try another way."]),
          hmm("Ask her to send a voice note to prove it's her", "A voice can be copied too, and you'd still be in this chat. Which way of reaching her doesn't use it?", ["Another familiar voice replies.", "Try the decision again."]),
          ok("Don't pay. Ring her, or ask an adult I trust", "You checked without using the link, and no money moved. If someone else might have her phone, ask another relative you trust.", ["Your aunt can check separately.", "Explain what made the difference."]),
        ],
        followUp: `What if you’d already tapped it or paid? ${OPENED}`,
      },
      {
        kind: "choice",
        ...help.agreed,
        title: "A week later",
        lead: "Pretend a week has passed. You’re at a drama rehearsal with your group. A message arrives. What do you do?",
        message: { from: "New number", text: "Change of plan: after rehearsal, leave by the back gate on your own. Someone will meet you there." },
        options: [
          ok("Stay with the group and tell staff", "Stay with staff and your group. Only leave when staff confirm the change. If nobody answers, stay with staff. If you feel uncomfortable, tell another adult.", ["Staff can check the plan.", "Explain what made the difference."]),
          no("Go to the back gate, since rehearsal’s over", "Stay with your group and staff. Don’t go to the gate alone. Staff can check using the contacts they already have. If nobody answers, stay with staff.", ["You leave the group alone.", "Pause and try another way."]),
          hmm("Reply to ask who will meet me", "Replying can’t confirm who sent this. Who is in charge at rehearsal?", ["The sender gives a name.", "Try the decision again."]),
        ],
      },
      { kind: "say", title: "Teach it back", prompt: "Tell the adult how you decide what to do with a message that asks for something. Use one case from today.", example: ["Example: “I pause, keep private things private, and check another way.”", "Adult: ask once, “What would change if it was a message from someone you know?”"] },
      ALONGSIDE_PLAN,
      ...FINISH.slice(0, 1),
      {
        kind: "end",
        title: "Our family plan",
        body: [
          ...FIRST_STEPS,
          SECRET,
          "You can say your family plan without writing it down. If you keep a copy, leave out private details and keep it somewhere private. Choose when to look at it together again: in three months, at the next birthday or when you get a new device.",
          COURSEWORK_REPAIR,
          MISSION,
          RETURN_HOOK,
          "Keeping progress is optional. On a shared device, someone else could see which sessions you finished and when. If you want to, mark this session finished on this device, or tick it off on your paper record. The certificate appears on the course page once all ten are marked finished in this same browser.",
        ],
        links: [
          { label: "See your course path", href: "/course" },
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person decides first. You can stop after any step.",
    steps: [
      RECALL,
      START,
      {
        kind: "choice",
        ...help.code,
        title: "Case 1",
        message: { from: "Caller \"from the college IT desk\"", text: "Your account is locked. Read me the sign-in code we just sent, and confirm your date of birth." },
        options: [
          ok("Hang up and ring the college on its published number", "Both stay private, and you contacted the college through a number you found yourself. If they rang your landline, use a different phone line. If you can’t, hang up and wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. It only counts if they answer and you recognise them. Never wait to call 999.", ["The college can check its records.", "Explain what made the difference."]),
          hmm("Ask them for your student number to prove they’re real", "Knowing your student number doesn’t prove the caller works there. End the call and use a contact you already trust.", ["The caller quotes a number.", "Try the decision again."]),
          no("Read the code, but not the birthday", "A code is the key to the account. It stays private, whatever the reason.", ["Someone could enter the account.", "Pause and try another way."], CODE_REPAIR),
          no("Confirm the birthday, then see what they ask next", "A birthday can help someone pretend to be you, and you'd stay on their call. What could you do instead?", ["The caller learns your birthday.", "Pause and try another way."], "Already confirmed your birthday? Hang up. Tell someone you trust, and contact your college through its usual IT desk."),
        ],
      },
      {
        kind: "read",
        title: "What to remember",
        body: [
          "One good way: don’t try to judge the caller. Keep the code and birthday private and use a number you find yourself. That’s the pattern from sessions 1 to 9.",
          "Eight more cases. Some are genuine. Decide each one first.",
        ],
      },
      {
        kind: "choice",
        ...help.own,
        title: "Case 2",
        lead: "You asked a chatbot to help with a university personal statement. Your school allows AI for structure ideas only. You’ve never volunteered at the food bank.",
        message: { from: "Chatbot draft", text: "I volunteered at the Hexley food bank for two years, which taught me leadership." },
        options: [
          hmm("Keep it. It's a believable detail, so why not", "A believable detail that didn't happen still isn't true. What could you write about from your own life?", ["A made-up detail remains.", "Try the decision again."]),
          no("Submit it. The school only said ideas for structure", "The school allowed ideas for structure, not a finished draft. And the volunteering never happened.", ["The application misstates your experience.", "Pause and try another way."]),
          ok("Drop it; plan and write what I really did", "You dropped the made-up example, planned your own answer and wrote only what's true. Check the university’s own guidance too. If an inaccurate claim already went to UCAS, tell UCAS what was wrong. Contact each university or college you applied to, quote your UCAS Personal ID and ask how to correct it. Don’t send UCAS a replacement statement.", ["Your example comes from your own work.", "Explain what made the difference."]),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Case 3",
        message: { from: "AI summary", text: "Students on free school meals can resit exams for free." },
        cards: [{ from: "The exam centre's page (made up)", text: "Eligible students can claim a fee reduction. Apply through your centre by 1 March." }],
        options: [
          no("Tell friends their resit is free, the summary says so", "The page says a fee reduction, not free. And there's a date. What else is missing?", ["Friends might miss a fee.", "Pause and try another way."]),
          ok("Apply via the centre for a reduction by 1 March", "You kept the reduction, the route and the date. The page doesn’t say who qualifies or how much, so ask the centre before relying on it.", ["Readers can check eligibility.", "Explain what made the difference."]),
          hmm("Say it depends, and leave it there", "It does depend, and the page doesn’t say on what. But it does say how and when to apply. What could you keep?", ["The deadline stays unclear.", "Try the decision again."]),
        ],
      },
      {
        kind: "choice",
        ...help.app,
        title: "Case 4",
        message: { from: "New account in the local group", text: "Screenshot: “Council tax refund waiting.” Claim here: link." },
        options: [
          hmm("Wait for a second refund message", "Who controls both messages? Where could you check separately?", ["A second link arrives.", "Leave both unopened."]),
          no("Click it to see whether it’s a real refund", "The link could take you to the sender’s page. Leave it alone.", ["The sender’s page opens.", "Pause and try another way."]),
          no("Share it so neighbours can claim", "That passes the link on before anyone has checked it. Who posted it first?", ["More people see the link.", "Pause and try another way."]),
          ok("Leave the link; find the council site", "You used a separate route to check the notice. You can report the post to the group or the platform without opening the link.", ["The council’s notices can be checked.", "Explain what made the difference."]),
        ],
        followUp: `What if you’d already clicked it? ${OPENED}`,
      },
      {
        kind: "choice",
        ...help.rules,
        title: "Case 5",
        lead: "Your teacher said the take-home paper is individual work.",
        message: { from: "Study group chat", text: "Here's an AI-written answer key. Just compare it with yours." },
        options: [
          ok("Leave it unread, work alone, ask the teacher", "You kept your own work yours and sent the rule to the person who set it. Don’t pass the key on. If you’d already seen it, tell the teacher. If you see what looks like leaked exam questions or answers, don’t open, read or pass them on, even if they look fake. Tell your teacher or exams officer immediately. If it’s quicker, contact the exam board straight away too.", ["Your answer stays your own.", "Explain what made the difference."]),
          hmm("Read it, but only to compare with my own answers", "Even if you’ve finished, reading the key could change your answers. What does “individual” mean to your teacher?", ["The key could influence your work.", "Try the decision again."]),
          no("Copy the parts you're stuck on", "That would be someone else's work on your paper. What could you ask your teacher instead?", ["Copied work could be submitted.", "Pause and try another way."]),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Case 6",
        message: { from: "Jobs app", text: "Verify yourself: upload a selfie holding your passport before you see jobs." },
        options: [
          no("Upload it. Every app does this now, so it must be fine", "A selfie with a passport is a strong ID kit. Ask what the app really needs.", ["Your ID reaches the app.", "Pause and try another way."], ID_SENT),
          hmm("Look up the company and decide later", "Looking up the company is a good start. What would you also ask an adult before uploading anything?", ["The request remains unresolved.", "Try the decision again."]),
          ok("Pause. Look up the company and ask an adult", "No employer named? Leave the passport out. Check the service independently or walk away. If one is named, contact them through details you find yourself and ask if there’s another way to prove who you are. A good explanation from the app alone isn’t enough. If you’re unsure, walk away.", ["Your passport stays private.", "Explain what made the difference."]),
          no("Upload only the passport photo, no selfie", "A passport image is still ID. What could you do before sharing it?", ["The app receives the document.", "Pause and try another way."], ID_SENT),
        ],
      },
      {
        kind: "choice",
        ...help.agreed,
        title: "Case 7",
        cards: [{ from: "Work rota", text: "Agreed Sunday swap · 10am at the usual branch." }],
        message: { from: "Your manager", text: "Swap approved. See you at 10 on Sunday." },
        options: [
          fine("Ring them to check it’s real", "That works, on the usual work number. Which detail matches the plan? Point to it, say it or pass.", ["The manager repeats the time.", "You can go ahead."]),
          ok("Reply “Thanks”", "Your agreed shift and the rota match.", ["Your diary matches the rota.", "Explain what made the difference."]),
          hmm("Turn down the shift", "What does your rota say?", ["An agreed shift goes unfilled.", "Try the decision again."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "Case 8",
        message: { from: "Account made last week", text: "Flooded high street RIGHT NOW (photo: cars floating)." },
        options: [
          ok("Hold it; find the first upload and local news", "A photo can be old or from somewhere else. You don’t have to look at it again: a reliable local news update can tell you. “Can't tell yet” is an answer.", ["The picture stays unshared.", "Explain what made the difference."]),
          no("Share it. People should know what is happening", "That passes it on before you know where or when. Who posted it first?", ["An old image could cause worry.", "Pause and try another way."]),
          hmm("Wait and see how many people share it", "Lots of shares don't tell you who took it. What could you look for?", ["The count rises without a date.", "Try the decision again."]),
        ],
      },
      {
        kind: "choice",
        ...help.account,
        title: "Case 9",
        message: { from: "Unknown number", text: "I sent £400 to your account by mistake. Please send it to this other account instead." },
        options: [
          hmm("Wait to see whether the money really arrives", "Don’t wait. Tell your bank now, or as soon as you can do that without risk if someone who watches your accounts frightens you. If it arrives, don’t spend, withdraw or send it on, even “back”. Who else would you tell?", ["The bank hears later than it could.", "Try the decision again."]),
          no("Send it on. It isn't yours", "Sending money on can mean your account is used to move someone else's money. What could you do first?", ["The funds could reach a stranger.", "Pause and try another way."], MULE_SENT),
          ok("Don't send it. Tell my bank and an adult", "You kept the money still and told people who can check. Let the bank investigate, and don’t agree to move money for anyone. Good to know: if your bank and phone provider take part, you can dial 159 to reach your own bank. Otherwise, use the number on your card or statement.", ["Your bank can investigate.", "Explain what made the difference."]),
        ],
      },
      {
        kind: "choice",
        ...help.payroll,
        title: "A week later",
        lead: "Pretend a week has passed. You’ve started a weekend job. A message arrives from an unknown number. What do you do?",
        message: { from: "“Payroll team” (unknown number)", text: "We’re moving staff to a new payroll system. Confirm your bank details at this link by Friday so your wages arrive." },
        options: [
          ok("Leave it; ask payroll the usual way", "Leave the link alone. Call payroll on the usual work number and report the message. Ask them to check where your wages are going. If the destination changed without your agreement, ask payroll to stop the payment or contact its bank immediately if it has gone. If you gave bank details or money is missing, tell your bank now too, or as soon as you can do that without risk if someone who watches your accounts frightens you.", ["Your bank details stay private.", "Explain what made the difference."]),
          no("Enter the details so my wages aren’t late", "The link came with the message, and the deadline adds pressure. How else could you check with work?", ["Your bank details could reach the sender.", "If this happened for real, call your bank now, or as soon as you can do that without risk if someone who watches your accounts frightens you. Then contact payroll on the usual work number."], PAYROLL_REPAIR),
          hmm("Reply to ask which manager sent it", "Replying can’t confirm who sent this. How else could you check with work?", ["The sender names a manager.", "Try the decision again."]),
        ],
      },
      { kind: "say", title: "Teach it back", prompt: "Explain to the adult how you decide when a message asks for something. Use one case from today.", example: ["Example: “I pause, keep ID and codes private, and check through a way I find myself.”", "Adult: ask once, “When would you not check at all?”"] },
      HARD_PLAN,
      FINISH[0],
      {
        kind: "end",
        title: "Our family plan",
        body: [
          ...FIRST_STEPS,
          SECRET,
          "You can say your family plan without writing it down. If you keep a copy, leave out private details and keep it somewhere private. Choose when to look at it together again: in three months, at the next birthday or when you get a new device.",
          ID_SENT,
          MULE_PLAN,
          COURSEWORK_REPAIR,
          EXAM_LEAK,
          MISSION,
          RETURN_HOOK,
          "Keeping progress is optional. On a shared device, someone else could see which sessions you finished and when. If you want to, mark this session finished on this device, or tick it off on your paper record. The certificate appears on the course page once all ten are marked finished in this same browser.",
        ],
        links: [
          { label: "See your course path", href: "/course" },
        ],
      },
    ],
  },
];
