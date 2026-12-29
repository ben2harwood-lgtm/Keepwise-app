import { help } from "./hints";
import { fine, hmm, ok, type Route } from "./types";

export const PRACTICE = "Fictional practice. No call or message is sent.";

// A standalone shared challenge. Keep the full sessions and their progress separate.
export const SAMPLE: Pick<Route, "name" | "how" | "steps"> = {
  name: "Short practice round",
  how: "Both of you decide privately before each choice. Adult, read without hints. Young player, choose first. You can read silently and point.",
  steps: [
    {
      kind: "choice",
      ...help.voucher,
      title: "What would you do first?",
      message: {
        from: "Pat from your team (new number)",
        text: "I’m buying our team shirts. Can you send a photo of the gift card code so I can pay before the shop shuts?",
      },
      options: [
        {
          label: "Send Pat the photo now",
          outcome: "retry",
          feedback: "Someone could spend the gift card even if you still have it. In this practice, try another choice.",
          repair: "Already sent a real gift card code or photo? Tell a trusted adult now and use the gift card steps in Help now.",
        },
        ok("Check with Pat another way", "You still have the code. How could you reach Pat?"),
        hmm("Ask for a voice note", "A voice might sound like Pat’s. What else would help?"),
      ],
    },
    {
      kind: "contacts",
      ...help.contact,
      title: "Which number would you try?",
      lead: "Point to one entry in the pretend phone.",
      known: "Before today, your phone already had Pat at 07700 900501. The message came from 07700 900502.",
      contacts: [
        ok("Pat · 07700 900501", "Pat answers. “I’ve already paid for the shirts. I didn’t send that message.”"),
        {
          label: "Pat · 07700 900502",
          outcome: "retry",
          feedback: "You can’t tell who would answer that number. Which number did you have before today?",
        },
        hmm("A teammate who also got a message", "A teammate might help, but you can check directly with Pat. Which number did you have before today?"),
      ],
    },
    {
      kind: "choice",
      ...help.ordinary,
      title: "What about this one?",
      message: { from: "Pat in the usual team chat", text: "For next season, would you like stripes or plain shirts?" },
      options: [
        fine("Ask Pat to ring first", "That works. You can reply, wait or check separately. What would you be giving away by answering?"),
        ok("Reply with my favourite design", "This time Pat only asks which shirt you like."),
        fine("Wait until team practice to choose", "That works. You can wait or choose a shirt now. What was different about the gift card?"),
      ],
    },
    {
      kind: "end",
      title: "Compare your reasons",
      body: [
        "Young player, point to the words that mattered to you. Adult, take your turn. What changed between the two requests?",
        "You can keep your reasons private.",
        "Already sent a gift card code? Tell a trusted adult now. Contact the shop or service that sold the gift card straight away, and the card brand if it’s different. Ask whether the card can be stopped. Keep the card and receipt. Don’t save or forward private pictures or videos. If you lost money, contact your bank or payment provider immediately, or as soon as you can do that without risk if someone who watches your accounts frightens you, and report the fraud.",
      ],
    },
  ],
};
