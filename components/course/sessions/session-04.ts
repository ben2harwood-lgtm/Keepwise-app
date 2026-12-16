import { help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 4: What never goes in. Script: docs/content/course/session-04-what-never-goes-in.md */

const OPENING: Step[] = [
  {
    kind: "choice",
    ...help.details,
    title: "A flag for the parade",
    lead: "Your grown-up is about to add a file to an AI drawing tool. What do you say?",
    message: { from: "Flag designer", text: "Upload the parade team list with everyone’s name and address. I’ll make a flag for your street." },
    options: [
      hmm("“Send the whole list.”", "That gives the tool everyone’s home address. What does a flag need?"),
      ok("“Leave the file out.”", "The list stays with your grown-up. What could you use for the design instead?"),
      hmm("“Just send the page with our team.”", "That page still has people’s names and addresses."),
    ],
  },
  {
    kind: "contacts",
    ...help.organiser,
    title: "Who could help with the flag?",
    lead: "Who should your grown-up ask what the team needs on its flag?",
    contacts: [
      ok("Parade leader (already saved)", "The leader says, “We only need green and gold stripes.” You can describe the stripes instead. Nobody’s details need to go in."),
      hmm("Design help (in the drawing tool)", "That takes you back to the tool asking for the list. Who knows your team?"),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    ...help.details,
    title: "A week later",
    lead: "Your grown-up wants a sound effect for a puppet show and starts looking through family recordings. What do you say?",
    message: { from: "Sound maker", text: "Give me a voice message from a friend and I’ll turn it into a monster roar." },
    options: [
      ok("“Let’s leave the recordings alone.”", "Your friend’s voice stays private. What other sounds could work?"),
      hmm("“Use a short voice message.”", "A short clip still has your friend’s voice in it."),
      hmm("“Take their name off first.”", "The voice and the words would still go to the app."),
    ],
  },
  {
    kind: "contacts",
    ...help.organiser,
    title: "Who could help with the roar?",
    lead: "Choose where your grown-up asks about sounds for the show.",
    contacts: [
      hmm("Voice upload help (in the app)", "That’s the same app asking for a recording. Who else knows the show?"),
      ok("Puppet theatre (already saved)", "The theatre says, “We make our roar with a drum and a cardboard tube.” You can try that together without uploading a voice."),
    ],
  },
];

export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      ...OPENING,
      {
        kind: "read",
        title: "Some things stay with us",
        body: [
          "When a grown-up uses a chatbot with us, what we type goes to the company that runs it.",
          "So some things stay with us: our full name, our school, where we live, photos of people, and secrets.",
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "A birthday poem",
        lead: "You want help writing a birthday poem. Which card should we send?",
        cards: [
          { from: "Card 1", text: "Write a poem for my friend Maya Patel who goes to Oakfield Primary and lives on Beech Road." },
          { from: "Card 2", text: "Write a funny birthday poem for my best friend who loves cats and football." },
          { from: "Card 3", text: "A photo of the friend's party invitation with the address showing, and \"make a poem from this\"." },
        ],
        options: [
          no("Card 1", "Card 1 says who Maya is, her school and her road. The poem doesn't need them."),
          ok("Card 2", "Yes. Card 2 gets a great poem and gives nothing away."),
          no("Card 3", "The invitation shows an address. The poem doesn't need it."),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Fresh case",
        message: { from: "What we'd type", text: "Help me with my spelling: necessary, separate, definitely." },
        options: [
          ok("Fine to send", "Yes. Nothing private here. This is a good use."),
          hmm("Don't send it", "Being careful is good, but there's nothing private in this one."),
        ],
      },
      {
        kind: "say",
        title: "Our never-goes-in list",
        prompt: "Say three to five things that never go in, in your own words. The grown-up writes them on paper.",
        example: ["Example: \"My full name. My school. Where I live. Photos of people. Secrets.\""],
      },
      ...WEEK_LATER,
      {
        kind: "end",
        title: "Stick it by the screen",
        body: [
          "Your never-goes-in list is on paper, in your words.",
          "Tonight, off-screen: stick the list near the computer or tablet.",
        ],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads, with an adult alongside. About 20 minutes.",
    steps: [
      {
        kind: "choice",
        ...help.details,
        title: "The team stickers",
        lead: "You’ve been asked to design stickers for your gaming team. What do you give the drawing tool?",
        message: { from: "AI sticker studio", text: "Paste your team chat here and I’ll turn your best in-jokes into stickers." },
        options: [
          hmm("Paste just the funniest messages", "A joke can still give away something private about a teammate."),
          ok("Keep the chat out and sketch an idea myself", "You can make something the team recognises without sharing anyone’s words."),
          hmm("Remove the usernames and paste the chat", "People can give away names and places inside messages too."),
        ],
      },
      {
        kind: "contacts",
        ...help.organiser,
        title: "What’s the brief?",
        lead: "Who do you ask about the sticker design?",
        contacts: [
          ok("Team captain I know from school (already saved)", "The captain says, “We just need our purple penguin doing a victory dance.” You can draw that without using the chat."),
          hmm("Sticker studio help line", "The tool can explain what it accepts. Who knows what your team asked for?"),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "1. A screenshot of the group chat",
        lead: "You want to ask a chatbot: \"Is my friend annoyed with me?\" and paste a screenshot of the group chat.",
        options: [
          no("Send it", "It shares other people's names and messages without asking them."),
          ok("Change it first", "Yes. Ask \"How do I ask a friend if they're upset with me?\" instead."),
          hmm("Don't send anything", "You can still get help. Can you ask it without their messages?"),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "2. A complaint about a teacher",
        message: { from: "What you'd type", text: "I'm 13, I go to [school], my PE teacher is [name], write a complaint about him." },
        options: [
          no("Send it", "It names who you are, where, and another person."),
          ok("Change it, and talk to a trusted adult", "Yes. It can be asked without names or the school. If something a teacher did worried you, tell a trusted adult: that's not a chatbot job."),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "3. A selfie in school uniform",
        message: { from: "What you'd upload", text: "A selfie in school uniform, with \"make this look like an anime character\"." },
        options: [
          no("Upload it", "A face plus a uniform says who and where."),
          ok("Skip the photo and describe a made-up character", "Yes. For example \"a girl with curly hair and a green hoodie\", with no photo at all."),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "4. Homework help",
        message: { from: "What you'd type", text: "Explain photosynthesis like I'm 12." },
        options: [
          ok("Send it", "Yes. Nothing personal. That's a good use."),
          hmm("Change it first", "There's nothing to take out of this one."),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Fresh case",
        message: { from: "A quiz in a game", text: "To make your avatar, tell us your full name, birthday and school." },
        options: [
          no("Fill it in", "The ask is the tell again."),
          ok("Use a nickname, skip the rest, and check with an adult", "Yes. The avatar doesn't need who you are."),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "A week later",
        lead: "You’re making a treasure hunt for your cousins. How do you start?",
        message: { from: "Riddle generator", text: "Show me a photo of your front door and the street sign so I can write a clue that leads home." },
        options: [
          hmm("Send the street sign on its own", "That still gives away part of where you live."),
          hmm("Upload the photo and delete it afterwards", "Taking it off your phone won’t undo the upload."),
          ok("Leave the photos out and plan a made-up clue", "You can write a puzzle without showing where you live."),
        ],
      },
      {
        kind: "contacts",
        ...help.organiser,
        title: "Where does the hunt end?",
        lead: "Which contact can tell you what the last clue needs to point to?",
        contacts: [
          hmm("Puzzle tips number on the generator", "That service doesn’t know the family plan."),
          ok("Auntie Rae (already saved)", "Rae says, “I’m hiding the prize in a striped sock.” Write a riddle about a pair with one missing. No street details needed."),
        ],
      },
      {
        kind: "end",
        title: "Does the AI need this to help me?",
        body: [
          "Usually it doesn't. Other people's names, photos and messages aren't ours to share.",
          "Add to the family's never-goes-in list: \"If an AI app asks me for ____, I ____.\"",
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person works it out first. About 20 minutes.",
    steps: [
      {
        kind: "choice",
        ...help.details,
        title: "The rota export",
        lead: "You’re sorting cover for your shift at a climbing centre. The rota file includes staff phone numbers and reasons for absence. What do you do?",
        message: { from: "AI rota planner", text: "Drop in this week’s spreadsheet. I’ll match you with someone free on Friday." },
        options: [
          ok("Keep the file at work and ask about cover", "You can arrange a swap without passing on anyone’s private details."),
          hmm("Hide the phone column and upload the file", "The file still includes reasons people are away."),
          hmm("Upload just Friday’s rows", "That still shares other people’s information."),
        ],
      },
      {
        kind: "contacts",
        ...help.organiser,
        title: "How are swaps handled?",
        lead: "Who can confirm the process at your centre?",
        contacts: [
          hmm("Planner support number on the upload page", "They don’t set your workplace rules."),
          ok("Duty manager (already saved)", "The manager says, “Put your shift on our internal cover board. I’ll handle the replies.” The rota stays at work."),
        ],
      },
      {
        kind: "read",
        title: "A personal statement prompt",
        body: [
          "You want AI help with a personal statement for college and have drafted this prompt (made up for practice). Decide each item before any hint.",
        ],
        cards: [
          {
            from: "Draft prompt",
            text: "Improve my personal statement. I'm Jordan Ellis, 17, 14 Mill Lane, Hexley, phone 07700 900123. I've had anxiety since my parents split up. My reference is Ms Okafor, okafor@hexleyschool.example. [statement pasted]",
          },
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Name, address and phone",
        options: [
          hmm("Keep them", "Does the AI need them to improve the writing?"),
          ok("Remove them", "Yes. The AI doesn't need them to improve the writing."),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "The health and family details",
        options: [
          hmm("Keep them in the prompt", "They're sensitive. Who should decide who knows?"),
          ok("Take them out of the prompt, and decide separately whether they belong in the statement", "Yes. It's your choice who knows."),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Ms Okafor's name and email",
        options: [
          no("Keep them", "Someone else's details aren't yours to share."),
          ok("Remove them", "Yes. Someone else's details."),
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "The statement itself",
        options: [
          ok("Keep it, with names and places swapped for placeholders", "Yes. That's what the AI needs."),
          hmm("Remove it too", "Then the AI can't help. Keep the text, swap out names and places."),
        ],
      },
      {
        kind: "read",
        title: "On a sample settings screen",
        body: [
          "On a sample settings screen (not your own app), look for where chat history and \"use my chats to improve the service\" would be switched. Settings differ by app and change over time.",
          "You can skip this. Check your own app later only if you want to, alone or with an adult you choose.",
        ],
      },
      {
        kind: "choice",
        ...help.details,
        title: "A week later",
        lead: "You’re putting together a portfolio for a paid design placement. A client’s invoice has their home address and your bank details. What do you do?",
        message: { from: "AI portfolio builder", text: "Upload the invoice and I’ll turn the job description into a case study." },
        options: [
          hmm("Cover my bank details and send the rest", "That still gives the tool the client’s address."),
          ok("Keep the invoice private and draft my own description", "You can explain your design choices without sharing a financial record."),
          hmm("Send the invoice and ask for names to be left out", "The tool would receive the original before producing the draft."),
        ],
      },
      {
        kind: "contacts",
        ...help.organiser,
        title: "What evidence do you need?",
        lead: "Who can tell you what the placement panel wants?",
        contacts: [
          ok("Placement coordinator (already saved)", "The coordinator says, “We only want your own description of the design process. Leave client details out.” Use a general description of the project."),
          hmm("Portfolio builder sales desk", "They can describe the tool. The panel decides what belongs in your application."),
        ],
      },
      {
        kind: "end",
        title: "Before I paste anything into AI",
        body: ["My rule: before I paste anything into AI, I take out names, contact details, other people's details and anything private."],
      },
    ],
  },
];
