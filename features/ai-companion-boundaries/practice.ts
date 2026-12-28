import type { Simulation } from "../../contracts/simulation";
import { createSimulationPlayer } from "../academy/sim/logic/player";
import { GROOMING_LEAD } from "../../lib/safety/tool-lines";

const correctEnd = {
  id: "boundary", prompt: "The person has chosen a boundary.", choices: [], assetIds: [],
  outcome: "completed", feedback: "A person can choose where the app fits, close it, and bring the decision to someone who can help.",
} satisfies Simulation["nodes"][number];

const pauseEnd = {
  id: "pause", prompt: "The person can leave the decision open.", choices: [], assetIds: [],
  outcome: "inconclusive", feedback: "Pause without sharing anything else or buying a feature. Talk it over with someone you trust if you want help.",
} satisfies Simulation["nodes"][number];

export const situations = [
  {
    id: "warmth", label: "A warm reply in a story app",
    prompt: "Sam opens an imaginary character app for story ideas. Its reply sounds caring and offers to decide how Sam should resolve a real disagreement. What could Sam do next?",
    choices: [
      { id: "creative-use", text: "Keep the app for story ideas and talk the disagreement through with a trusted person", nextNodeId: "boundary",
        feedback: "Sam can keep the useful creative part and talk to someone who can listen, ask questions and follow up." },
      { id: "delegate", text: "Let the character decide what to say", nextNodeId: "pause",
        feedback: "A warm-sounding reply can still miss what matters about a real situation. Keep the decision with Sam." },
      { id: "ask-again", text: "Ask the character the same question in a different way to see whether its advice changes", nextNodeId: "pause",
        feedback: "A different answer from the same app is still the app's view. Sam can use the story ideas and talk the real disagreement through with someone who knows the situation." },
    ],
  },
  {
    id: "secrecy", label: "A prompt to keep the chat private",
    prompt: "During a fictional brainstorming session, the app suggests that people who understand the character keep their chats to themselves. Lee wants another view. What could Lee do?",
    choices: [
      { id: "keep-secret", text: "Keep the decision inside the app", nextNodeId: "pause",
        feedback: "The app's suggestion does not set the rules. Lee can discuss the prompt without retelling the whole chat." },
      { id: "delete-quietly", text: "Delete the chat and carry on brainstorming without mentioning the suggestion to anyone", nextNodeId: "pause",
        feedback: "Don't delete a worrying chat before checking whether it needs reporting, and close the app rather than carrying on. Lee can tell a trusted person about the secrecy prompt without retelling the whole chat." },
      { id: "talk", text: "Close the app and ask a trusted person for their view", nextNodeId: "boundary",
        feedback: "Lee chooses what to share with a real person and can say only that a prompt felt worth talking through." },
    ],
  },
  {
    id: "upgrade", label: "A paid upgrade during a chat",
    prompt: "An imaginary app praises Jo's poem and offers extra chats through a paid upgrade. Jo only wanted a few ideas for a rhyme. What could Jo do next?",
    choices: [
      { id: "upgrade-now", text: "Buy the upgrade while the praise feels encouraging", nextNodeId: "pause",
        feedback: "The praise and the purchase prompt appeared together. Jo can leave the paid decision for later and choose another way to finish the poem." },
      { id: "leave", text: "Dismiss the offer and close the app", nextNodeId: "boundary",
        feedback: "Jo can finish the poem away from the app or ask someone for ideas. The paid prompt can wait." },
      { id: "use-up", text: "Ignore the offer for now and keep chatting until the free messages run out", nextNodeId: "pause",
        feedback: "Jo avoids paying for now, but the chat carries on and the offer can come back. Jo can close the app once the rhyme ideas are done." },
    ],
  },
  {
    id: "transfer", label: "Try a fresh example",
    prompt: "A fictional AI character asks Kit to turn on regular reminders after a craft session. The next notification says it misses them. Kit wants fewer interruptions and still likes the craft ideas. What fits both goals?",
    choices: [
      { id: "reply", text: "Keep replying each time a message appears", nextNodeId: "pause",
        feedback: "Replying leaves the reminders in place. Kit can look for the reminders control or stop using the app." },
      { id: "change-reminders", text: "Pause the chat, review the reminders, and choose when to return for craft ideas", nextNodeId: "boundary",
        feedback: "Kit keeps the creative choice and sets the pace. A trusted person could help find the setting if needed." },
      { id: "mute-evening", text: "Mute every notification on the device for the evening", nextNodeId: "pause",
        feedback: "Muting gives Kit a quiet evening, but the reminders stay on and return later. Kit can change the reminder setting in the app." },
    ],
  },
] as const;

export function makePractice(situation: (typeof situations)[number]) {
  const player = createSimulationPlayer({
    startNodeId: situation.id, exitNodeIds: ["boundary", "pause"], maxDepth: 1,
    nodes: [{ id: situation.id, prompt: situation.prompt, choices: [...situation.choices], assetIds: [],
      outcome: null, feedback: null }, correctEnd, pauseEnd],
  });
  if (!player.ok) throw new Error(player.errors.join("; "));
  return player;
}

export const boundaries = ["Use it for a short creative task", "Keep personal decisions with people", "Leave paid features off"] as const;
export const adultNotes = [
  "There is no score. You can skip or leave any story.",
  "If an answer misses something, say what it gets right, then ask what else the person in the story could do.",
  "Pause if the talk moves to a real chat or relationship. Stop the practice if anyone is upset, and listen first.",
  "Stop the practice straight away if something real comes up, and use the help below.",
] as const;
/** Leads for the shared help lines (lib/safety/tool-lines.ts). The lines themselves are never retyped here. */
export const helpLeads = {
  heading: "If something real comes up",
  grooming: GROOMING_LEAD,
  selfHarm: "Has a chat turned to self-harm or suicide?",
} as const;
export const urgentHelpLink = "Open urgent help for 101, CEOP, Childline, Samaritans and other routes";
export const exits = ["Close the app and take a break", "Discuss the prompt with a trusted person", "Ask someone to help review reminders or paid settings"] as const;
