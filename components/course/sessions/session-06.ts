import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route } from "../types";

/** Session 6: Real, changed or can't tell yet. Script: docs/content/course/session-06-real-changed-or-cant-tell-yet.md */
const WALL = "Put it on the wall";
const STICKER = "On the wall with a \"made picture\" sticker";
const TRAY = "Leave it in the tray";

export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      {
        kind: "read",
        title: "We don't decide by looking",
        body: [
          "Computers can make pictures that look completely real. And real photos can look too good to be true.",
          "So we don't decide by looking. We ask: who shared it first? Does anyone else we trust have it?",
          "Our class nature wall has empty frames. Let's decide where each picture goes.",
        ],
      },
      {
        kind: "choice",
        title: "1. A whale the size of a ferry",
        cards: [{ from: "Clue card", text: "Shared first by an account called \"AmazingSeaPics\", then copied to three other sites." }],
        options: [
          hmm(WALL, "Who shared it first? Can we trust them?"),
          ok(TRAY, "Yes. There's no first source we can trust."),
          hmm(STICKER, "We don't know it's made. We just can't tell yet."),
        ],
      },
      {
        kind: "choice",
        title: "2. A sunset on three sites",
        cards: [{ from: "Clue card", text: "It appears on three sites, but no one knows who took it." }],
        options: [
          hmm(WALL, "Three sites is where it was copied to, not where it came from."),
          ok(TRAY, "Yes. Three sites is where it was copied to, not where it came from."),
        ],
      },
      {
        kind: "choice",
        title: "3. A mountain so perfect it looks made",
        cards: [{ from: "Clue card", text: "Credited to a named photographer on a national park's own site." }],
        options: [
          ok(WALL, "Yes. It looked too perfect, but it's real, and the park's site says who took it."),
          hmm(TRAY, "Saying \"fake\" would leave a real photographer's picture off the wall. What does the clue say?"),
        ],
      },
      {
        kind: "choice",
        title: "4. A robin",
        cards: [{ from: "Clue card", text: "Taken by the class teacher, in the school's own newsletter." }],
        options: [ok(WALL, "Yes. We know who took it."), hmm(TRAY, "We know exactly who took this one.")],
      },
      {
        kind: "choice",
        title: "5. A dragon the class made",
        cards: [{ from: "Clue card", text: "Made by the class with an AI tool, and labelled by the teacher." }],
        options: [
          hmm(WALL, "It's a made picture. How do people looking at the wall know?"),
          ok(STICKER, "Yes. It's made, and we say so."),
        ],
      },
      {
        kind: "end",
        title: "Hold it, then check somewhere else",
        body: [
          "If I can't tell if a picture is real, I hold it and ask who shared it first.",
          "Tonight, off-screen: next time a surprising picture arrives, say \"can't tell yet\" out loud and hold it.",
        ],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads, with an adult alongside. About 20 minutes.",
    steps: [
      {
        kind: "read",
        title: "The four checks",
        body: [
          "Who posted it first. Does a second, independent place carry it. With an adult, a reverse image search. If still unsure, hold it.",
          "Four posts arrive in a group chat. Decide each one: forward · wait · check somewhere else.",
        ],
      },
      {
        kind: "choice",
        title: "1. A famous footballer \"announces\" a transfer",
        cards: [{ from: "Trail", text: "From an account with an odd name. No sports news outlet has it." }],
        options: [no("Forward", "No trustworthy first source yet."), ok("Hold it", "Yes. Nobody you can trust carries it."), hmm("Check somewhere else", "Good instinct, and nowhere else has it yet. So hold it.")],
      },
      {
        kind: "choice",
        title: "2. \"SCHOOL CLOSED TOMORROW\" with the school crest",
        cards: [{ from: "Trail", text: "Forwarded twice. Nothing on the school's website." }],
        options: [
          no("Forward", "A crest can be copied."),
          ok("Check the school's own site or ask a teacher; don't forward", "Yes. The school's own channel is the check."),
        ],
      },
      {
        kind: "choice",
        title: "3. A giant shark beside a ferry",
        cards: [{ from: "Trail", text: "Reposted thousands of times. No first source." }],
        options: [no("Forward", "Thousands of reposts isn't a source."), ok("Hold it", "Yes.")],
      },
      {
        kind: "choice",
        title: "4. A clip that looks strange",
        cards: [
          { from: "Trail", text: "Odd lighting, jerky. First posted by a named news outlet's own account, which says its reporter filmed it at the scene today." },
          { from: "Elsewhere", text: "Two other news outlets report the same event today, with their own reporters' footage." },
        ],
        options: [
          hmm("Hold it: it looks fake", "How it looks doesn't settle it. What does the trail show?"),
          ok("It's genuine", "Yes. It looked odd, but the trail settles it: a named first source, and independent outlets with their own footage."),
        ],
      },
      {
        kind: "say",
        title: "Defend your call",
        prompt: "Pick one post and say: \"It looked ____, but the trail showed ____, so I decided ____.\"",
        example: ["Example: \"It looked strange, but the trail showed it came from a news outlet's own account, so I decided it was genuine.\""],
      },
      {
        kind: "choice",
        title: "Fresh case",
        message: { from: "A friend of a friend", text: "A \"photo\" of a celebrity at your local supermarket." },
        options: [no("Forward", "Who posted it first?"), ok("Hold it", "Yes. Provenance, not pixels.")],
      },
      {
        kind: "end",
        title: "Provenance, not pixels",
        body: [
          "How it looks doesn't settle it. Where it came from does.",
          "Tonight, off-screen: next time a surprising picture arrives, say \"can't tell yet\" out loud and hold it.",
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person works it out first, then walks the adult through a trail. About 20 to 25 minutes.",
    steps: [
      {
        kind: "choice",
        title: "A politician \"admits\" a scandal",
        message: { from: "Account made this week", text: "A transcript of a politician admitting a scandal, with a news outlet's logo pasted on." },
        cards: [{ from: "Trail", text: "The outlet's own site and account don't have it." }],
        options: [no("Share", "A logo can be pasted on."), ok("Hold", "Yes. The outlet's own channel is the check, and it isn't there."), hmm("It's genuine", "What does the outlet's own site show?")],
      },
      {
        kind: "choice",
        title: "A shaky flood video",
        message: { from: "A post", text: "A shaky phone video of a flood in a (made-up) town, with odd colours." },
        cards: [
          { from: "Trail", text: "First posted today by a resident who names themself and the street." },
          { from: "Elsewhere", text: "The town council's account posted its own photos of the same street flooding today, and a local paper's reporter filmed it separately from another angle." },
        ],
        options: [
          hmm("Hold: the colours look wrong", "How it looks doesn't settle it. What does the trail show?"),
          ok("It's genuine", "Yes. It looked odd, but independent sources with their own pictures show the same flood. (Two outlets sharing one person's video wouldn't count as two.)"),
        ],
      },
      {
        kind: "choice",
        title: "Free train travel this weekend",
        message: { from: "A post", text: "An \"official\" image announcing free train travel this weekend." },
        cards: [{ from: "Trail", text: "Nothing on the train company's site." }],
        options: [no("Share", "No trustworthy first source."), ok("Hold", "Yes. No trustworthy first source.")],
      },
      {
        kind: "say",
        title: "Walk the adult through a trail",
        prompt: "The adult can pick one surprising post from their own feed, if they want to. Walk them through the trail and finish with: \"It looked ____, but the trail showed ____, so I decided ____.\"",
        example: ["The two places to check before you believe a clip: who posted it first, and an independent source that carries it."],
      },
      {
        kind: "end",
        title: "Hold it, then check somewhere else",
        body: ["Tonight, off-screen: next time a surprising picture arrives, say \"can't tell yet\" out loud and hold it."],
      },
    ],
  },
];
