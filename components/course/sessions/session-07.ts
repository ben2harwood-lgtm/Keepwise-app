import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route } from "../types";

/** Session 7: Who posted it first. Script: docs/content/course/session-07-who-posted-it-first.md */
export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      {
        kind: "read",
        title: "A real picture with a wrong label",
        body: [
          "Sometimes a real picture gets a wrong label. Like a photo of snow from years ago, shared today saying \"look outside!\".",
          "So we ask: when did this first appear?",
        ],
      },
      {
        kind: "choice",
        title: "The park",
        message: { from: "A post", text: "Look! Our town park is flooded TODAY! (with a photo)" },
        options: [no("Share it", "Let's check when the photo first appeared."), hmm("Wait", "Waiting is good. What could we check?"), ok("Check first", "Yes. Let's look at the clue.")],
      },
      {
        kind: "choice",
        title: "The clue",
        cards: [{ from: "Clue card", text: "The same photo in a local newspaper from three years ago." }],
        options: [
          ok("Real photo, wrong day", "Yes. The photo is real, but it isn't from today."),
          hmm("It's a fake photo", "The photo is real. It's the day that's wrong."),
        ],
      },
      {
        kind: "choice",
        title: "Fresh case",
        message: { from: "The school's own page", text: "Snow day! School closed today. (with a photo of the playground)" },
        options: [ok("This one's right", "Yes. The school posted it itself, today."), hmm("It's an old photo", "The school posted it itself, today. Some surprising things are true.")],
      },
      {
        kind: "end",
        title: "Trace it back before sharing it on",
        body: [
          "Before I share something surprising, I check when it first appeared.",
          "Tonight, off-screen: find the first upload of one video you've seen this week, with a grown-up.",
        ],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads, with an adult alongside. About 20 minutes.",
    steps: [
      {
        kind: "choice",
        title: "A queue at the station",
        message: { from: "Group chat", text: "Huge queue at Hexley station RIGHT NOW. (with a video)" },
        lead: "Decide first. Then follow the trail.",
        options: [no("Forward it", "Check where the video first appeared."), ok("Trace it back first", "Good. Here's the trail."), hmm("Ignore it", "That's safe, but if friends are worried, the trail helps.")],
      },
      {
        kind: "choice",
        title: "The trail",
        cards: [
          { from: "First upload", text: "Four years ago." },
          { from: "Original caption", text: "Queue for a concert in a different city." },
        ],
        options: [
          ok("Real video, new story", "Yes. Sharing it could worry a lot of people."),
          hmm("A fake video", "The video is real. The caption is new."),
        ],
      },
      {
        kind: "choice",
        title: "Fresh case",
        message: { from: "A post", text: "Government confirms schools shut all week. (over a real storm photo)" },
        options: [
          no("Share it: the photo is real", "A real photo doesn't make the caption true."),
          ok("Check the council or school site", "Yes. Real photo, invented claim. The official source settles it."),
        ],
      },
      {
        kind: "choice",
        title: "Calibration case",
        message: { from: "A local news outlet's own account", text: "Live: fire engine on the high street now. (also reported on its website)" },
        options: [
          ok("Fine to believe", "Yes. And there's still no need to forward it."),
          hmm("Hold it", "The outlet posted it on its own account and its website. This one checks out."),
        ],
      },
      {
        kind: "say",
        title: "Your trace-it-back steps",
        prompt: "Say your steps out loud before you see ours.",
        example: ["Example: \"Find the first time it appeared, read what it said then, and check where it was.\""],
      },
      {
        kind: "end",
        title: "Trace it back",
        body: [
          "A new caption on old footage is an easy trick to pull.",
          "Tonight, off-screen: find the first upload of one video you've seen this week.",
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person works it out first. About 20 minutes.",
    steps: [
      {
        kind: "read",
        title: "\"Head teacher bans phones forever\"",
        body: ["A clip of a real-looking interview, with subtitles saying a (made-up) head teacher \"banned phones forever\". Work it out before any hint."],
        cards: [
          { from: "Search panel", text: "First appearance: the school's own channel, two days earlier." },
          { from: "The school's full interview, own captions", text: "\"Phones stay in lockers during lessons.\"" },
        ],
      },
      {
        kind: "choice",
        title: "What do you do?",
        cards: [
          { from: "Search panel", text: "First appearance: the school's own channel, two days earlier." },
          { from: "The school's full interview, own captions", text: "\"Phones stay in lockers during lessons.\"" },
        ],
        options: [
          no("Share the subtitled clip", "The subtitles don't match what was said."),
          ok("Don't share it; share the original or say what was really said", "Yes. The first upload is the school's own, and it says phones stay in lockers during lessons."),
          hmm("Leave it", "That's fine, and if friends are sharing it, you could help with the original."),
        ],
      },
      {
        kind: "choice",
        title: "Then the harder part",
        lead: "You realise you shared a different wrong post last week.",
        options: [
          hmm("Leave it: nobody noticed", "Others may still believe it."),
          ok("Delete it, say so, and share the correction", "Yes. Correcting yourself is what careful people do."),
        ],
      },
      {
        kind: "end",
        title: "When I'm the one who shared something wrong",
        body: ["I delete it, say so, and share the correction.", "Tonight, off-screen: find the first upload of one video you've seen this week."],
      },
    ],
  },
];
