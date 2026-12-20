import type { ProgrammeStep } from "../../lib/programmes/catalogue";

// Editorial copy only. Keep out of the member catalogue and saved programme IDs.
// Sources refer to draft v1 records. Each gap describes what still needs checking.
const controls = "content/sources/06/src-06-epic-controls.json";
const conversation = "content/sources/household-independence/h11-nspcc-conversations.json";
const routine = "content/sources/09/src-09-family-media.json";

export const draft = {
  id: "consoles-and-gaming",
  status: "DRAFT",
  wording: "pending-ben",
  review: { educator: "pending", safeguarding: "pending" },
  reviewQuestions: {
    educator: "Can a family explain who can join a chat and which purchases need permission, even without an Epic account?",
    safeguarding: "Does the invitation exercise leave room to ask for help without blame, including after accepting an invitation?",
  },
  // Use the existing page in full for urgent help and reporting. No incident script here.
  references: { emergency: "/emergency", reporting: "/emergency#who-to-contact" },
  title: "Consoles and gaming",
  lead: "Choose one game together. Agree who can join the chat, when to ask before spending and how to ask for help.",
  forWhom: "A parent or carer and a child who is starting a new game or returning to a favourite.",
  steps: [
    {
      id: "player-profile", phase: "before", pillar: "setup", minutes: 10,
      title: "Find the profile your child plays on",
      why: "You want to check the settings your child will actually use on a shared console.",
      steps: [
        "Ask your child to show you which profile they choose and which game they want to play.",
        "Find the parental controls for that profile. Look together at the age limits and who can change them.",
        "Open the game’s own settings too. Pick one setting each and explain what you think it does.",
      ],
      sources: [
        "content/sources/01/SRC-01-NSPCC-CONTROLS.json",
        "source needed: Profile selection, age limits and control permissions for each console and game.",
      ],
    }, {
      id: "chat", phase: "day-one", pillar: "setup", minutes: 10,
      title: "Who can hear us and who can write to us?",
      why: "You might want to talk to two friends while playing a match with other people.",
      steps: [
        "Check voice chat, text chat and friend requests in the game and in the console’s party settings where available.",
        "If you already manage an Epic account with a parental controls PIN, check each permission in turn.",
        "Epic has separate controls for voice chat, friend requests and real-money payments.",
        "Choose who you both want to hear from. If you choose friends only, look together at who is on that list. Leave chat off if you’re unsure.",
      ],
      sources: [
        controls,
        "source needed: Text and party chat options, friends lists and how to switch chat off on each system.",
      ],
    }, {
      id: "spending", phase: "day-one", pillar: "setup", minutes: 10,
      title: "Try a pretend purchase",
      why: "A new outfit for a character might cost coins you already have or money from the family budget.",
      steps: [
        "Imagine the outfit costs more coins than you have. Ask what you would need to buy, what that would cost in pounds and who would agree to it. Keep this on paper.",
        "Agree a rule for both coins and money. Try “Ask a grown-up before spending coins or buying more.”",
        "Check the spending controls in the console shop and the game against your rule.",
        "Epic payment approval does not cover payments through another platform or purchases made with in-game currency.",
      ],
      sources: [
        controls, "content/sources/17/src-epic-payment-scope.json",
        "source needed: Console shop approvals, coin top-ups and the family spending exercise.",
      ],
    }, {
      id: "invitation", phase: "day-one", pillar: "spot", minutes: 5,
      title: "Practise an invitation from a stranger",
      why: "A friendly teammate can still be someone you only know through the game.",
      steps: [
        "Make up a message together. “Great match! Add me and come to a private chat on another app.”",
        "Ask what they could do without replying. Practise leaving the invite unanswered and keeping personal details private.",
        "Try saying “Can we look at this together?” Ask who else they could go to if you’re busy.",
        "Tell them “Even if you’ve already said yes, you can come to me. I’ll listen.”",
      ],
      sources: [
        conversation, "content/sources/01/SRC-01-CHILDLINE-ASK.json",
        "source needed: Unfamiliar players, private invitations, moving apps and personal details in games.",
      ],
    }, {
      id: "play-together", phase: "first-weeks", pillar: "grow", minutes: 15,
      title: "Let your child teach you one round",
      why: "This is a chance to see what they enjoy and where your agreement is hard to follow.",
      steps: [
        "Let them choose a game and give you a turn. Ask what makes a good teammate.",
        "Ask whether a chat invitation or something for sale has surprised them. Listen before suggesting a change.",
        "Pick one thing for the adults to practise too, like asking before spending the shared coins.",
      ],
      sources: [conversation, routine, "source needed: Co-play and the shared currency example."],
    }, {
      id: "check-back", phase: "later", pillar: "grow", minutes: 10,
      title: "Revisit the agreement after a month",
      why: "The game your child plays most now might be different from the one you started with.",
      steps: [
        "Ask what they would keep and what they would change about playing together.",
        "For the game they play most, take turns explaining who can join a chat and when you would ask before spending.",
        "If your answers differ, go through that choice together again. Agree when you’ll next check in.",
      ],
      sources: [conversation, routine],
    },
  ] satisfies (ProgrammeStep & { sources: string[] })[],
};
