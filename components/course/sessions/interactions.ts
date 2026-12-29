import { hmm, ok, type Route, type Step } from "../types";

// Server-side only. Keep the practice out of both session JSON and paper until wording approval.
// On with KEEPWISE_COURSE_INTERACTIONS=1, or with the whole course bundle (NEXT_PUBLIC_COURSE_FULL=1, see components/course/features.md).
const interactionsEnabled = () => process.env.KEEPWISE_COURSE_INTERACTIONS === "1" || process.env.NEXT_PUBLIC_COURSE_FULL === "1";

export function withInteractions(number: number, routes: readonly Route[], enabled = interactionsEnabled()): readonly Route[] {
  const extra = practice[number];
  if (!enabled || !extra) return routes;
  return routes.map(route => (route.id === "hard-cases" && YOUNG_ROUNDS.has(number) ? route : {
    ...route,
    steps: route.steps.flatMap(step => step.title === "A week later" ? [...extra, step] : [step]),
  }));
}

// Sessions 4 and 5 rounds use primary-school scenes; the 15-18 age-group review (21 Dec) found them unsuited, so Hard cases skips them.
const YOUNG_ROUNDS = new Set([4, 5]);

/** Fixed starting order that is never the answer (Astra round 4, finding 17): last step first. */
const scramble = (steps: readonly string[]) => [steps[2], steps[0], steps[1], ...steps.slice(3)];

const source = ["Pause the poster.", "Find the club’s own list.", "Match the poster to the line about paint."];
const image = ["Hold the photo back.", "Ask the photographer for the original.", "Compare the two pictures before choosing a label."];
const chatbot = ["Keep the fact off the poster while you check.", "Find the named book or another reliable source.", "Use only what the source supports, and name it."];
const photo = ["Stop before you upload anything.", "Ask a grown-up you trust what the app really needs.", "Use a drawing or a made-up character instead."];
const rules = ["Read the task sheet.", "Ask the teacher if the sheet doesn’t say.", "Use only the help that is allowed."];
const trail = ["Don’t forward the video.", "Find the earliest copy you can verify.", "Check the date and place before you share."];
const ask = ["Don’t reply.", "Pick someone you trust.", "Ask the trusted person you chose, in person or on a number you already had for them."];
const code = ["Leave the message.", "Find the number you already had for the desk.", "With an adult, call the number you already had to check the booking."];

