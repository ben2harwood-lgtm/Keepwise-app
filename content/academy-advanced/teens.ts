/**
 * KW-ADVLIB advanced track: a parent and a teenager doing it together. Draft wording, claims pending Ben
 * (CLM-1605, CLM-1610 to CLM-1615). Every case is made up. Nothing here asks a parent to watch a teenager's
 * phone, messages or location: each family action is agreed together.
 */
import { hmm, no, ok } from "../../components/course/types";
import type { AdvancedTrack } from "../../lib/academy/advanced";

export const TEENS: AdvancedTrack = {
  id: "teens",
  name: "Teens, together",
  who: "A parent and a teenager",
  how: "A parent and a teenager do each session side by side. The teenager reads, the parent asks. About 10 minutes each.",
  claim: "CLM-1605",
  route: "hard-cases",
  sessions: [{
    id: "group-chat-screenshots", title: "Screenshots in the group chat", minutes: 10, claim: "CLM-1610",
    summary: "A screenshot can travel far beyond the chat it came from. Ask before you share someone else’s words or picture.",
    scenario: [
      "In a made-up class group chat, someone posts a screenshot of a private message a classmate sent them. People start reacting.",
      "Nobody asked the classmate. Once it is shared, nobody in the chat can take it back.",
    ],
    choice: { title: "What do you do?", lead: "A friend asks you to forward the screenshot to another chat.", options: [
      hmm("Forward it, everyone has seen it already", "More chats means more people, and the classmate still hasn’t agreed. Think about how it would feel if it were your message."),
      ok("Don’t forward it, and say so if you feel able to", "Yes. Not passing it on is the step that is always in your hands. A short “I’m not sharing that” can help others stop too."),
      ok("Message the classmate privately to check they’re OK", "Yes. A quiet message can matter a lot to the person in the screenshot."),
    ] },
    action: { title: "Agree a screenshot rule", steps: [
      "Talk about a time a screenshot was shared that someone didn’t want shared. No names needed.",
      "Agree one family rule for sharing other people’s messages and pictures, for parents too.",
      "Write the rule down somewhere you’ll both see it.",
    ] },
    talk: ["Is there anything you’d be upset to see screenshotted?", "What makes it hard to say no in a group chat?"],
  }, {
    id: "asking-before-posting", title: "Asking before you post", minutes: 10, claim: "CLM-1611",
    summary: "A photo with other people in it belongs to them too. Asking first works both ways in a family.",
    scenario: [
      "After a made-up party, a teenager wants to post a group photo. One friend in it looks half asleep.",
      "At the same time, a parent has just posted a photo of the teenager from when they were small.",
    ],
    choice: { title: "Before posting", lead: "What is the fairest thing to do with the party photo?", options: [
      ok("Ask the people in it, or crop out anyone who says no", "Yes. Asking first lets everyone choose how they show up online."),
      hmm("Post it now and take it down if someone complains", "It may already have been saved or shared by then. Asking first is quicker in the end."),
      ok("Send it just to the people who were there", "Yes. A smaller audience is a fair choice when not everyone has agreed."),
    ] },
    action: { title: "Swap the ask", steps: [
      "Parent: show the teenager the last three photos of them you shared, and ask if they’re happy with each.",
      "Teenager: say which ones, if any, you’d like taken down or kept to family.",
      "Agree that from now on you both ask before posting a photo of the other.",
    ] },
    talk: ["Which photos of you would you rather keep private?", "How would you like to be asked?"],
  }, {
    id: "who-sees-where-you-are", title: "Who sees where you are", minutes: 10, claim: "CLM-1612",
    summary: "Some apps can show your location to friends. Choose together who sees it, and when it is switched off.",
    scenario: [
      "In a made-up story, a teenager finds that an app has been showing their location on a map to everyone on their friends list, including people they hardly know.",
      "Their location showed where they live and the route they walk to school.",
    ],
    choice: { title: "What would you change?", lead: "The teenager wants to keep using the app.", options: [
      ok("Turn location sharing off in that app, or limit it to a few close friends", "Yes. Choosing who sees your location is the teenager’s choice to make, and it can be changed back."),
      hmm("Leave it, only friends can see it", "A friends list can include people you’ve never met. Look at who is actually on it."),
      ok("Ask a parent to go through the app’s settings with you", "Yes. Two people looking is quicker, and the teenager stays in charge of the choice."),
    ] },
    action: { title: "Check location together", steps: [
      "Teenager: open each app you use that has a map and show the parent who can see your location.",
      "Change anything that shows more than you want, with the teenager deciding.",
      "Agree how either of you can bring it up if something changes.",
    ] },
    talk: ["Who would you be happy to share your location with?", "Is there anyone you’d want to stop seeing it?"],
  }, {
    id: "ai-and-homework", title: "AI and homework", minutes: 10, claim: "CLM-1613",
    summary: "Chatbots can help you understand homework, but schools have their own rules, and the answers can be wrong.",
    scenario: [
      "In a made-up story, a teenager has an essay due tomorrow. A chatbot writes a full answer in seconds, with quotes and dates.",
      "One quote is from a book the class hasn’t read. The teenager isn’t sure it is real.",
    ],
    choice: { title: "What do you do with the answer?", lead: "The essay is due tomorrow morning.", options: [
      hmm("Hand it in as it is, it looks good", "It may break the school’s rules, and the quote may be made up. Chatbots can sound sure and still be wrong."),
      ok("Check what the school allows, then use the chatbot to explain, not to write", "Yes. Asking it to explain an idea or test you keeps the work yours."),
      ok("Look up the quote in the book or ask the teacher", "Yes. Checking it in the book shows whether the quote is real."),
    ] },
    action: { title: "Find the school’s rule", steps: [
      "Look together for what the school says about AI tools in homework, or plan to ask a teacher.",
      "Teenager: show the parent one way you use a chatbot that helps you learn.",
      "Agree what you’ll do when you’re not sure if a use is allowed.",
    ] },
    talk: ["When does a chatbot help you learn, and when does it do it for you?", "Have you seen it get something wrong?"],
  }, {
    id: "friends-made-online", title: "Friends made online", minutes: 10, claim: "CLM-1614",
    summary: "Friends you meet in games and apps can be real friends. Keep personal details back until you know who they are.",
    scenario: [
      "In a made-up story, a teenager has played a game with someone for weeks. They are friendly and funny.",
      "Now they ask which school the teenager goes to, and suggest moving to a different app to chat.",
    ],
    choice: { title: "What do you say?", lead: "The online friend asks: “Which school are you at? Add me on another app, it’s easier.”", options: [
      no("Tell them the school and add them on the other app", "A school name helps someone find you offline, and a move to another app is a request to notice."),
      ok("Keep the school to yourself and keep chatting where you are", "Yes. You can stay friendly and still keep personal details back."),
      ok("Tell a parent or another adult you trust what was asked", "Yes. Talking it through is not getting anyone in trouble. It helps you decide."),
    ] },
    action: { title: "Agree what stays private", steps: [
      "Together, list the details you keep back from people you only know online: school, address, where you’ll be.",
      "Teenager: say who you’d tell if something online felt off.",
      "Parent: say how you’ll react calmly if they do tell you.",
    ] },
    talk: ["How can you tell when an online friend is who they say they are?", "What would make it easier to tell a parent?"],
  }, {
    id: "spending-in-apps", title: "Spending in apps and games", minutes: 10, claim: "CLM-1615",
    summary: "Games and apps are built to make spending quick. Agree a spending plan before the next offer appears.",
    scenario: [
      "In a made-up game, a teenager sees an offer for a bundle of coins that ends in ten minutes.",
      "The coins don’t show what they cost in pounds, and the card saved on the phone belongs to a parent.",
    ],
    choice: { title: "The offer is ending", lead: "What is the best next step?", options: [
      hmm("Buy it quickly before it ends", "A countdown is there to hurry you. The same kind of offer usually comes back."),
      ok("Work out what it costs in pounds and check the family spending plan", "Yes. Turning coins back into money makes the choice clearer."),
      ok("Ask the parent whose card it is", "Yes. Using someone else’s card always needs their OK first."),
    ] },
    action: { title: "Make a spending plan", steps: [
      "Agree a monthly amount, if any, the teenager can spend in apps and games.",
      "Agree whose card or gift card is used and who says yes to a purchase.",
      "Agree what happens if something is bought by mistake.",
    ] },
    talk: ["Which offers are hardest to say no to?", "What would you spend your own money on?"],
  }],
};
