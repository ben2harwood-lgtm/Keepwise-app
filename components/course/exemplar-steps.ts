import { help } from "./hints";
import { hmm, no, ok, type Route, type Step } from "./types";

/**
 * Steps added after the exemplar benchmark (docs/content/course/exemplar-benchmark.md, 19 Dec 2026).
 * Every case is fictional. Each session file spreads its route's list in just before "A week later".
 *
 * Three kinds of step, each taken from a course that has published results:
 * - "No check needed" cases (discernment). Learners also practise trusting what holds up, so the
 *   course does not just make them doubt everything. Feedback names the four tells from session 1
 *   (trouble, a deadline, a secret, an ask) and finds none, or shows that the claim is backed.
 * - Lateral reading with click restraint (Civic Online Reasoning): to judge a site or account,
 *   leave it and read what others say about it, and look past the paid or first result.
 * - Be the trickster (active inoculation, as in Bad News): pick the caption that would mislead most,
 *   then name the clue that would catch it.
 */

type RouteId = Route["id"];

const OVERCHECK = "Checking is never wrong.";

export const EXEMPLAR_STEPS: Readonly<Record<number, Partial<Record<RouteId, Step[]>>>> = {
  2: {
    together: [
      {
        kind: "choice",
        ...help.ordinary,
        title: "Names for the class goldfish",
        lead: "Your class needs a name for the new goldfish. Your grown-up asked a chatbot for ideas. What do you do?",
        message: { from: "Chatbot", text: "Here are three names: Bubbles, Captain Fin and Goldie Hawn-Fish." },
        options: [
          hmm("“Find the names in a book first.”", `${OVERCHECK} Here there is nothing to find. A name idea isn’t a fact, so it can’t be wrong.`,
            ["You look, but no book lists goldfish names.", "Go back and pick the one you like."]),
          ok("“Take one to class. They’re just ideas.”", "Yes. Ideas are fine to use. We only check things that say they are true.",
            ["Your class votes for Captain Fin.", "The goldfish has a name by lunch."]),
          hmm("“Don’t use anything a chatbot says.”", "A chatbot can be wrong about facts. A name idea is not a fact. You can enjoy it.",
            ["The goldfish waits for a name.", "Have another look at what the chatbot gave you."]),
        ],
      },
    ],
    alongside: [
      {
        kind: "choice",
        ...help.ordinary,
        title: "A theme for the party",
        lead: "You asked a chatbot for theme ideas for your cousin’s birthday. Decide first: what do you do with the list?",
        message: { from: "Chatbot", text: "Try a space night, a backwards party where pudding comes first, or a film-quiz evening." },
        options: [
          hmm("Check each idea against another site", `${OVERCHECK} Here there is nothing to check. These are suggestions, not claims about the world.`,
            ["You find other people's party lists.", "None of them can tell you which your cousin will like."]),
          hmm("Ask it to prove the ideas are good", "A chatbot can’t prove a party will be fun. Only your cousin can tell you that.",
            ["It writes a paragraph praising each idea.", "Go back and choose one with your cousin in mind."]),
          ok("Pick one with your cousin", "Yes. An idea doesn’t need a source. Facts, dates and quotes do.",
            ["You choose the backwards party.", "Pudding first is a hit."]),
        ],
      },
    ],
    "hard-cases": [
      {
        kind: "choice",
        ...help.ordinary,
        title: "A shift-swap email",
        lead: "You asked an AI to tidy an email to your manager. It used only what you wrote and added no facts. What next?",
        message: { from: "AI draft", text: "Hi Sam, could I swap my Saturday shift for Sunday this week? Priya has said she can cover Saturday. Thanks, Jo" },
        options: [
          ok("Read it, make it sound like me and send it", "Yes. Every fact in it came from you, and you read it before it went. That is enough here.",
            ["Sam replies within the hour.", "The swap is agreed."]),
          no("Send it straight away, since AI wrote it", "Read anything before you send it in your name. Make sure it still says what you meant.",
            ["The email goes before you read it.", "Read it first next time, even when it looks fine."]),
          hmm("Find a source for each line first", `${OVERCHECK} Here there is nothing to source. The only facts are yours: the days and who covers.`,
            ["The draft waits while you search.", "Read it once, then send it."]),
        ],
      },
    ],
  },
  3: {
    alongside: [
      {
        kind: "choice",
        ...help.evidence,
        title: "The library times",
        lead: "A classmate’s slide says “The library opens at 8am.” Their source is the poster below. What do you do?",
        cards: [{ from: "Library poster (made up)", text: "Opening times: Monday to Friday, 8am to 5pm." }],
        options: [
          ok("Agree: the source says what the slide says", "Yes. The claim and the source match, word for word. A good source often just agrees.",
            ["The slide stays as it is.", "Your group moves on to the next one."]),
          hmm("Find a second source before you agree", `${OVERCHECK} Here the library’s own poster says it. That is the best source there is for its opening times.`,
            ["You search, and find the same poster.", "Go back. The first source already settled it."]),
          hmm("Ask them to take it out to be sure", "Taking out a backed claim has a cost too. Does the poster say 8am?",
            ["The slide loses a useful fact.", "Read the poster again."]),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "Who runs this site?",
        lead: "A site called Kids Science Facts says its slime kit is “the best way to learn chemistry”. You search for the site’s name. Which result do you open first?",
        cards: [
          { from: "Result 1 · Sponsored", text: "Kids Science Facts: buy the slime kit here." },
          { from: "Result 2 · kidssciencefacts (its own About page)", text: "We are science lovers who want every child to enjoy chemistry." },
          { from: "Result 3 · Shopper Advice (made up)", text: "Kids Science Facts is run by the company that sells the slime kits it reviews." },
        ],
        options: [
          hmm("Result 2: the site’s own About page", "A site’s own page tells you what it wants you to think. What do other people say about it?",
            ["The page says it loves science.", "It doesn’t say who pays for it. Look at what others say."]),
          ok("Result 3: what someone else says about it", "Yes. To judge a site, leave it and see what others say. This one sells the kits it praises.",
            ["You find out who runs the site.", "You treat its “best way” as an advert."]),
          hmm("Result 1: it’s at the top", "The top result paid to be there. Being first doesn’t make it the best answer. Look further down.",
            ["You land on a shop page.", "Go back and read past the advert."]),
        ],
      },
    ],
    "hard-cases": [
      {
        kind: "choice",
        ...help.evidence,
        title: "The new bus route",
        lead: "Your article for the school paper says “Route 14 started running on 3 March.” Your source is the card below. What do you do?",
        cards: [{ from: "Council timetable page (made up)", text: "Route 14: new service from 3 March, every 20 minutes." }],
        options: [
          hmm("Hold it until two more outlets confirm it", `${OVERCHECK} Here the council runs the route and published the date itself. More outlets would only repeat it.`,
            ["The article misses the print deadline.", "Go back: the original source is in front of you."]),
          hmm("Soften it to “around March”", "The source gives an exact date. Softening a backed fact makes it less useful.",
            ["Readers get a vaguer date than the council gave.", "Use the date the source gives."]),
          ok("Keep it and cite the council page", "Yes. The source is the original, and it says exactly that. Cite it and move on.",
            ["The article goes in on time.", "Readers can click through to the council page."]),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "Who is behind the institute?",
        lead: "A site called the Institute for Screen Health says blue-light glasses are “essential for teens”. You search for the institute’s name. Which result do you open first?",
        cards: [
          { from: "Result 1 · Sponsored", text: "Blue-light glasses from £19. As recommended by the Institute for Screen Health." },
          { from: "Result 2 · Institute for Screen Health (its own About page)", text: "An independent group of experts on screens and sleep." },
          { from: "Result 3 · Online encyclopedia (made up)", text: "The Institute for Screen Health was set up and is funded by a company that sells blue-light glasses." },
          { from: "Result 4 · Local news site", text: "“Teens need blue-light glasses,” says the Institute for Screen Health." },
        ],
        options: [
          hmm("Result 2: its own About page", "Anyone can call themselves independent. To judge a source, leave it and read what others say about it.",
            ["The page says it is independent.", "It doesn’t name its funders. Look outside the site."]),
          hmm("Result 4: a news site quotes it", "Being quoted isn’t being checked. The article repeats the claim without saying who runs the institute.",
            ["You read the same claim again.", "Find a result about the institute, not by it."]),
          hmm("Result 1: the first result", "That result paid to be first. Look past adverts before you click.",
            ["You land on a shop.", "Go back and read further down the list."]),
          ok("Result 3: who funds it", "Yes. You read sideways, about the source, before you read the source. The institute is funded by the seller.",
            ["You see who pays for the institute.", "You can weigh its advice as an advert."]),
        ],
      },
    ],
  },
  4: {
    alongside: [
      {
        kind: "choice",
        ...help.details,
        title: "French revision",
        lead: "You want a chatbot to test you on French words for food. What do you type?",
        options: [
          ok("“Quiz me on ten French food words.”", "Yes. Nothing private goes in, and you get the practice you wanted.",
            ["The quiz starts: “le pain”, “la pomme”…", "You get eight out of ten without a notebook."]),
          no("“I’m Mia from Year 8 at Hill School. Quiz me on French food words.”", "The quiz doesn’t need your name or school. Leave out what it doesn’t need.",
            ["Your name and school are in the chat now.", "Start again with just the question."]),
          hmm("Nothing: AI can’t be used for revision", "Some AI use is fine. This prompt has nothing private in it, if your school allows it at home.",
            ["You revise from the textbook instead.", "That works too. The quiz would have been fine."]),
        ],
      },
    ],
    "hard-cases": [
      {
        kind: "choice",
        ...help.details,
        title: "Your opening line",
        lead: "You want feedback on the first line of a job cover letter. It names no one and gives no contact details. What do you paste in?",
        message: { from: "Your draft", text: "I’ve spent two summers helping at a busy café, and I’d love to bring that to your kitchen team." },
        options: [
          hmm("Nothing: never paste your own writing", "Your own words with nothing private in them are fine to paste. Check your school or employer’s rules if it’s for them.",
            ["You redraft the line alone.", "That works. Feedback on this line would have been fine too."]),
          ok("Just that line", "Yes. You get the feedback you need, and nothing in it says who or where you are.",
            ["The AI suggests a stronger verb.", "Your letter still sounds like you."]),
          no("The whole letter, with your address and phone number", "The tool doesn’t need your address or number to improve one line. Paste only what the task needs.",
            ["Your contact details are in the chat now.", "Start a new chat with just the opening line."]),
        ],
      },
    ],
  },
  5: {
    together: [
      {
        kind: "choice",
        ...help.rules,
        title: "The times tables app",
        lead: "Your homework sheet says: “Practise your 7 times table on the class maths app.” What do you say?",
        options: [
          hmm("“Let’s ask the teacher first.”", `${OVERCHECK} Here the sheet already says which app to use. The teacher has told you.`,
            ["The practice waits until tomorrow.", "Read the sheet again: it names the app."]),
          ok("“Let’s open the class app.”", "Yes. The teacher picked this app for this task. You are doing the practice yourself.",
            ["You get to 7 times 9.", "Your grown-up asks you 7 times 6 at tea."]),
          no("“Let’s ask a chatbot for the answers.”", "The sheet asks you to practise. If something else gives the answers, you don’t get the practice.",
            ["The answers appear, but you haven’t practised.", "Go back to the class app."]),
        ],
      },
    ],
    "hard-cases": [
      {
        kind: "choice",
        ...help.rules,
        title: "Spelling and grammar",
        lead: "Your course handbook says: “You may use AI tools to check spelling and grammar. Say so on your cover sheet.” What do you do?",
        options: [
          no("Let the AI rewrite whole paragraphs", "Rewriting goes beyond spelling and grammar. Use only the help the handbook allows.",
            ["The paragraphs no longer sound like you.", "Go back to your own draft and check spelling only."]),
          hmm("Avoid AI entirely, to be sure", "You can, but the handbook allows this use. Knowing the rule lets you use what is allowed.",
            ["You proofread alone.", "That works. The allowed help would have been fine too."]),
          ok("Use it for spelling and grammar, and say so", "Yes. You stayed inside the rule and declared it. That’s exactly what the handbook asks.",
            ["Your cover sheet says “Spelling checked with an AI tool.”", "The work is still yours."]),
        ],
      },
    ],
  },
  6: {
    together: [
      {
        kind: "choice",
        ...help.image,
        title: "Our class trip",
        lead: "The school’s own page posts a photo of your class at the farm. You were there. What do you do?",
        message: { from: "School news page", text: "Class 4 meet the lambs at Brook Farm. (with a photo)" },
        options: [
          ok("“That’s us! Show Grandad.”", "Yes. You know where it came from, and you saw it happen. Real things are worth enjoying.",
            ["Grandad spots you with a lamb.", "You tell him the lamb’s name."]),
          hmm("“Hold it. It might be made by AI.”", `${OVERCHECK} Here you were there, and the school posted it on its own page. This one is real.`,
            ["The photo waits.", "Look again: do you remember that day?"]),
          no("“Copy it and add a sticker that says ‘fake’.”", "Calling something fake when it’s real spreads a wrong idea too.",
            ["Your friends think the trip didn’t happen.", "Go back: who posted it, and were you there?"]),
        ],
      },
    ],
    alongside: [
      {
        kind: "choice",
        ...help.trace,
        title: "Your turn to be the trickster",
        lead: "Here is a real photo. Which new caption would fool the most people today? Then think about what would catch it.",
        cards: [{ from: "Photo (made up)", text: "A packed beach in sunshine. First posted last August." }],
        options: [
          hmm("“SHARK spotted at the beach!”", "People can see there’s no shark in it. A trick works best when the picture seems to fit the words.",
            ["People look for the shark and laugh.", "Try a caption that fits what is in the photo."]),
          hmm("“The beach last August.”", "That’s the honest caption. It wouldn’t fool anyone, which is the point. Which caption would?",
            ["Everyone knows it’s an old photo.", "Now pick the caption a trickster would use."]),
          ok("“Beach packed this morning!”", "Yes. Real photo, new date: it fits, so people believe it. What would catch it? The first time it was posted.",
            ["People pack the car for a crowded beach.", "Anyone who finds last August’s post knows it’s old."]),
        ],
      },
    ],
    "hard-cases": [
      {
        kind: "choice",
        ...help.trace,
        title: "Your turn to be the trickster",
        lead: "Here is a real clip. Which caption would mislead the most people locally? Then name the check that would catch it.",
        cards: [{ from: "Clip (made up)", text: "A burst water main floods a street. Filmed in another city two years ago." }],
        options: [
          hmm("“Burst water main, another city, two years ago.”", "That’s the accurate caption. It wouldn’t mislead anyone. Which would?",
            ["Nobody near you worries.", "Now think like someone who wants clicks."]),
          ok("“Our high street right now. Roads closed.”", "Yes. A real clip with a new place and time is hard to spot by eye. The check that catches it: find the first upload and its date.",
            ["Neighbours cancel trips into town.", "A search finds the clip two years ago, elsewhere."]),
          hmm("“This video is AI.”", "That’s a claim about the clip, and it’s wrong: the clip is real. The trick here is the new place and time.",
            ["People argue about how the clip was made.", "Nobody asks where it was filmed."]),
        ],
      },
    ],
  },
  7: {
    together: [
      {
        kind: "choice",
        ...help.trace,
        title: "Sports day",
        lead: "Your grown-up shows you the school app. The school has posted: “Sports day has moved to Friday.” What do you say?",
        message: { from: "School app (the school’s own post)", text: "Sports day has moved to Friday because of rain. Bring your PE kit." },
        options: [
          ok("“That’s from the school. Pack my kit for Friday.”", "Yes. This is the first post, from the people who run sports day. There’s nothing further back to trace.",
            ["Your PE kit is ready on Friday.", "You run in the relay."]),
          hmm("“Let’s find who posted it first.”", `${OVERCHECK} Here you are already looking at the first post: the school’s own app.`,
            ["You look, and it leads back to the same post.", "Get your kit ready for Friday."]),
          hmm("“Wait for a friend to say it too.”", "A friend would only be repeating the school’s post. The school is the place it starts.",
            ["You wait, and nearly forget your kit.", "Go back: who posted this?"]),
        ],
      },
    ],
    "hard-cases": [
      {
        kind: "choice",
        ...help.source,
        title: "Who is LondonNewsLive?",
        lead: "An account called @LondonNewsLive posts a clip with “BREAKING”. You search the account’s name. Which result tells you most?",
        cards: [
          { from: "Result 1 · @LondonNewsLive profile", text: "Fast news for London. 48k followers." },
          { from: "Result 2 · Account history tool (made up)", text: "Created five weeks ago. Previous name: @CryptoWins_Daily." },
          { from: "Result 3 · A repost with 2,000 likes", text: "Huge if true!! via @LondonNewsLive" },
        ],
        options: [
          ok("Result 2: the account’s history", "Yes. You read sideways about the account. A new account that was renamed from a crypto page has no record as news.",
            ["You see the account is five weeks old.", "You hold the clip and look for a newsroom’s report."]),
          hmm("Result 1: its own profile and followers", "Followers can be bought, and anyone can write “news” in a profile. What do others say about it?",
            ["The profile looks busy.", "It says nothing about who runs it. Look outside the account."]),
          hmm("Result 3: lots of people liked it", "Likes measure attention, not accuracy. Look for something about the account itself.",
            ["The repost has 2,000 likes.", "None of them tells you who runs the account."]),
        ],
      },
    ],
  },
  8: {
    together: [
      {
        kind: "choice",
        ...help.code,
        title: "The library app",
        lead: "You and your grown-up are signing in to the library app together. You pressed “Send me a code”. A text arrives straight away. What do you say?",
        message: { from: "Town Library", text: "Your sign-in code is 482 915. Don’t share this code with anyone." },
        options: [
          hmm("“Never type any code. Delete it.”", "You asked for this one, just now, in the app you opened. Typing it there is how the code is meant to work.",
            ["The library app still asks for the code.", "Go back: who asked for it, and where does it go?"]),
          no("“Read it out so we don’t forget it.”", "A code is for typing in, not saying out loud. Someone else could hear it.",
            ["The code is said out loud.", "Rewind and type it quietly instead."]),
          ok("“Type it into the app we opened.”", "Yes. You asked for it, it came straight away, and it goes into the app you opened yourselves. No trouble, no secret, no stranger asking.",
            ["The app opens your library card.", "You reserve the next book in your series."]),
        ],
      },
    ],
    alongside: [
      {
        kind: "choice",
        ...help.app,
        title: "Your password reset",
        lead: "You pressed “Forgot password” in your game app a minute ago. An email arrives with a reset code and a link. What do you do?",
        message: { from: "Game support", text: "Here is your reset code: 771 204. Or tap this link to reset." },
        options: [
          ok("Type the code into the app I opened", "Yes. You started it seconds ago, and the code goes in the app, not through a link. Nobody asked you for anything.",
            ["The app lets you set a new password.", "You’re back in the game."]),
          hmm("Tap the link to finish", "The email is probably real, but you don’t need the link. The code goes in the app you already have open.",
            ["A web page opens outside the app.", "Go back to the app you started in."]),
          hmm("Ignore it in case it’s a trick", "Checking is never wrong, but you started this a minute ago. The code is the reply you asked for.",
            ["Your account stays locked.", "Look again: who started this, and when?"]),
        ],
      },
    ],
  },
  9: {
    together: [
      {
        kind: "choice",
        ...help.ordinary,
        title: "A text from Grandad",
        lead: "A text comes from Grandad’s usual number, the one already in the phone. What do you say to your grown-up?",
        message: { from: "Grandad", text: "Can’t wait to see you on Sunday! I’ve found the old board game." },
        options: [
          hmm("“Call him to check it’s really him.”", `${OVERCHECK} Here there is no trouble, no rush, no secret and no ask. You can just reply.`,
            ["Grandad answers, puzzled but happy.", "Next time a text like this can just get a reply."]),
          hmm("“Don’t reply. You can never tell.”", "Some messages are just kind. Look for the four tells: is any of them here?",
            ["Grandad wonders why nobody replied.", "Read it again. Does he want anything?"]),
          ok("“Reply: see you Sunday!”", "Yes. Usual number, and he asks for nothing. If he ever asked to change plans or for money, you would check first.",
            ["Grandad sends a thumbs up.", "You practise the board game rules."]),
        ],
      },
    ],
  },
};

/** The new steps for one session route, or none. */
export const exemplarSteps = (session: number, route: RouteId): Step[] => EXEMPLAR_STEPS[session]?.[route] ?? [];