// Short family rounds shared across ages. Sessions 3, 6 and 8 are based on the decisions in 3A.1/7, 6A.1/6 and 8A.1/5.
// Sessions 2, 4, 5, 7 and 9 were added on 19 Dec after the exemplar benchmark (docs/content/course/exemplar-benchmark.md).
const practice: Partial<Record<number, Step[]>> = {
  2: [
    {
      kind: "phrase", title: "The tallest tree", whole: "The tallest tree in the park is an oak by the pond, according to page 3 of the park guide.", lead: "A chatbot answers your question. Which words make it sound checked when nobody has checked it?",
      options: [
        ok("according to page 3 of the park guide.", "A page number sounds checked. Has anyone seen page 3? Find the guide before you use the fact."),
        hmm("The tallest tree in the park", "That’s what the answer is about. Which words make it sound like someone looked it up?"),
        hmm("is an oak by the pond", "That’s the claim to check. Which words point to a source?"),
      ],
    },
    {
      kind: "order", title: "A fact for the poster",
      lead: "A chatbot gives you a fact and names a book. How would you put it on your poster?",
      items: scramble(chatbot), answer: chatbot,
      hint: "What must you find before you can put the fact on the poster?",
      feedback: "Check who wrote the source you found and whether it’s up to date. If it supports the fact, put the fact on your poster and name the source you checked.",
    },
    {
      kind: "sort", title: "Homework helpers", lead: "Three messages arrive while you do your homework. What would you do with each one?",
      messages: [
        { text: "A chatbot says your school was built in 1902, “from the school history book”.", action: "Check first", why: "Asking for help is fine. Asking the school office is one way to check first. You can also look in the history book before you use the date." },
        { text: "Your friend at the table asks which colour pen you want for the title.", action: "Go ahead", why: "It’s fine to check or ask for help. Your friend is asking which colour you like, so you can go ahead and choose." },
        { text: "An unknown account says: copy this essay and don’t tell your teacher.", action: "Don’t reply. Get help.", why: "Don’t copy it or reply. Tell an adult you trust, such as a teacher. You can say what happened without showing your phone." },
      ],
    },
  ],
  3: [
    {
      kind: "phrase", title: "The banner team", whole: "The club notes say every banner gets a prize. Post it before the bell!", lead: "A friend wants you to share this. Which words set a deadline for posting it?",
      options: [
        hmm("The club notes say", "That names a source. Which words give you less time to read it?"),
        hmm("every banner gets a prize.", "That’s the claim to check. Which words put you under pressure?"),
        ok("Post it before the bell!", "The bell sets a deadline. Pause and read which banners the notes actually mention."),
      ],
    },
    {
      kind: "order", title: "Paint for everyone?",
      lead: "A poster says the art club gives everyone paint. How would you check before putting it up?",
      items: [source[2], source[0], source[1]], answer: source,
      hint: "Which record tells you who gets paint?",
      feedback: "The list says paint for the mural team. Change the poster so it names that team.",
    },
    {
      kind: "sort", title: "The craft club chat", lead: "You’re making a stall sign with the club. Choose what to do with each message.",
      messages: [
        { text: "A friend says the hall plan gives every stall a sink. Can you put that on the sign?", action: "Check first", why: "Read the hall plan with an adult. Which stalls have sinks? Asking for help is fine too." },
        { text: "Your partner beside you sends two sketches as agreed. Shall we use the round sign or the square one?", action: "Go ahead", why: "You planned this together. You can pick a shape. It’s also fine to check first or ask for help." },
        { text: "An unknown account says to copy their prize claim onto every stall sign and hide who wrote it.", action: "Don’t reply. Get help.", why: "Leave the claim off the signs. Tell an adult you trust. If they can’t help, tell another. You can explain what happened without showing the screen." },
      ],
    },
  ],
  4: [
    {
      kind: "phrase", title: "The quiz app", whole: "Make your own quiz! Choose a colour for your quiz. Type your home address to start.", lead: "This is pretend. Leave the tool closed. For real practice, check the age rule and permission with your grown-up and check what your teacher allows for this task. A new quiz app wants you to start. Which words ask for something that never goes in?",
      options: [
        hmm("Make your own quiz!", "That tells you what the app does. Which words ask for something about you?"),
        hmm("Choose a colour for your quiz.", "A colour is enough for this quiz. Which words ask where you live?"),
        ok("Type your home address to start.", "Your address is on the never-goes-in list. Close the box and show your grown-up."),
      ],
    },
    {
      kind: "order", title: "A story app wants your photo",
      lead: "This is pretend. Leave the tool closed. For real practice, check the age rule and permission with your grown-up and check what your teacher allows for this task. A story app asks for a photo of your face to make a character. What do you do?",
      items: [photo[1], photo[2], photo[0]], answer: photo,
      hint: "What does the character really need?",
      feedback: "A drawing can make a great character and keeps your face off the app. Check it doesn’t show your name, school badge or street.",
    },
    {
      kind: "sort", title: "Before you type", lead: "Pretend only. Keep the tool closed. For real work, check the age rule and permission with your adult. Ask your teacher about this exact task. You can use paper instead. Three things pop up. What would you do with each one?",
      messages: [
        { text: "The chatbot asks for your full name and school “so it can help you better”.", action: "Don’t reply. Get help.", why: "It doesn’t need them. Don’t type them. Stop and tell an adult you trust. You can always skip the tool and ask a person instead." },
        { text: "Your cousin beside you asks which animal should star in your story.", action: "Go ahead", why: "That’s a fun question with nothing private in it. Pick an animal. It’s also fine to check first or ask for help." },
        { text: "An avatar app asks to use your camera.", action: "Check first", why: "Leave it off and check first with an adult you trust: a camera can show your face and where you are. A drawing or a made-up face may do the job, as long as it doesn’t show your name, badge or places." },
      ],
    },
  ],
  5: [
    {
      kind: "phrase", title: "The homework sheet", whole: "Write a story about winter. Use the class app to practise. Hand it in on Friday.", lead: "This is pretend. Keep the app closed. Which words on the sheet tell you what help is allowed?",
      options: [
        hmm("Write a story about winter.", "That’s the task. Which words say what help you can use?"),
        ok("Use the class app to practise.", "Those words name the help. Before using it for real, check with a grown-up you trust that it’s right for your age. Do the thinking yourself."),
        hmm("Hand it in on Friday.", "That’s the deadline. Which words are about help?"),
      ],
    },
    {
      kind: "order", title: "Can I use AI for this?",
      lead: "This is pretend. Keep the app closed. You want help with a school task. How do you find out what is allowed?",
      items: [rules[2], rules[0], rules[1]], answer: rules,
      hint: "Start with what you already have in front of you: the task.",
      feedback: "For example, the teacher might say, ‘Use the class app for spelling clues. Write the story yourself.’ Now you know the rule for this task.",
    },
    {
      kind: "sort", title: "Group project chat", lead: "This is pretend. Keep the app closed. Your group is making a poster about rivers. What would you do with each message?",
      messages: [
        { text: "Your teacher has asked you to practise in the usual class app. You and your adult have already checked its age rule and permission.", action: "Go ahead", why: "It’s OK to check again or ask for help. If the app is right for your age and you have permission, you can do the practice your teacher set." },
        { text: "A group member asks if you can get AI to write the poster title.", action: "Check first", why: "Ask the teacher what help is allowed for this poster. Asking for help is fine too." },
        { text: "Someone you don’t know offers to make the whole poster for you, for money.", action: "Don’t reply. Get help.", why: "Don’t reply or pay. Tell an adult you trust now, even if you haven’t paid. If you paid or gave payment details, ask them to help you contact the bank or payment provider straight away using the number on the card or its official app. If an adult manages the account, they may need to make the report. If the first adult can’t help, find another one straight away. Report the offer together. If you used the work, tell your teacher." },
      ],
    },
  ],
  6: [
    {
      kind: "phrase", title: "A picture for the show", whole: "Look at these lights. It’s our stage. Share it this second!", lead: "Someone sends a picture for your display. Which words push you to share quickly?",
      options: [
        hmm("Look at these lights.", "That tells you where to look. Which words rush the decision?"),
        ok("Share it this second!", "That leaves no time to ask who took the picture. Hold it while you check."),
        hmm("It’s our stage.", "That names a place. Which words give you a deadline?"),
      ],
    },
    {
      kind: "order", title: "Two moons over the stage",
      lead: "A photo for the show programme seems to have two moons. How will you decide what to call it?",
      items: [image[1], image[2], image[0]], answer: image,
      hint: "What could tell you whether the photo changed?",
      feedback: "The original shows one moon. The photographer added the other for fun. Ask before using it and label it as an edit.",
    },
    {
      kind: "sort", title: "Pictures for the programme", lead: "You’re helping to choose pictures. What would you do with each request?",
      messages: [
        { text: "An unknown sender asks you to remove the artist’s name and say you drew the cover.", action: "Don’t reply. Get help.", why: "Keep the artist’s name in place. Tell an adult you trust, such as a teacher. You can say what happened without showing your phone." },
        { text: "Three people send the same photo of a broken stage. Can you tell everyone the show is off?", action: "Check first", why: "It’s fine to get help without replying. Don’t tell everyone the show is off yet. Three copies can come from one photo. Ask a trusted adult to check with the organiser on a number they already have." },
        { text: "The artist sitting with you sends the drawing you just watched them finish. Do you like the new colours?", action: "Go ahead", why: "You saw the drawing being made. It’s fine to tell the artist what you like. You can also wait, ask for help or choose not to reply." },
      ],
    },
  ],
  7: [
    {
      kind: "phrase", title: "The forwarded post", whole: "Forwarded many times. School is shut tomorrow! Tell everyone!", lead: "Which words show this message has been passed along before it reached you?",
      options: [
        hmm("School is shut tomorrow!", "That’s the claim. Which words show it has travelled?"),
        hmm("Tell everyone!", "That asks you to pass it on. Which words show it has already been passed around?"),
        ok("Forwarded many times", "The label tells us it travelled. Look for the earliest copy we can check, like the school’s own page."),
      ],
    },
    {
      kind: "order", title: "An old video?",
      lead: "A video says it shows snow in your town today. How would you check before you share it?",
      items: [trail[1], trail[2], trail[0]], answer: trail,
      hint: "What can you check without passing it on? You can ask for help now.",
      feedback: "The earliest copy we found was posted two winters ago, so the video is at least that old. You can leave it unshared and tell your friend.",
    },
    {
      kind: "sort", title: "The class chat", lead: "Three posts appear in the class chat. What would you do with each one?",
      messages: [
        { text: "Your timetable and the school app agree. Swimming tomorrow, bring a towel.", action: "Go ahead", why: "It’s OK to check or ask for help. Your timetable and the school app agree, so you can pack your towel." },
        { text: "A screenshot with no name on it says the park is closed for good.", action: "Check first", why: "Check the council or the park’s own page before believing it. Asking for help is fine too." },
        { text: "An unknown account asks you to repost a clip and cut off the date.", action: "Don’t reply. Get help.", why: "Cutting off the date can make an old clip look new. Don’t repost it. Tell an adult you trust." },
      ],
    },
  ],
  8: [
    {
      kind: "phrase", title: "The rehearsal room", whole: "To keep the room, send your sign-in code. The booking closes in a minute!", lead: "A message about a room booking arrives. Which words try to rush you?",
      options: [
        hmm("To keep the room,", "That says what you might lose. Which part sets a time limit?"),
        ok("The booking closes in a minute!", "The deadline pushes you to act. Keep the code private and check with the desk on a number you already have."),
        hmm("send your sign-in code.", "That’s the request to refuse. Which words try to make you act quickly?"),
      ],
    },
    {
      kind: "order", title: "A change to the booking",
      lead: "A text gives you a new number to call about your practice room. How will you check it?",
      items: [code[2], code[1], code[0]], answer: code,
      hint: "Who chose each number?",
      feedback: "The desk confirms your room is booked. You can leave the new number alone.",
    },
    {
      kind: "sort", title: "Before band practice", lead: "Three messages arrive while you pack. For each one, would you go ahead, check first, or not reply and get help?",
      messages: [
        { text: "Your bandmate sends the song choices you just agreed on in person. Which song shall we play first?", action: "Go ahead", why: "This is the question you expected. You can choose a song. It’s also fine to check first or ask for help." },
        { text: "A stranger wants the sign-in code from your phone to unlock a bonus track.", action: "Don’t reply. Get help.", why: "Keep the code private. Tell an adult you trust, such as a teacher. You can say what happened without showing your phone." },
        { text: "A new number says the band has moved to a different hall. Can you tell everyone?", action: "Check first", why: "Ask the band leader using their saved number before passing on the change. Asking for help is fine too." },
      ],
    },
  ],
  9: [
    {
      kind: "phrase", title: "A worrying message", whole: "Your game account will close unless you sign in here, and don’t tell anyone.", lead: "Which words try to stop you asking anyone for help?",
      options: [
        hmm("Your game account will close", "That’s the worry it wants you to feel. Which words keep you from asking?"),
        ok("and don’t tell anyone.", "A secret is a tell. That’s the moment to ask someone you trust."),
        hmm("unless you sign in here,", "That’s the ask. Which words try to keep it secret?"),
      ],
    },
    {
      kind: "order", title: "When you can’t tell",
      lead: "A message worries you and you can’t tell if it’s real. What do you do?",
      items: [ask[2], ask[0], ask[1]], answer: ask,
      hint: "Who can help without using this message?",
      feedback: "Your grown-up opens the game app the usual way. The account is fine.",
    },
    {
      kind: "sort", title: "Four messages", lead: "What would you do with each of these?",
      messages: [
        { text: "Grandma, about the lunch you planned together: “See you at Sunday lunch!”", action: "Go ahead", why: "You can say ‘Looking forward to it’ or leave it for later. It’s also fine to check first or ask for help." },
        { text: "A new number: “It’s Dad, new phone. Send me the code that just came.”", action: "Don’t reply. Get help.", why: "Never send the code. Check with Dad on his saved number, or ask another adult you trust to help." },
        { text: "Gran’s usual number: “Change of plan. Uncle Ray will collect you from school today.”", action: "Check first", why: "Show your teacher or group leader. Stay with them. They use the contact details they hold. Only leave when staff confirm who can collect you. If nobody answers, stay with staff while they follow the collection plan." },
        { text: "A player you don’t know in a game says: keep our chats a secret.", action: "Don’t reply. Get help.", why: "Don’t reply, and don’t go to meet them. Tell an adult you trust now, even if you already replied or sent something. Together, use Report, then Block. If they can’t help, tell another adult." },
      ],
    },
  ],
};
