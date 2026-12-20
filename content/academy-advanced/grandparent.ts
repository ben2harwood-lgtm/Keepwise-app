/**
 * KW-ADVLIB advanced track: grandparents helping with a grandchild's first phone. Draft wording, claims pending Ben
 * (CLM-1607, CLM-1630 to CLM-1635). Every case is made up. The grandchild's parents set the rules; grandparents
 * ask rather than fix, and never look through a grandchild's phone.
 */
import { hmm, no, ok } from "../../components/course/types";
import type { AdvancedTrack } from "../../lib/academy/advanced";

export const GRANDPARENT: AdvancedTrack = {
  id: "grandparent",
  name: "Grandparents and a first phone",
  who: "Grandparents and other relatives",
  how: "For grandparents, on their own or with the grandchild’s parent. About 10 minutes each.",
  claim: "CLM-1607",
  route: "alongside",
  sessions: [{
    id: "new-number-text", title: "“Hi Gran, it’s me on a new number”", minutes: 10, claim: "CLM-1630",
    summary: "A message from a new number saying it’s a grandchild can be a trick. Call back on the number you already have.",
    scenario: [
      "In a made-up story, a grandmother gets a text: “Hi Gran, it’s me, I dropped my phone, this is my new number. Can you help me pay something today?”",
      "It doesn’t say a name. It asks her not to tell Mum.",
    ],
    choice: { title: "What does she do?", lead: "The message asks for money today.", options: [
      no("Reply and send the money, it sounds like them", "A new number, money and secrecy together are the moment to stop."),
      ok("Call the grandchild or their parent on the number she already has", "Yes. A call on a number you already have is the check, and a real grandchild won’t mind."),
      hmm("Ask the sender a question only the grandchild would know", "It might help, but answers can be guessed or found. Calling back is the clearer check."),
    ] },
    action: { title: "Save the numbers", steps: [
      "Check you have saved numbers for each grandchild and their parents.",
      "Agree with the parents that money is never asked for by text, and that you will always call back.",
      "Agree a family code word if you’d find one useful.",
    ] },
    talk: ["Who would you call first?", "What would make you feel rushed?"],
  }, {
    id: "calls-aimed-at-you", title: "Calls and messages aimed at you", minutes: 10, claim: "CLM-1631",
    summary: "Calls saying they are from your bank or a delivery firm can be a trick. Hang up and use a number you trust.",
    scenario: [
      "In a made-up story, a grandfather gets a call saying it’s his bank. There’s a problem, and he needs to move his money to a new account today.",
      "The caller knows his name and the bank he uses.",
    ],
    choice: { title: "On the phone", lead: "What is the right step?", options: [
      no("Do as they say, they know your bank", "Knowing your name and bank doesn’t prove who they are. A bank won’t ask you to move money to keep it."),
      ok("Hang up and call the number on the back of your bank card", "Yes. The number on your own card is one the caller can’t change."),
      ok("Hang up and tell a family member before doing anything", "Yes. Talking it through takes the hurry away."),
    ] },
    action: { title: "Write a callback card", steps: [
      "Write down the numbers you trust: your bank (from your card), your family, your GP.",
      "Keep the card by the phone.",
      "Show the grandchild the card, so they know the rule too.",
    ] },
    talk: ["Which calls or messages worry you most?", "Who could you ring to talk one through?"],
  }, {
    id: "ask-dont-fix", title: "Ask, don’t fix", minutes: 10, claim: "CLM-1632",
    summary: "When a grandchild shows you their phone, ask questions rather than taking it over. Leave the settings to their parents.",
    scenario: [
      "In a made-up story, a grandchild visiting for the weekend shows their grandmother a new game on their first phone.",
      "The grandmother isn’t sure about the game and is tempted to take the phone and change things.",
    ],
    choice: { title: "What does she do?", lead: "She has questions about the game.", options: [
      hmm("Take the phone and change the settings herself", "The settings are the parents’ to choose, and taking the phone can feel like a telling-off."),
      ok("Ask the grandchild to show her how the game works", "Yes. Asking shows interest and the grandchild stays in charge of their own phone."),
      ok("Mention it to the parents later, calmly", "Yes. The parents can decide what, if anything, to change."),
    ] },
    action: { title: "Practise asking", steps: [
      "Pick three questions to ask next time: what do you like about it, who do you play with, what would you do if something felt wrong?",
      "Ask the parents what they’d like you to do if you notice something.",
      "Leave the grandchild’s phone in their hands.",
    ] },
    talk: ["What would you like the grandchild to show you?", "What would you want to tell their parents?"],
  }, {
    id: "photos-of-grandchildren", title: "Photos of the grandchildren", minutes: 10, claim: "CLM-1633",
    summary: "Ask the parents, and the grandchild if they’re old enough, before sharing their photo with anyone beyond the family.",
    scenario: [
      "In a made-up story, a grandfather takes a lovely photo of his granddaughter at her school play. Her school badge is in the picture.",
      "He wants to post it so all his friends can see.",
    ],
    choice: { title: "Before he posts", lead: "What should he do?", options: [
      ok("Ask her parents, and her, before sharing it", "Yes. Asking first respects the family’s own rules."),
      ok("Send it to family only", "Yes. Family who know her are a smaller, chosen audience."),
      hmm("Post it publicly, it’s just a school play", "A school badge can show where she spends her days. Ask first."),
    ] },
    action: { title: "Agree a photo rule", steps: [
      "Ask the parents what they’re happy for you to share, and where.",
      "Look at your last few posts with the grandchildren in, and check who can see them.",
      "Agree to ask the grandchild too as they get older.",
    ] },
    talk: ["Which photos do you most like to share?", "Who usually sees what you post?"],
  }, {
    id: "rules-at-your-house", title: "Rules at your house", minutes: 10, claim: "CLM-1634",
    summary: "Grandchildren cope best when the phone rules at your house match home. Agree them with the parents beforehand.",
    scenario: [
      "In a made-up story, a grandchild staying over says, “Mum lets me keep my phone in my room at night.”",
      "The grandmother isn’t sure that’s true, and doesn’t want an argument.",
    ],
    choice: { title: "At bedtime", lead: "What does she do?", options: [
      hmm("Let it go this once to keep the peace", "One night is fine to talk about, but guessing can lead to mixed messages."),
      ok("Check with the parent, kindly, before bedtime", "Yes. A quick check means everyone hears the same rule."),
      ok("Have agreed the house rules with the parents before the visit", "Yes. Agreeing first saves the bedtime question."),
    ] },
    action: { title: "Agree the visit rules", steps: [
      "Before the next visit, ask the parents about phones at night, screen time and buying in apps.",
      "Write the rules down and keep them by the door or the fridge.",
      "Tell the grandchild the rules are the same as at home.",
    ] },
    talk: ["Which rules would be hardest to keep at your house?", "What would you like the parents to know?"],
  }, {
    id: "buying-in-games", title: "When they ask you to buy something", minutes: 10, claim: "CLM-1635",
    summary: "A grandchild may ask you to pay for something in a game. Check with their parents first, every time.",
    scenario: [
      "In a made-up story, a grandson asks his grandfather to put his card details into a game to buy coins. “It’s only a few pounds,” he says.",
      "The grandfather wants to say yes.",
    ],
    choice: { title: "What does he do?", lead: "The grandson is waiting.", options: [
      hmm("Put his card in, it’s a small amount", "A card saved in a game can be used again. And the parents may have their own spending rules."),
      ok("Check with the parents before paying for anything", "Yes. The parents decide what is bought in games."),
      ok("Offer a different treat that isn’t in the game", "Yes. A treat away from the screen can be just as welcome."),
    ] },
    action: { title: "Agree how gifts work", steps: [
      "Ask the parents how they’d like you to give gifts in games, if at all.",
      "Never save your card in a grandchild’s game or phone.",
      "Tell the grandchild what you agreed, so there are no surprises.",
    ] },
    talk: ["What gifts do you like to give?", "What would you say if asked again?"],
  }],
};
