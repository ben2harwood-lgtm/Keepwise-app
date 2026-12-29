import { hmm, ok, type Option, type Route, type Step } from "./types";

// Server-side only. These short rehearsals are separate from the child-led cases
// numbered in the decision table. Keep the same order on screen and on paper.
type Opening = {
  model: string;
  lead: string;
  options: Option[];
  alongside: string;
  "hard-cases": string;
};

const retry = (label: string, feedback: string, consequence: Option["consequence"]): Option => ({ label, feedback, consequence, outcome: "retry" });

const openings: Record<number, Opening> = {
  1: {
    model: "A voice note sounds like my cousin. It asks for a photo of my door key. I leave the message alone and ring my cousin on the number I already had. She says she never asked. The photo stays with me.",
    lead: "A message says it’s from our dog walker and asks for the gate code. I haven’t replied. Which number should I use to check?",
    options: [
      { ...retry("The number at the end of the message", "That number came with the message. Which number did we already have for the dog walker?", ["The sender answers again.", "Pause and try another way."]), repair: "Already shared a key photo or gate code? Tell a grown-up you trust now so they can check who can get in." },
      { ...hmm("Look online and ring the first number I find for a dog walker with that name", "A website number can be right, but we don’t know it’s the dog walker’s. Which number did we already have before the message?", ["You find several similar names.", "Try the decision again."]), repair: "Already shared a key photo or gate code? Tell a grown-up you trust now so they can check who can get in." },
      ok("The dog walker’s number in our address book", "We had that number before the message arrived. We can ask about the walk and keep the code private. Shared a key photo or gate code? Tell a grown-up you trust straight away so they can check who can get in.", ["The walker can check the request.", "Explain what made the difference."]),
    ],
    alongside: "Adult, ask once. What would you do if the first person you rang didn’t answer?",
    "hard-cases": "Adult, ask once. How do you know the caller didn’t choose the number you rang?",
  },
  2: {
    model: "A chatbot says our old programme lists a duck first. I open it and see a moth at the top of the list. I write on our poster, “Our programme lists the moth first.”",
    lead: "The chatbot also names the puppet maker. I’ve left a gap on the poster. Where could we check the name?",
    options: [
      ok("Look at the maker’s name on the puppet’s tag", "The tag names the maker. We can use that name and say where we found it.", ["The tag identifies the maker.", "Explain what made the difference."]),
      retry("Ask the same chatbot to repeat the name", "It might repeat the same guess. What came with the puppet itself?", ["The chatbot repeats the guess.", "Pause and try another way."]),
      hmm("Search for the maker’s name online and use the first match", "A search can help, but the first match might be about another maker. What came with the puppet itself?", ["The first result describes a different puppet.", "Try the decision again."]),
    ],
    alongside: "Adult, ask once. Which record could settle the score after the match?",
    "hard-cases": "Adult, ask once. What would you need in writing before relying on that price?",
  },
  3: {
    model: "My draft says every kite gets a ribbon. I read the rules again. They say every handmade kite. I put the word handmade back in.",
    lead: "I’ve found the fair notice. It says each stall gets a chair. Two friends share one stall. What can I promise them?",
    options: [
      ok("One chair for the stall", "The notice counts stalls. We can ask the organiser if there’s a spare chair.", ["The pair plan to share.", "Explain what made the difference."]),
      retry("A chair each", "That counts people. Find the word after “each” on the notice and try again.", ["Two people expect separate chairs.", "Pause and try another way."]),
      hmm("Say it depends and tell them to bring their own chairs", "That’s possible, but the notice already tells us what to promise. What does it count: stalls or people?", ["The team brings extra chairs.", "Try the decision again."]),
    ],
    alongside: "Adult, ask once. How would you explain the guest limit to the rest of the band?",
    "hard-cases": "Adult, ask once. Which part of the terms changes who can pay for the tools?",
  },
  4: {
    model: "I’d like a drawing of a dragon. My sketch has my address on the back. I keep it here and describe a green dragon with spotty wings instead.",
    lead: "We want a picture of a pretend shop. I’ve put away the photo of our street. What could we give the drawing tool?",
    options: [
      ok("A made-up shop with a stripy roof", "The stripes give us a design without telling anyone where we live.", ["The shop stays imaginary.", "Explain what made the difference."]),
      retry("Our street name and house number", "Those details point to our home. What could we invent for the picture?", ["Your address goes to the drawing tool.", "Pause and try another way."]),
      hmm("A drawing of our own street with the house number left off", "Leaving the number off helps, but someone might recognise our street. What could we invent instead?", ["Neighbours could recognise the street.", "Try the decision again."]),
    ],
    alongside: "Adult, ask once. What could you describe without copying the chat?",
    "hard-cases": "Adult, ask once. How could you arrange a swap while keeping the rota at work?",
  },
  5: {
    model: "Our teacher allows AI to suggest story settings. It suggests a cave. I close the tool and write my own opening about a tiny sound in the dark.",
    lead: "I’ve checked the task sheet. It allows AI to suggest colours for a comic. It says nothing about speech bubbles. What shall we do about the words?",
    options: [
      ok("Write our own words and ask the teacher about any extra help", "We can explain our own lines. The teacher can clear up what else is allowed.", ["The bubbles use your own words.", "Explain what made the difference."]),
      retry("Get the tool to fill the bubbles too", "The sheet only mentions colours. Who can tell us what other help is allowed?", ["The tool supplies your dialogue.", "Pause and try another way."]),
      retry("Let the tool fill the bubbles now and tell the teacher what it did afterwards", "It’s honest to tell the teacher, but telling them afterwards doesn’t give us permission. The sheet only mentions colours. Who can say what other help is allowed before we start?", ["The rules are still unclear.", "Pause and try another way."]),
    ],
    alongside: "Adult, ask once. Where would you draw the line between finding a rhyme and writing the verse?",
    "hard-cases": "Adult, ask once. How would you use your test results to show that the whole evaluation is your own work?",
  },
  6: {
    model: "A photo shows a giant snail beside a park bench. I hold off sharing and ask the photographer. She held a toy close to the camera. I label it as a camera trick.",
    lead: "A picture shows our playground full of bubbles. I’ve held it back from the newsletter. What would help us find out how it was made?",
    options: [
      ok("Ask the photographer to show the original picture", "The original shows an empty playground. We can label the bubbles as an edit.", ["The original gives you a comparison.", "Explain what made the difference."]),
      retry("Zoom in to see if the bubbles look real", "Even a tidy edit can look real. Who could show us the picture before any changes?", ["A closer view still leaves doubts.", "Pause and try another way."]),
      hmm("Ask the newsletter readers whether they saw bubbles that day", "Someone who was there might remember the bubbles. That still wouldn’t tell us whether this picture was changed. Who could show us the original?", ["Readers disagree.", "Try the decision again."]),
    ],
    alongside: "Adult, ask once. What would you tell someone who thinks the mural is finished?",
    "hard-cases": "Adult, ask once. What would a buyer need to know about the edit?",
  },
  7: {
    model: "A post says the seed stall is closed. I find the gardener’s first post. It was closed last winter. Today’s update says it’s open, so I leave the old post alone.",
    lead: "A picture of a notice says the puppet show has moved. I’ve paused before passing it on. Where shall we check which show it means?",
    options: [
      retry("Look at when our friend shared the picture", "That tells us when our friend shared it. Where could we find the date of the show itself?", ["The forwarding date hides the original.", "Pause and try another way."]),
      hmm("Look for another post that says the same thing about the puppet show", "Another post may just repeat the same notice. Where could we find the theatre’s own notice and its date?", ["Two posts repeat one notice.", "Try the decision again."]),
      ok("Find the theatre’s original notice and latest update", "The theatre moved last week’s show. We can leave the old notice out of today’s chat.", ["The theatre lists the latest time.", "Explain what made the difference."]),
    ],
    alongside: "Adult, ask once. How could you tell which rehearsal that room change was for?",
    "hard-cases": "Adult, ask once. How would you check which festival the advert belongs to?",
  },
  8: {
    model: "A text asks for a sign-in code to renew my puzzle pass. I keep the code private and open my usual puzzle app with my grown-up. It says my pass isn’t due for renewal. We leave the text alone.",
    lead: "A message says our choir recording is locked. I’ve kept the code private. How should we check with the studio?",
    options: [
      ok("Call the studio using our original booking card", "The card came with our booking. We can ask about the recording without giving out the code.", ["The studio can check your booking.", "Explain what made the difference."]),
      retry("Call the help number in the message", "That number came with the request. What did we get when we booked?", ["The sender answers again.", "Pause and try another way."]),
      hmm("Ask a friend in the choir whether their recording is locked too", "A friend can tell us what happened to theirs, but not what the studio has for us. What did we get when we booked?", ["Your friend only knows their own booking.", "Try the decision again."]),
    ],
    alongside: "Adult, ask once. How could the club test a microphone without your sign-in code?",
    "hard-cases": "Adult, ask once. What evidence would you want before handing over the keyboard?",
  },
  9: {
    model: "Someone in a new chat wants our rehearsal video. I’m unsure who they are. I ask my grown-up beside me. We agree to keep the video here while we check with the group leader.",
    lead: "A stranger in the craft chat wants our team list. I’ve left the message alone. Who could help us work out what to do?",
    options: [
      retry("Ask the stranger if they’re in charge", "They could just say yes. Who did we know before the chat started?", ["The stranger says yes.", "Pause and try another way."]),
      ok("Ask our grown-up to ring the organiser from their contacts", "We know how to reach the organiser. The list stays with us while we ask.", ["The list stays private.", "Explain what made the difference."]),
      hmm("Wait and see whether the stranger messages again before doing anything", "Leave the message unanswered. Ask a grown-up you trust now. How could they reach the organiser?", ["The request stays unresolved.", "Try the decision again."]),
    ],
    alongside: "Adult, ask once. If the manager didn’t answer, who could help while you stay with the team?",
    "hard-cases": "Adult, ask once. What would you do with the key if the owner couldn’t be reached?",
  },
  10: {
    model: "My grown-up is about to send our club photo to someone who asked for it. I say, “Can we check first?” They ring the leader from their contacts. She didn’t ask for it, so the photo stays put.",
    lead: "A new chat asks for our concert passes. I’ve asked my grown-up to wait. How could they check who needs the passes?",
    options: [
      retry("Reply in the new chat and ask for proof", "That keeps us in the same chat. Which contact did we have before it started?", ["A second message offers proof.", "Pause and try another way."]),
      hmm("Show the message to the friend who came with us and see what they say", "Your friend might help, but the organiser can confirm who needs the passes. Which contact did we have before the chat started?", ["Your friend has no booking record.", "Try the decision again."]),
      ok("Ring the organiser on the number we saved when we booked", "Our grown-up can ask the organiser directly. We leave the new chat unanswered.", ["The organiser checks the passes.", "Explain what made the difference."]),
    ],
    alongside: "Adult, ask once. Who else could help if Jas didn’t answer?",
    "hard-cases": "Adult, ask once. How would you get back in touch with the college IT desk after hanging up?",
  },
};

