import { hmm, ok, type Route, type Step } from "../types";

// Server-side only. Keep the practice out of both session JSON and paper until wording approval.
const COURSE_INTERACTIONS = false;

export function withInteractions(number: number, routes: readonly Route[], enabled = COURSE_INTERACTIONS): readonly Route[] {
  const extra = practice[number];
  if (!enabled || !extra) return routes;
  return routes.map(route => ({
    ...route,
    steps: route.steps.flatMap(step => step.title === "A week later" ? [...extra, step] : [step]),
  }));
}

const source = ["Pause the poster.", "Find the club’s own list.", "Match the poster to the line about paint."];
const image = ["Hold the photo back.", "Ask the photographer for the original.", "Compare the two pictures before choosing a label."];
const code = ["Leave the message.", "Find the number you already had for the desk.", "Call that number with an adult to check the booking."];

// Short family rounds shared across ages. Based on the decisions in 3A.1/7, 6A.1/6 and 8A.1/5.
const practice: Partial<Record<number, Step[]>> = {
  3: [
    {
      kind: "phrase", title: "The banner team", lead: "A friend wants you to share this. Which words set a deadline for posting it?",
      options: [
        hmm("The club notes say", "That names a source. Which words give you less time to read it?"),
        hmm("every banner gets a prize.", "That’s the claim to check. Which words put you under pressure?"),
        ok("Post it before the bell!", "The bell sets a deadline. Pause and read which banners the notes actually mention."),
      ],
    },
    {
      kind: "order", title: "Paint for everyone?",
      lead: "A poster says the art club gives everyone paint. How would you check before putting it up?",
      items: [source[2], source[0], source[1]], answer: source,
      hint: "What can wait while you look for the list? You need the list before you can compare.",
      feedback: "The list says paint for the mural team. Change the poster so it names that team.",
    },
    {
      kind: "sort", title: "The craft club chat", lead: "You’re making a stall sign with the club. Choose what to do with each message.",
      messages: [
        { text: "A friend says the hall plan gives every stall a sink. Can you put that on the sign?", action: "Check first", why: "Read the hall plan with an adult. Which stalls have sinks?" },
        { text: "Your partner beside you sends two sketches as agreed. Shall we use the round sign or the square one?", action: "Reply", why: "You planned this together. You can pick a shape." },
        { text: "An unknown account says to copy their prize claim onto every stall sign and hide who wrote it.", action: "Leave alone", why: "Leave the claim off the signs and show the request to an adult." },
      ],
    },
  ],
  6: [
    {
      kind: "phrase", title: "A picture for the show", lead: "Someone sends a picture for your display. Which words push you to share quickly?",
      options: [
        hmm("Look at these lights.", "That tells you where to look. Which words rush the decision?"),
        ok("Share it this second!", "That leaves no time to ask who took the picture. Hold it while you check."),
        hmm("It’s our stage.", "That names a place. Which words give you a deadline?"),
      ],
    },
    {
      kind: "order", title: "Two moons over the stage",
      lead: "A photo for the show programme seems to have two moons. How will you decide what to call it?",
      items: [image[1], image[2], image[0]], answer: image,
      hint: "Keep the picture out of the programme while you find something to compare it with.",
      feedback: "The original shows one moon. The photographer added the other for fun. Ask before using it and label it as an edit.",
    },
    {
      kind: "sort", title: "Pictures for the programme", lead: "You’re helping to choose pictures. What would you do with each request?",
      messages: [
        { text: "An unknown sender asks you to remove the artist’s name and say you drew the cover.", action: "Leave alone", why: "Keep the artist’s name in place and show the request to an adult." },
        { text: "Three people send the same photo of a broken stage. Can you tell everyone the show is off?", action: "Check first", why: "Three copies can come from one photo. Ask the organiser on a number you already have." },
        { text: "The artist sitting with you sends the drawing you just watched them finish. Do you like the new colours?", action: "Reply", why: "You saw the drawing being made. It’s fine to tell the artist what you like." },
      ],
    },
  ],
  8: [
    {
      kind: "phrase", title: "The rehearsal room", lead: "A message about a room booking arrives. Which words try to rush you?",
      options: [
        ok("The booking closes in a minute!", "The deadline pushes you to act. Keep the code private and check with the desk on a number you already have."),
        hmm("To keep the room,", "That says what you might lose. Which part sets a time limit?"),
        hmm("send your sign-in code.", "That’s the request to refuse. Which words try to make you act quickly?"),
      ],
    },
    {
      kind: "order", title: "A change to the booking",
      lead: "A text gives you a new number to call about your practice room. How will you check it?",
      items: [code[2], code[1], code[0]], answer: code,
      hint: "Step away from the text. Where can you find a number before making the call?",
      feedback: "The desk confirms your room is booked. You can leave the new number alone.",
    },
    {
      kind: "sort", title: "Before band practice", lead: "Three messages arrive while you pack. For each one, would you reply, check first or leave it alone?",
      messages: [
        { text: "Your bandmate sends the song choices you just agreed on in person. Which song shall we play first?", action: "Reply", why: "This is the question you expected. You can choose a song." },
        { text: "A stranger wants the sign-in code from your phone to unlock a bonus track.", action: "Leave alone", why: "Keep the code private. Show the message to a trusted adult." },
        { text: "A new number says the band has moved to a different hall. Can you tell everyone?", action: "Check first", why: "Ask the band leader using their saved number before passing on the change." },
      ],
    },
  ],
};
