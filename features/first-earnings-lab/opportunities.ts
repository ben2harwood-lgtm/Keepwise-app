import type { Node } from "../academy/sim/logic/graph.mjs";
import { createSimulationPlayer } from "../academy/sim/logic/player";

type Opportunity = {
  id: string;
  title: string;
  proposal: string;
  change: string;
  route: string;
  ask: string;
  observed: string;
  nextStep: string;
  reasonToPause: string;
  knowsEnoughToContinue: boolean;
};

export const opportunities = [
  {
    id: "weekend-job", title: "Weekend job at a community workshop",
    proposal: "A community workshop lists a weekend helper job in a local noticeboard. The tasks are clear and the offer asks applicants to arrange an interview.",
    change: "The listing offers a contact name. There is also a workshop directory you already know how to reach.",
    route: "Use the workshop's own directory contact",
    ask: "Is this role open, who runs the interviews, and where are the hours and duties written down?",
    observed: "In this story, the official workshop contact confirms the role, interview route and published duties.",
    nextStep: "Review the written role with a trusted adult or decide whether you want to learn more.",
    reasonToPause: "The noticeboard post alone cannot show who placed the advert.",
    knowsEnoughToContinue: true,
  },
  {
    id: "training-fee", title: "Event job with a training fee",
    proposal: "A message about a one-day event job looks like it comes from a familiar venue. The sender says interviews aren't needed.",
    change: "A later message asks for an upfront fee for training and promises to return it after the first shift.",
    route: "Use the venue hire office’s number from its official directory",
    ask: "Does this vacancy exist, and is the person messaging part of your recruitment team?",
    observed: "The venue office in the story says the advertised role does not exist.",
    nextStep: "Decline the request for a fee and ask a trusted adult to help decide whether to flag the advert.",
    reasonToPause: "An upfront fee is a warning sign and the message offers no independent evidence that the vacancy exists.",
    knowsEnoughToContinue: false,
  },
  {
    id: "money-forwarding", title: "Remote gig with a payment forwarding request",
    proposal: "A remote gig advert asks for a few hours a week sorting orders. The message gives a short list of duties.",
    change: "The sender later asks the worker to receive someone else's money in their personal account and send it on.",
    route: "Find the company’s official switchboard separately",
    ask: "Can you confirm whether the gig and its published duties exist?",
    observed: "The story’s company contact cannot confirm that the sender represents them. The forwarding request is still visible.",
    nextStep: "Decline to receive or forward money. Ask a trusted adult to talk through the request.",
    reasonToPause: "A job can be a pretext to get someone to move money through a personal account.",
    knowsEnoughToContinue: false,
  },
  {
    id: "account-lending", title: "Design gig with a request to borrow an account",
    proposal: "A profile asks a beginner designer to make a small set of craft cards. The original design brief seems plausible.",
    change: "The contact says the gig needs temporary use of the designer's bank account to receive a client's payment.",
    route: "Find the commissioning organisation’s usual contact independently",
    ask: "Did your team issue this brief, and who is responsible for commissioning it?",
    observed: "The organisation in the story confirms a design brief exists. It has no record of the contact's account request.",
    nextStep: "Decline to lend the account or share access. Discuss the changed request with a trusted adult.",
    reasonToPause: "Confirmation that a brief exists does not authorise someone to use the designer's account.",
    knowsEnoughToContinue: false,
  },
  {
    id: "marketplace-change", title: "Marketplace buyer changes the payment route",
    proposal: "A marketplace buyer agrees to buy a fictional craft bundle through the site's usual checkout.",
    change: "The buyer then asks the seller to use a new payment link and says the order cannot finish through the marketplace.",
    route: "Open the marketplace's order page from your usual bookmark",
    ask: "Does the order appear in the marketplace, and is the proposed payment change shown there?",
    observed: "The usual order page has no matching payment change. The new link came only from the message.",
    nextStep: "Keep the order on hold. Decline the new link and ask marketplace support through the order page if needed.",
    reasonToPause: "The proposed payment change only came from the sender asking you to use it.",
    knowsEnoughToContinue: false,
  },
  {
    id: "poster-gig", title: "Poster gig with details still missing",
    proposal: "An arts group shares a short note about a possible poster commission. It names a purpose and a contact.",
    change: "The contact says the group is still discussing the project. There is no written brief yet.",
    route: "Ask the group’s organiser through their existing public listing",
    ask: "Who is commissioning the work, and when will the scope and terms be available?",
    observed: "The story’s organiser confirms discussions are taking place. A brief and an agreed budget are still missing.",
    nextStep: "Leave the decision open until the group can supply written terms.",
    reasonToPause: "An incomplete offer leaves questions to resolve. Missing details on their own do not establish fraud.",
    knowsEnoughToContinue: false,
  },
] as const satisfies readonly Opportunity[];

export function makeOpportunityPlayer(opportunity: Opportunity) {
  const nodes = [
    {
      id: "offer", prompt: opportunity.proposal, outcome: null, feedback: null, assetIds: [],
      choices: [
        { id: "look", text: "Read the next message before deciding", nextNodeId: "change",
          feedback: "Keep the proposed work separate from any later request to pay, share access or move money." },
        { id: "pause", text: "Pause and ask a trusted adult to read it with you", nextNodeId: "help",
          feedback: "You can get another view before replying to an offer." },
      ],
    },
    {
      id: "change", prompt: opportunity.change, outcome: null, feedback: null, assetIds: [],
      choices: [
        { id: "independent", text: opportunity.route, nextNodeId: "checked",
          feedback: `An independent route gives you another place to ask. ${opportunity.ask}` },
        { id: "sender", text: "Use only the contact or link supplied in the message", nextNodeId: "unknown",
          feedback: "The same message supplies the claim and controls the answer. That leaves the key question open." },
        { id: "decline", text: "Decline or put the offer on hold", nextNodeId: "declined",
          feedback: "You can stop here without paying, giving details or explaining your decision." },
        { id: "help", text: "Ask a trusted adult to help with the next check", nextNodeId: "help",
          feedback: "You can ask someone to help find the separate contact without replying to the message." },
      ],
    },
    { id: "checked", prompt: opportunity.observed, choices: [], assetIds: [],
      outcome: opportunity.knowsEnoughToContinue ? "completed" : "inconclusive", feedback: opportunity.nextStep },
    { id: "unknown", prompt: "The offer is still unresolved.", choices: [], assetIds: [],
      outcome: "inconclusive", feedback: opportunity.reasonToPause },
    { id: "declined", prompt: "You leave the offer on hold.", choices: [], assetIds: [],
      outcome: "completed", feedback: "Try this reply. “I’m going to leave this here. I won’t use the new arrangement.”" },
    { id: "help", prompt: "You choose to talk it through.", choices: [], assetIds: [],
      outcome: "completed", feedback: "Try asking a trusted adult. “Can you help me find a separate contact and work out what I still need to ask?”" },
  ] satisfies Node[];
  const player = createSimulationPlayer({
    startNodeId: "offer", nodes, exitNodeIds: ["checked", "unknown", "declined", "help"], maxDepth: 2,
  });
  if (!player.ok) throw new Error(player.errors.join("; "));
  return player;
}