export function courseRoutes(number: number, routes: readonly Route[]): readonly Route[] {
  if (!(process.env.KEEPWISE_COURSE_WORKED_EXAMPLES === "1" || process.env.NEXT_PUBLIC_COURSE_FULL === "1")) return routes;
  const opening = openings[number];
  return routes.map(route => {
    const first = route.steps.findIndex(step => step.kind === "choice");
    const last = route.steps[first + 1]?.kind === "contacts" ? first + 1 : first;
    if (route.id === "together") {
      const model: Step = { kind: "read", title: "Adult, read this example", body: [opening.model] };
      const finish: Step = { kind: "choice", title: "Finish the check", lead: opening.lead, options: opening.options };
      return {
        ...route,
        how: "Child, decide first and say why. Adult, then show one check.",
        separateKey: true,
        decisionCue: "Child, choose first and explain why. Adult, read the choices without hints.",
        steps: [...route.steps.slice(0, last + 1), model, finish, ...route.steps.slice(last + 1)],
      };
    }

    // The mixed round starts with instructions. Other rounds pair a decision with a contact choice.
    const steps = [...route.steps];
    const decision = steps[last];
    if (decision.kind === "choice" || decision.kind === "contacts") {
      steps[last] = { ...decision, followUp: opening[route.id] };
    }
    return {
      ...route,
      how: "Young player, lead the case. Adult, wait for the question after the first check.",
      separateKey: true,
      decisionCue: "Young player, decide first. Adult, give them time.",
      steps,
    };
  });
}
