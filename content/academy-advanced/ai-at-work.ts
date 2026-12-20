/**
 * KW-ADVLIB advanced track: grown-ups using chatbots at work. Draft wording, claims pending Ben
 * (CLM-1606, CLM-1620 to CLM-1625). Every case is made up. It never claims anyone can spot a fake by ear or eye:
 * the habit taught is checking on a route you already trust.
 */
import { hmm, no, ok } from "../../components/course/types";
import type { AdvancedTrack } from "../../lib/academy/advanced";

export const AI_AT_WORK: AdvancedTrack = {
  id: "ai-at-work",
  name: "AI at work",
  who: "Grown-ups who use chatbots at work",
  how: "On your own or with another adult. Each session ends with something to bring home. About 10 to 15 minutes each.",
  claim: "CLM-1606",
  route: "alongside",
  sessions: [{
    id: "what-not-to-paste", title: "What not to paste", minutes: 10, claim: "CLM-1620",
    summary: "What you paste into a chatbot may be kept or used by the company that runs it. Follow your employer’s rules first.",
    scenario: [
      "In a made-up office, a colleague is in a hurry. They paste a customer complaint, with the customer’s name, address and account number, into a free chatbot to draft a reply.",
      "Nobody has checked what the workplace allows, or what happens to the text afterwards.",
    ],
    choice: { title: "Before you paste", lead: "You need help drafting a similar reply. What do you do?", options: [
      hmm("Paste it all in, it’s quicker", "Customer details may then sit with a company your employer hasn’t agreed to. Check the rules first."),
      ok("Check your employer’s rules on AI tools, and use only the tool they allow", "Yes. Your workplace decides which tools can see its information."),
      ok("Take out names, numbers and anything private before asking for help", "Yes. You can usually get help with the wording without the personal details."),
    ] },
    action: { title: "Share the paste rule at home", steps: [
      "Find your workplace’s rules on AI tools, or note who to ask.",
      "At home, explain the rule to someone else in the family in one sentence.",
      "Agree a household version: no passwords, bank details or other people’s private information in a chatbot.",
    ] },
    talk: ["What do you paste into chatbots without thinking?", "Who at work would you ask about the rules?"],
  }, {
    id: "check-the-output", title: "Check the output", minutes: 10, claim: "CLM-1621",
    summary: "Chatbots can write confident answers that are wrong, including made-up sources. Check before you rely on it.",
    scenario: [
      "In a made-up story, a chatbot writes a summary for a report. It looks polished and lists three sources.",
      "When you search for one of the sources, you can’t find it anywhere.",
    ],
    choice: { title: "The report is due", lead: "What do you do with the summary?", options: [
      hmm("Use it, the other two sources are probably fine", "If one source was made up, the others need checking too."),
      ok("Open each source yourself and check it says what the summary says", "Yes. A source can exist and still not back the claim."),
      ok("Tell your manager which parts you couldn’t check", "Yes. Saying what is unchecked is honest and lets others decide."),
    ] },
    action: { title: "Try a check together", steps: [
      "Ask a chatbot a question you already know the answer to, with someone else in the family.",
      "Look at whether it got it right and whether its sources exist.",
      "Agree one thing you will always check before relying on a chatbot answer.",
    ] },
    talk: ["When has a chatbot sounded sure and been wrong?", "What would you never rely on it for?"],
  }, {
    id: "the-voice-on-the-phone", title: "The boss’s voice on the phone", minutes: 10, claim: "CLM-1622",
    summary: "A voice can be faked. If a call asks for money or secrets, hang up and call back on a number you already have.",
    scenario: [
      "In a made-up story, someone in finance gets a call that sounds just like the managing director. The voice says a supplier must be paid today and asks them to keep it quiet.",
      "The call comes from a number they don’t recognise.",
    ],
    choice: { title: "The voice is pushing", lead: "What is the right move?", options: [
      no("Pay it, it sounds exactly like them", "Sounding right is not enough. Voices can be copied, and urgency plus secrecy is a reason to stop."),
      ok("Hang up and call the director back on a number you already had", "Yes. Calling back on a number you already had is the check, whoever the caller sounds like."),
      ok("Follow the company’s payment process, even if told to skip it", "Yes. A real request can wait for the usual checks."),
    ] },
    action: { title: "Agree a family callback rule", steps: [
      "Tell the family about the callback rule: hang up and call back on a number you already have.",
      "Check everyone has each other’s numbers saved.",
      "Agree that nobody in the family will ever be cross about being called back.",
    ] },
    talk: ["Who at work could ask you to pay or share something?", "Which numbers do you already have for them?"],
  }, {
    id: "payment-details-change", title: "New bank details by email", minutes: 10, claim: "CLM-1623",
    summary: "An email asking to change where money goes can be a trick. Check by phone on a number from your own records.",
    scenario: [
      "In a made-up story, an email from a regular supplier says their bank details have changed and the next invoice should be paid to a new account.",
      "The email looks normal and quotes a real invoice number.",
    ],
    choice: { title: "Before you pay", lead: "What do you do with the new bank details?", options: [
      no("Update the details and pay, it quotes a real invoice", "Someone with access to an inbox can see real invoices. That doesn’t prove who sent it."),
      ok("Call the supplier on a number from your own records, not from the email", "Yes. A number you already had is one the email can’t change."),
      hmm("Reply to the email to ask if it’s genuine", "A reply goes back to whoever sent it. Use a different route to check."),
    ] },
    action: { title: "Use it at home too", steps: [
      "Talk about the household bills you pay by bank transfer, such as a builder or a landlord.",
      "Agree that any change of bank details gets a phone check on a number you already had.",
      "Save those numbers now, before anyone asks.",
    ] },
    talk: ["Which payments at home could someone try to redirect?", "Where would you find a number you already had?"],
  }, {
    id: "your-own-details", title: "Your own details in chatbots", minutes: 10, claim: "CLM-1624",
    summary: "Your own health, money and family details are worth keeping back from chatbots unless you’re sure where they go.",
    scenario: [
      "In a made-up story, someone uses a chatbot at work and at home. They ask it to sort out a letter about a family member’s health and their bank account.",
      "They paste in the full letter, with names, dates of birth and the account number.",
    ],
    choice: { title: "Before you ask", lead: "How could they get help with the letter?", options: [
      hmm("Paste the full letter, it’s their own information", "It is, and it also includes a family member’s details. Once shared, it may be kept."),
      ok("Leave out names, dates of birth and numbers, and ask about the wording", "Yes. The help usually works just as well without the private details."),
      ok("Read the chatbot’s settings on keeping your conversations before using it", "Yes. Knowing what is kept helps you decide what to share."),
    ] },
    action: { title: "Agree what stays out", steps: [
      "Together, list what the family keeps out of chatbots: passwords, bank details, health details and other people’s information.",
      "Look at the settings of a chatbot someone in the family uses, and talk about what they say.",
      "Agree who to ask if you’re unsure.",
    ] },
    talk: ["What would you never type into a chatbot?", "Who else’s details do you hold?"],
  }, {
    id: "bring-it-home", title: "Bring it home", minutes: 15, claim: "CLM-1625",
    summary: "The habits from work help at home: keep private details back, check what it says, and call back before you pay.",
    scenario: [
      "In a made-up story, a parent who uses chatbots at work realises their teenager and their own parent use them too, in different ways.",
      "Nobody in the family has talked about it.",
    ],
    choice: { title: "Starting the conversation", lead: "What is a good way to start?", options: [
      ok("Ask each person how they use chatbots, and share how you do", "Yes. Starting with your own use makes it a conversation, not a lecture."),
      hmm("Make a rule and announce it", "Rules agreed together tend to last longer than rules handed down."),
      ok("Try one of the checks from this track together", "Yes. Doing a check together shows how it works."),
    ] },
    action: { title: "Hold a family chat", steps: [
      "Ask everyone how they use chatbots, and listen first.",
      "Share the three habits: keep private details back, check what it says, call back before you pay.",
      "Agree one household rule together and write it down.",
    ] },
    talk: ["What do you find chatbots useful for?", "Which habit is hardest to keep?"],
  }],
};
