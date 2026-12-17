import { help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 6: Real, changed or can't tell yet. Script: docs/content/course/session-06-real-changed-or-cant-tell-yet.md */
const WALL = "Put it on the wall";
const STICKER = "On the wall with a \"made picture\" sticker";
const TRAY = "Leave it in the tray";

const OPENING: Step[] = [
  {
    kind: "choice",
    ...help.image,
    title: "An entry for the photo wall",
    lead: "Your grown-up wants to put this picture in the club’s wildlife photo show. What do you say?",
    message: { from: "A picture sent round the club", text: "Three white foxes in a row by the pond! Photo by Noor." },
    options: [
      ok("“Keep it off the wall for now.”", "You have time to find out where the picture came from.",
        ["The wall has a space left.", "You can ask how the foxes got there."]),
      hmm("“Put it up as a photo.”", "What do you know about how it was made?",
        ["Visitors might count too many foxes.", "Take it down and check how it was made."]),
      hmm("“Label it a drawing.”", "An unusual scene can still be a photo.",
        ["The artist might wonder where that label came from.", "Ask how the picture began."]),
    ],
  },
  {
    kind: "contacts",
    ...help.record,
    title: "Who could tell you about the picture?",
    lead: "Who should your grown-up ask how it was made?",
    contacts: [
      ok("Noor, club photographer (already saved)", "Noor says, “I put three copies of one fox into a picture for a puzzle.” You can label it as a puzzle picture if Noor agrees.",
        ["Noor opens the first picture.", "You can compare the foxes together."]),
      hmm("The chat that passed it on", "Each person may have seen the same copy. Who made it?",
        ["The chat sends another copy.", "Find the person behind the camera."]),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    ...help.image,
    title: "A week later",
    lead: "Your grown-up is about to show a clip at the ice rink awards. What do you say?",
    message: { from: "Skating fan page", text: "Watch the whole team spin in a perfect star at yesterday’s show!" },
    options: [
      hmm("“Tell everyone it’s a trick.”", "A real routine can look surprising.",
        ["The skater might miss out on a cheer.", "Look for another view of the spin."]),
      ok("“Hang on before we play it.”", "What could help you decide whether the team really did that?",
        ["The screen stays paused.", "You can check the spin together."]),
      hmm("“Play it as yesterday’s highlight.”", "What tells you which show the clip came from?",
        ["The crowd might cheer an unchecked clip.", "Pause and look for another view."]),
    ],
  },
  {
    kind: "contacts",
    ...help.record,
    title: "Where will you ask about the spin?",
    lead: "Choose who your grown-up calls about the routine.",
    contacts: [
      hmm("Fan page (number below the clip)", "The page posted the claim. Who else saw the show?",
        ["The fans send the same clip back.", "Ask someone at the rink."]),
      ok("Rink manager (already saved)", "The manager points to the team’s own film from yesterday. A spectator’s recording from the other side shows the same star. You can describe the spin as real.",
        ["The manager finds another view.", "You can watch the spin from two sides."]),
    ],
  },
];

export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      ...OPENING,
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
        ...help.image,
        title: "1. A whale the size of a ferry",
        cards: [{ from: "Clue card", text: "Shared first by an account called \"AmazingSeaPics\", then copied to three other sites." }],
        options: [
          hmm(WALL, "Who shared it first? Can we trust them?",
            ["Visitors might believe the whale was that big.", "Move it to the tray and trace the picture."]),
          ok(TRAY, "Yes. There's no first source we can trust.",
            ["The whale waits in the tray.", "You can look for the first copy."]),
          hmm(STICKER, "We don't know it's made. We just can't tell yet.",
            ["The sticker might be a guess too.", "Keep the picture aside while you check."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "2. A sunset on three sites",
        cards: [{ from: "Clue card", text: "It appears on three sites, but no one knows who took it." }],
        options: [
          hmm(WALL, "Three sites is where it was copied to, not where it came from.",
            ["A visitor asks who took the sunset.", "Put it aside and look for a name."]),
          ok(TRAY, "Yes. Three sites is where it was copied to, not where it came from.",
            ["The sunset waits beside the other pictures.", "You can keep looking for the photographer."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "3. A mountain so perfect it looks made",
        cards: [{ from: "Clue card", text: "Credited to a named photographer on a national park's own site." }],
        options: [
          ok(WALL, "Yes. It looked too perfect, but it's real, and the park's site says who took it.",
            ["The mountain goes up with a name beside it.", "Visitors can follow the park’s credit."]),
          hmm(TRAY, "Saying \"fake\" would leave a real photographer's picture off the wall. What does the clue say?",
            ["The wall could miss a real view.", "Look for a name on the park page."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "4. A robin",
        cards: [{ from: "Clue card", text: "Taken by the class teacher, in the school's own newsletter." }],
        options: [
          ok(WALL, "Yes. We know who took it.",
            ["The robin goes up beside its credit.", "Your class can find it in the newsletter."]),
          hmm(TRAY, "We know exactly who took this one.",
            ["The robin might stay hidden.", "Check who took the newsletter photo."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "5. A dragon the class made",
        cards: [{ from: "Clue card", text: "Made by the class with an AI tool, and labelled by the teacher." }],
        options: [
          hmm(WALL, "It's a made picture. How do people looking at the wall know?",
            ["Someone might think the class met a dragon.", "Add a label about how you made it."]),
          ok(STICKER, "Yes. It's made, and we say so.",
            ["Visitors notice the sticker.", "You can tell them how the class made the dragon."]),
        ],
      },
      ...WEEK_LATER,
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
        kind: "choice",
        ...help.image,
        title: "The school mural",
        lead: "You run the art club feed. A picture shows a huge octopus painted across the school roof. How do you caption it?",
        message: { from: "Art club inbox", text: "Our new rooftop mural is finished! Picture by Zali." },
        options: [
          hmm("Call it a photo of the finished mural", "The picture could show a plan for the roof.",
            ["People might look for paint on the roof.", "Hold the post and check what Zali made."]),
          hmm("Label it an AI picture", "An unusual subject doesn’t tell you how the picture was made.",
            ["A drawing might get the wrong credit.", "Ask how the image was made."]),
          ok("Leave the post in drafts for now", "You can find out what Zali made before choosing the caption.",
            ["The caption is still yours to change.", "You have time to check with the artist."]),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "How was the picture made?",
        lead: "Who do you ask about the roof?",
        contacts: [
          ok("Zali (already saved)", "Zali says, “I drew the octopus over a photo to show my idea. We haven’t painted anything.” Call it a design sketch if Zali agrees to share it.",
            ["Zali opens the original picture.", "You can ask about the octopus."]),
          hmm("Fan who reposted the picture", "They saw a copy. Who made the image?",
            ["The fan only has a copy.", "Go back to the person who made it."]),
        ],
      },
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
        ...help.source,
        title: "1. A famous footballer \"announces\" a transfer",
        cards: [{ from: "Trail", text: "From an account with an odd name. No sports news outlet has it." }],
        options: [
          no("Forward", "No trustworthy first source yet.",
            ["A rumour could reach the whole team.", "Pause and look for the original announcement."]),
          ok("Hold it", "Yes. Nobody you can trust carries it.",
            ["The rumour stops with you.", "You can wait for a separate report."]),
          hmm("Check somewhere else", "Good instinct, and nowhere else has it yet. So hold it.",
            ["The search turns up no other report.", "Keep the rumour out of the chat for now."]),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "2. \"SCHOOL CLOSED TOMORROW\" with the school crest",
        cards: [{ from: "Trail", text: "Forwarded twice. Nothing on the school's website." }],
        options: [
          no("Forward", "A crest can be copied.",
            ["Families could change plans overnight.", "Leave the post and check with school."]),
          ok("Check the school's own site or ask a teacher; don't forward", "Yes. The school's own channel is the check.",
            ["The notice stays out of the group chat.", "You can check tomorrow’s plans directly."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "3. A giant shark beside a ferry",
        cards: [{ from: "Trail", text: "Reposted thousands of times. No first source." }],
        options: [
          no("Forward", "Thousands of reposts isn't a source.",
            ["The shark gains another audience.", "Hold the picture and trace the first post."]),
          ok("Hold it", "Yes.",
            ["The ferry picture stays put.", "You can look beyond the reposts."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "4. A clip that looks strange",
        cards: [
          { from: "Trail", text: "Odd lighting, jerky. First posted by a named news outlet's own account, which says its reporter filmed it at the scene today." },
          { from: "Elsewhere", text: "Two other news outlets report the same event today, with their own reporters' footage." },
        ],
        options: [
          hmm("Hold it: it looks fake", "How it looks doesn't settle it. What does the trail show?",
            ["A real report might get dismissed.", "Compare the other crews’ footage."]),
          ok("It's genuine", "Yes. It looked odd, but the trail settles it: a named first source, and independent outlets with their own footage.",
            ["The different angles fit together.", "You can explain why you trust the report."]),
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
        ...help.image,
        title: "Fresh case",
        message: { from: "A friend of a friend", text: "A \"photo\" of a celebrity at your local supermarket." },
        options: [
          no("Forward", "Who posted it first?",
            ["A rumour about the supermarket could spread.", "Look for the first witness before sharing."]),
          ok("Hold it", "Yes. Provenance, not pixels.",
            ["The sighting stays unconfirmed.", "Nobody needs to act on it yet."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "A week later",
        lead: "You’re picking clips for the end-of-term reel. A ball seems to bounce backwards into a hoop. What do you do?",
        message: { from: "Trick shot group", text: "One take, no edits. Filmed by Pip at break." },
        options: [
          ok("Set it aside until I know how it was filmed", "The bounce alone doesn’t settle whether the clip was reversed.",
            ["The clip waits outside the reel.", "There’s time to see the whole take."]),
          hmm("Put it in the edited clips section", "A surprising bounce can happen on camera too.",
            ["A real trick shot could get the wrong label.", "Look for an unbroken recording."]),
          hmm("Use it as the winning one-take shot", "The caption makes that claim. What backs it up?",
            ["The prize might rest on a caption.", "Check the original take before choosing."]),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "Can you see the full take?",
        lead: "Who could show you the recording from before the throw?",
        contacts: [
          hmm("Account running a trick shot poll", "A vote tells you what people think they saw.",
            ["The vote is split.", "Find the person who filmed it."]),
          ok("Pip (already saved)", "Pip shows you the continuous original, from setting up the angled board to retrieving the ball. It was a single take. Ask before including it in the reel.",
            ["Pip finds the full recording.", "You can follow the ball from start to finish."]),
        ],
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
        ...help.image,
        title: "The jacket listing",
        lead: "You’re selling your old jacket. A friend sends back a brighter version of your listing photo. The frayed cuff looks new. What do you post?",
        message: { from: "Photo from Bryn", text: "I just sorted the lighting. This one should get you the full asking price." },
        options: [
          ok("Hold the listing and compare it with the jacket", "A buyer needs to see the condition of the cuff.",
            ["You lay the cuff beside the image.", "There’s time to account for the difference."]),
          hmm("Use it and mention better lighting", "That doesn’t explain why the wear has disappeared.",
            ["A buyer might miss the loose threads.", "Hold the listing and show the cuff clearly."]),
          hmm("Decide the whole jacket was generated", "A change to one area wouldn’t establish that.",
            ["A real item might get dismissed.", "Check what changed in the picture."]),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "What changed in the edit?",
        lead: "Who can walk you through the edits?",
        contacts: [
          hmm("Buyer who liked the preview", "They’ve only seen the preview.",
            ["The buyer can only describe the preview.", "Ask whoever edited it."]),
          ok("Bryn (already saved)", "Bryn opens the edit history. “The clean-up tool filled in those loose threads.” Take a fresh close-up and describe the wear before listing.",
            ["Bryn opens the earlier version.", "You can compare the cuff before and after."]),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "A politician \"admits\" a scandal",
        message: { from: "Account made this week", text: "A transcript of a politician admitting a scandal, with a news outlet's logo pasted on." },
        cards: [{ from: "Trail", text: "The outlet's own site and account don't have it." }],
        options: [
          no("Share", "A logo can be pasted on.",
            ["A quote could spread under the wrong name.", "Hold it and look for the original transcript."]),
          ok("Hold", "Yes. The outlet's own channel is the check, and it isn't there.",
            ["The quote stays unconfirmed.", "You can wait for the outlet’s own version."]),
          hmm("It's genuine", "What does the outlet's own site show?",
            ["A familiar logo could give a rumour weight.", "Check the outlet’s own channels."]),
        ],
      },
      {
        kind: "choice",
        ...help.image,
        title: "A shaky flood video",
        message: { from: "A post", text: "A shaky phone video of a flood in a (made-up) town, with odd colours." },
        cards: [
          { from: "Trail", text: "First posted today by a resident who names themself and the street." },
          { from: "Elsewhere", text: "The town council's account posted its own photos of the same street flooding today, and a local paper's reporter filmed it separately from another angle." },
        ],
        options: [
          hmm("Hold: the colours look wrong", "How it looks doesn't settle it. What does the trail show?",
            ["A real flood might go unrecognised.", "Compare the street with independent pictures."]),
          ok("It's genuine", "Yes. It looked odd, but independent sources with their own pictures show the same flood. (Two outlets sharing one person's video wouldn't count as two.)",
            ["The street lines up across different recordings.", "You can explain why the colour mattered less."]),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "Free train travel this weekend",
        message: { from: "A post", text: "An \"official\" image announcing free train travel this weekend." },
        cards: [{ from: "Trail", text: "Nothing on the train company's site." }],
        options: [
          no("Share", "No trustworthy first source.",
            ["A friend could set off without money for a fare.", "Check the operator’s terms before sharing."]),
          ok("Hold", "Yes. No trustworthy first source.",
            ["Your travel budget still includes the fare.", "You can check the offer first."]),
        ],
      },
      {
        kind: "say",
        title: "Walk the adult through a trail",
        prompt: "The adult can pick one surprising post from their own feed, if they want to. Walk them through the trail and finish with: \"It looked ____, but the trail showed ____, so I decided ____.\"",
        example: ["The two places to check before you believe a clip: who posted it first, and an independent source that carries it."],
      },
      {
        kind: "choice",
        ...help.image,
        title: "A week later",
        lead: "You’re choosing a clip to audition for a paid dance role. The jump seems to hang in the air. The panel wants normal speed. What do you submit?",
        message: { from: "Rehearsal file from Esme", text: "Here’s your solo from Tuesday, straight from the camera." },
        options: [
          hmm("Send the file because the name says original", "A filename can stay the same after an edit.",
            ["An altered clip might go in under its old name.", "Compare it with the camera recording."]),
          ok("Hold the upload until I know the playback speed", "You can compare the clip with the recording before the deadline.",
            ["Your submission stays open.", "You can check the timing against the original."]),
          hmm("Speed it up until the jump looks right", "That would alter the performance you’re being asked to show.",
            ["The edit would change your performance.", "Return to the untouched recording."]),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "How long was the take?",
        lead: "Who has the camera file to compare?",
        contacts: [
          ok("Esme (already saved)", "Esme plays the camera original alongside your copy. The music and movement match at normal speed throughout. You can use the clip as recorded.",
            ["Esme lines up both takes.", "You can follow the movement against the music."]),
          hmm("Another applicant who watched the clip", "They can judge the jump by eye, but they don’t have the original.",
            ["Another opinion still leaves the timing uncertain.", "Ask whoever has the original."]),
        ],
      },
      {
        kind: "end",
        title: "Hold it, then check somewhere else",
        body: ["Tonight, off-screen: next time a surprising picture arrives, say \"can't tell yet\" out loud and hold it."],
      },
    ],
  },
];
