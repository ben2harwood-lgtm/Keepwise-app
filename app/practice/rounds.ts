import { hmm, ok, type Step } from "../../components/course/types";

// Mark belongs to this taster. The course player only receives its existing steps.
type MarkStep = {
  kind: "mark";
  title: string;
  phrases: [string, string, string];
  clue: 0 | 1 | 2;
  why: string;
};
type Choice = Extract<Step, { kind: "choice" }>;

function choice(...options: Choice["options"]): Choice {
  return { kind: "choice", title: "What would you do?", options };
}

export const rounds: { mark: MarkStep; choice: Choice }[] = [
  {
    mark: {
      kind: "mark", title: "In a game",
      phrases: ["You won a new outfit!", "Grab it before the match starts.", "Sign in through this link."],
      clue: 1, why: "The start of the match puts a time limit on the prize.",
    },
    choice: choice(
      hmm("Use the link to see the outfit.", "The link takes you where the sender wants you to go."),
      ok("Look in the game’s own rewards menu.", "Open the game yourself and leave the link alone.")
    ),
  },
  {
    mark: {
      kind: "mark", title: "A text from a new number",
      phrases: ["Hi, it’s Dad.", "Can you send money for a ticket?", "My train is about to leave!"],
      clue: 2, why: "Thinking about a missed train can make it hard to pause.",
    },
    choice: choice(
      ok("Call Dad on his saved number.", "Use the number you already had for Dad to check who needs help."),
      hmm("Ask the new number how much to send.", "That leaves the same person in charge of the answers.")
    ),
  },
  {
    mark: {
      kind: "mark", title: "In a group chat",
      phrases: ["Everyone’s waiting for you!", "We’re making a team poster.", "Send a photo of Sam."],
      clue: 0, why: "It sounds as if you are holding up the whole group.",
    },
    choice: choice(
      hmm("Send a photo from the team chat.", "Being in a photo is different from agreeing to share it on a poster."),
      ok("Wait and ask Sam about the poster.", "Give Sam a chance to choose whether to be in it.")
    ),
  },
  {
    mark: {
      kind: "mark", title: "A message about a parcel",
      phrases: ["We have your parcel.", "Fill in your address here.", "The van is leaving any moment."],
      clue: 2, why: "The van makes it sound as though there is no time to check.",
    },
    choice: choice(
      hmm("Fill in the form in the message.", "The form would give your address to whoever set it up."),
      ok("Check the order with the adult who placed it.", "Find the order together in the shop’s app without using the message.")
    ),
  },
  {
    mark: {
      kind: "mark", title: "A chat with a friend",
      phrases: ["I’m locked out.", "Quick, before the code runs out!", "Send me the code on your phone."],
      clue: 1, why: "The expiring code gives you a reason to rush.",
    },
    choice: choice(
      ok("Keep the code private and call your friend.", "Leave the chat and use a saved number to check in with your friend."),
      hmm("Read the code out in a voice note.", "A voice note gives away the code just as a text would.")
    ),
  },
];
