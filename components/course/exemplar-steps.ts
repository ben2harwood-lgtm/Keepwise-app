import { because, help } from "./hints";
import { ACCOUNT_STEPS, ACCOUNT_YOUNG, DATA_SENT, LOGIN_REPAIR } from "./recovery";
import { hmm, no, ok, type Route, type Step } from "./types";

// Stable references match the adult decision table. Evidence from a result belongs
// in the reveal, never in the preview the learner uses to choose between sources.
const recovery = DATA_SENT;

export const EXEMPLAR_STEPS: Readonly<Record<number, Partial<Record<Route["id"], Step[]>>>> = {
  2: {
    together: [{
      kind: "choice", ...help.idea, title: "Names for the class goldfish",
      lead: "Your class needs a kind name for a goldfish. A chatbot suggests Bubbles, Captain Fin and Goldie. Who decides?",
      options: [
        hmm("Find more ideas in a book", "You find more names, but the class gets to choose. Which kind name do you like?", ["There are six ideas now.", "The class still needs to pick one."]),
        hmm("Use the first name on the list", "Being first doesn’t make it everyone’s favourite.", ["The first name goes up.", "Ask what the class would like."]),
        ok("Choose a favourite together", "A name is a choice. You can have different favourites.", ["Two children like Bubbles.", "You can ask the others what they think."]),
      ],
      followUp: "What changes if the chatbot tells you how much to feed the fish? Show where you’d check with an adult.",
    }],
    alongside: [{
      kind: "choice", ...help.idea, title: "A theme for the party",
      lead: "Your cousin wants a quiet evening with no screens. A chatbot suggests party themes. What would fit?",
      options: [
        ok("Choose a quiet game with my cousin", "An idea can suit one person and not another.", ["You put the screens away.", "Your cousin picks a game."]),
        hmm("Try a film quiz with video clips", "Which part of the plan needs a screen?", ["The clips need a screen.", "Try a quiz with paper clues."]),
        hmm("Vote for the most popular online theme", "Whose preferences does a popularity vote measure?", ["A dance party wins.", "Compare it with your cousin’s request."]),
      ],
      followUp: "Change one idea to fit both wishes. What if your cousin wants music instead?",
    }],
    "hard-cases": [{
      kind: "choice", ...help.agreed, title: "A shift-swap email",
      lead: "Your workplace allows this writing tool for your age and this task. You used role placeholders. Compare the draft with the note.",
      cards: [{from:"Source note", text:"[Colleague] agreed to cover Saturday. Sunday still needs approval."}, {from:"Draft", text:"[Colleague] will cover Saturday. [Manager] has approved Sunday."}],
      options: [
        no("Restore the details and send the draft", "Which day still needs permission?", ["Sunday goes on the rota too soon.", "Turn that statement into a request."]),
        hmm("Ask for permission for both days", "What is already settled?", ["Saturday gets reopened.", "Keep the cover agreement."]),
        ok("Ask about Sunday, keep Saturday’s cover", "Restore details privately outside the tool after fixing the draft.", ["The manager sees a request.", "The placeholders kept names out of the tool."]),
      ],
      followUp: "Say the corrected line. What changes if Sunday is approved in writing?",
    }],
  },
  3: {
    alongside: [{
      kind: "choice", ...help.evidence, title: "The library times",
      lead: "Which slide can go up now?",
      cards: [{from:"Library poster", text:"Opening time Monday to Friday · 8am"}],
      options: [
        hmm("Wait for the weekend hours before posting", "Which days can you already report?", ["The slide stays blank.", "Try a narrower statement."]),
        no("The library opens at 8am on Sunday.", "Where does the poster mention Sunday?", ["A reader could make a wasted trip.", "Leave Sunday out."]),
        ok("The library opens at 8am Monday to Friday.", "The poster gives the same time and days. It says nothing about weekends.", ["The weekday slide goes up.", "Weekend times are still unknown."]),
      ],
      followUp: "Which words limit the claim? Point to them on the poster.",
    }, {
      kind: "choice", ...help.benefit, title: "Who runs this site?",
      lead: "A review calls a slime kit the best way to learn chemistry. You want to know who benefits. These are fictional results. Which would you check first?",
      options: [
        hmm("Science deals • Kit guide (advert)", "Paid placement alone settles neither truth nor quality.", ["The seller lists its own kit.", "Look for independent records."]),
        ok("Shopper Advice • Who owns the review sites?", "The ownership records show the kit seller owns the review site. The seller benefits.", ["The company names match.", "You still don’t know how much anyone learnt."]),
        hmm("School news • Kit review roundup", "An outside page can repeat a claim.", ["The story quotes the review word for word.", "There is no separate test."]),
      ],
      followUp: "The seller benefits. What independent evidence would show how well the kit teaches chemistry?",
    }],
    "hard-cases": [{
      kind: "choice", ...help.evidence, title: "The new bus route",
      lead: "Which line can the school paper print from this card alone?",
      cards: [{from:"Council timetable",text:"Route 14 · from 3 March"}],
      options: [
        ok("The council timetable lists Route 14 from 3 March.", "That is the published start date. To say buses actually ran, we’d need a record from the day.", ["Your report cites the timetable.", "The first journey remains unconfirmed."]),
        no("The council ran its first Route 14 bus on 3 March.", "Where are the operator and actual journey recorded?", ["Readers may assume a bus ran.", "Report only what was scheduled."]),
        hmm("Leave out the date until we can interview a driver", "Which date can you give with a qualification?", ["The timetable goes unused.", "Separate the plan from the journey."]),
      ],
      followUp: "What would you need to print ‘the first bus ran’? Try again with an operator log showing the first departure on 4 March.",
    }, {
      kind: "choice", ...help.funder, title: "Who is behind the institute?",
      lead: "An institute says all teenagers need a study lamp. Who paid for the work? These are fictional results. Which would you check first?",
      options: [
        hmm("Institute • About our work", "The institute describes its aims. What could confirm who paid?", ["The page lists its aims.", "There are no accounts here."]),
        hmm("Education news • Study lamp report", "The report quotes the institute alone.", ["The quotation matches.", "Find an independent record."]),
        ok("Research directory • Institute profile, includes grant records", "The seller gave the institute a grant. We still need to check who paid for this study. The grant doesn’t show teenagers need the lamp.", ["Linked accounts list the lamp seller’s grant.", "The grant says nothing about results."]),
      ],
      followUp: "What does the grant change about how you’d use the institute’s claim? What would you still need to know?",
    }],
  },
  4: {
    alongside: [{
      kind: "choice", ...help.details, title: "French revision",
      lead: "You and your adult have a revision tool allowed for your age and task. Choose the shortest useful prompt for a French food quiz.",
      options: [
        ok("Quiz me on French food words", "Try bread and milk. Check your answers against le pain and le lait.", ["You get two food questions.", "No school details went in."]),
        hmm("Test me on French", "Which topic is missing?", ["The quiz starts with colours.", "Add the food topic."]),
        no("Use my school login to find our food list", "A login never goes into a chatbot. The quiz only needs the topic.", ["A login could expose your work.", "Leave it out."], LOGIN_REPAIR),
      ],
      followUp: "What would you change for a quiz on numbers? " + recovery,
    }],
    "hard-cases": [{
      kind: "choice", ...help.details, title: "Your opening line",
      lead: "For this practice task your teacher and adult have agreed a tool for your age. Use made-up details. Your real statement stays out of the tool. If you want feedback on how to open a statement, which example would you give it? You can also edit alone.",
      options: [
        ok("I’ve spent two summers helping at a busy café.", "Use only a general example like this in an allowed tool. Your real statement stays out.", ["The draft stays general.", "You can compare the edit with your experience."]),
        no("I was the only trainee at the Pier Café last July.", recovery, ["That combination could identify one worker.", "Leave the real sentence out. Try a completely made-up example without the distinctive job, place or date."]),
        hmm("Please review my first line.", "The request leaves out the sentence.", ["There is no line to review.", "Try the general version or edit alone."]),
      ],
      followUp: "What could identify the worker? " + recovery,
    }],
  },
  5: {
    together: [{
      kind: "choice", ...help.rules, title: "The times tables app",
      lead: "Pretend only. Keep the app closed. Imagine your teacher and adult have checked this class app for your age. Use made-up details. Your sheet says to try the seven times table in the class app. You already know the twos.",
      options: [
        hmm("Read the worked answers first", "When would you try the sums yourself?", ["You recognise the answers.", "Cover them and try again."]),
        hmm("Use the app to practise the table I know best", "Which table was set?", ["The twos get another turn.", "Find the sevens."]),
        ok("Pretend to try the sevens myself before checking", "Try the sevens yourself before checking.", ["You try seven times three.", "You could check your answer afterwards."]),
      ],
      followUp: "What did the teacher ask you to practise? Show how you would start.",
    }],
    "hard-cases": [{
      kind: "choice", ...help.rules, title: "Spelling and grammar",
      lead: "On a fictional practice course your teacher and adult agreed a tool for your age and this task. You used it for spelling and grammar on a made-up paragraph. You checked each suggestion and chose which corrections to make. The course requires a declaration. What goes on the cover sheet?",
      options: [
        ok("I used [tool] on [date] to check spelling and grammar. I checked each suggestion and chose which corrections to make.", "Both permitted uses are recorded.", ["The reader sees the help you used.", "Your own decisions are clear."]),
        hmm("I checked my own draft before handing it in.", "Which tool helped?", ["The reader sees only your part.", "Name both checks."]),
        no("I used [tool] on [date] to check spelling only.", "What else did the tool check?", ["The declaration misses grammar.", "Correct it before submission."]),
      ],
      followUp: "Which permitted uses did you declare? What if you proofread entirely on your own?",
    }],
  },
  6: {
    together: [{
      kind: "choice", ...help.image, title: "Our class trip",
      lead: "The school page shows your class meeting lambs on a trip you remember. Grandad asks for a copy.",
      options: [
        ok("Tell Grandad about the lambs. Leave the class photo on the school page.", "You remember the trip. You can enjoy the story without copying the photo.", ["Grandad hears about the lambs.", "The picture stays on the page."]),
        no("Send him a copy because I was there", "Who else is in the picture?", ["Others’ pictures could travel too.", "Tell the story instead."]),
        hmm("Say the photo cannot have been changed", "What does your memory tell you about the file?", ["You remember the outing.", "You don’t know the editing history."]),
      ],
      followUp: "What can we tell Grandad without sending anyone’s picture?",
    }],
    alongside: [{
      kind: "choice", ...help.trace, title: "The earlier beach picture",
      lead: "Which caption conflicts with this earlier copy? Point to the record before explaining.",
      cards: [{from:"Public practice image · beach crowd",text:"Prepared archive result · identical picture shared last August. Capture date unknown."}],
      options: [
        ok("Crowds today", "The picture was already online last August.", ["You find the earlier copy.", "It cannot show a scene first captured today."]),
        hmm("Shared last August", "Check the posting date.", ["The archive agrees.", "Which caption claims a new scene?"]),
        hmm("Crowded beach, date unknown", "A posting date needn’t be the day the picture was taken.", ["The capture date stays open.", "Look for an incompatible date."]),
      ],
      followUp: "Give the picture a caption that separates posting from capture.",
    }],
    "hard-cases": [{
      kind: "choice", ...help.trace, title: "An old flood clip",
      lead: "Which caption changes both place and time? Use the prepared cards privately. No filming or posting.",
      cards: [{from:"Practice archive",text:"River Road, North Town · filmed last March."},{from:"Current roads notice",text:"River Road, South Town · open today at 9am."}],
      options: [
        hmm("South Town last March", "Compare the month too.", ["Only the town changes.", "Find a change of time too."]),
        hmm("North Town today", "Compare the town too.", ["Only the date changes.", "Find a change of place too."]),
        ok("South Town today", "Both details conflict with the archive. The old clip cannot establish whether the road is open now.", ["You spot two changes.", "The current notice gives a time to check."]),
      ],
      followUp: "Which record would you check before changing a journey? Correct the caption.",
    }],
  },
  7: {
    together: [{
      kind: "choice", ...because(help.latest, "Tuesday’s notice is the latest one for Class 4."), title: "Sports day",
      lead: "Which notice will you use for your class, Class 4?",
      cards: [{from:"Class 4 calendar · Monday",text:"Sports day on Wednesday."},{from:"Class 4 update · Tuesday",text:"Sports day moved to Friday. Bring kit."},{from:"Class 5 update · Thursday",text:"School trip Friday."}],
      options: [
        ok("Use Tuesday’s Class 4 update", "This is the school’s latest update for our sports day. Pack the kit for Friday.", ["You spot the change.", "Your kit is ready."]),
        hmm("Use Thursday’s Class 5 notice", "Which class has the trip?", ["You pack for a trip.", "Look for your own class."]),
        hmm("Stick with Monday’s calendar", "What changed on Tuesday?", ["You pack on Wednesday.", "Compare the two Class 4 notices."]),
      ],
      followUp: "Which two details helped? What if Tuesday’s notice was for Class 5?",
    }],
    "hard-cases": [{
      kind: "choice", ...help.today, title: "A station update",
      lead: "A news account posts a clip of station repairs. Which result could confirm today’s work? These are fictional results. Which would you check first?",
      options: [
        hmm("Local channel • Account history", "We have little history here. Check the clip against a dated report from someone at the scene.", ["The channel changed names five weeks ago.", "That alone cannot settle this story."]),
        ok("Town paper • Station diary, updated today", "A reporter at the scene today and the station’s dated works log both confirm repairs today.", ["The two records agree.", "You can use the current report to plan."]),
        hmm("Established daily • Station video, first posted last year", "Even a long-running account can repost old footage.", ["The daily credits last year’s clip.", "Check the date of the work."]),
      ],
      followUp: "Which evidence changes your plan? What if the paper only repeated the clip?",
    }, {
      kind: "choice", ...help.evidence, title: "Today’s platform",
      lead: "Your usual station app and a reporter at the station both confirm platform 2 is closed today. You’re planning tomorrow’s trip.",
      options: [
        ok("Use today’s report and check tomorrow’s service separately", "Both reports cover today. We haven’t established whether the reporter checked separately. Check tomorrow’s service before planning.", ["You keep today’s update.", "You can check again tomorrow."]),
        hmm("Assume it will still be closed tomorrow", "Which day is covered?", ["You change tomorrow’s route.", "Look for tomorrow’s timetable."]),
        hmm("Reject both because old clips circulate", "What did each source check?", ["Two current records go unused.", "Compare the dates again."]),
      ],
      followUp: "What could you say confidently to a friend travelling today?",
    }],
  },
  8: {
    together: [{
      kind: "choice", ...help.code, title: "The library app",
      lead: "You and your adult started sign-in in your usual pretend library app. The adult handles the app. Who started the sign-in, and where should the practice code go?",
      message: {from:"Practice library app",text:"Sign-in box waiting · [practice code]"},
      options: [
        ok("Point to the box in the library app you opened.", "Don’t say the code or send it to anyone.", ["You point to the sign-in box.", "Your adult handles the pretend app."]),
        no("Read it to the person in chat", ACCOUNT_YOUNG, ["A person could use the code.", "Stop and get help."]),
        hmm("Ask the chat to send a new code", "Which box were you using?", ["The conversation moves to chat.", "Go back to the app with your adult."]),
      ],
      followUp: `What if a chat asks for the same code instead? Keep it private. ${ACCOUNT_YOUNG}`,
    }],
    alongside: [{
      kind: "choice", ...help.app, title: "Your password reset",
      lead: "You started the reset in your usual game app. It’s waiting for a code.",
      message: {from:"Practice email",text:"[practice code] or use this reset link."},
      options: [
        no("Use the email link instead", "A link in an email doesn’t prove who sent it. Use the box in the app you opened.", ["The link could take you elsewhere.", "Return to the app you opened."]),
        hmm("Request another email to check the first", "What would another email prove?", ["A second email arrives.", "Look at the box you opened."]),
        ok("Use the box in the game app", "Use that box only. Ignore the email link. If you didn’t start it or someone asks for the code, stop and get help.", ["The code stays in the pretend app.", "No link was needed."]),
      ],
      followUp: `Second card. You were playing and hadn’t asked for a reset. What changes? If anyone is in immediate danger or someone is threatening violence, call 999 now. In Scotland, call 999 if the scam is happening right now. Leave the code unused. If you shared it, tell a trusted adult now. ${ACCOUNT_STEPS.replace("If anyone is in immediate danger or someone is threatening violence, call 999 now. In Scotland, call 999 if the scam is happening right now. ", "")}`,
    }],
  },
  9: {
    together: [{
      kind: "choice", ...help.agreed, title: "A text from Grandad",
      lead: "You’ve already planned Sunday lunch and a board game with Grandad.",
      message: {from:"Grandad",text:"Can’t wait to see you on Sunday! I’ve found the old board game."},
      options: [
        hmm("Suggest we change where we meet instead", "Did the plan change?", ["A new place could confuse everyone.", "Check with an adult first."]),
        hmm("Send the whole family timetable", "What does Grandad need to know?", ["Other people’s plans could travel.", "Stick to a greeting."]),
        ok("Say I’m looking forward to it, or wait", "You can say ‘Looking forward to it’ or leave it for later.", ["The plan stays the same.", "You choose when to reply."]),
      ],
      followUp: "What changes if the message says to meet at a new place?",
    }],
  },
};

export const exemplarSteps = (session: number, route: Route["id"]): Step[] => EXEMPLAR_STEPS[session]?.[route] ?? [];
