import { help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 7: Who posted it first. Script: docs/content/course/session-07-who-posted-it-first.md */

const OPENING: Step[] = [
  {
    kind: "choice",
    ...help.trace,
    title: "The missing banner",
    lead: "Your grown-up is about to pass this on to the street group. What do you say?",
    message: { from: "A forwarded appeal", text: "Help find our missing rainbow banner before tonight’s fair! Picture from the hall committee." },
    options: [
      hmm("“Ask the neighbours to search.”", "When did the committee need help?"),
      ok("“Wait before you send it on.”", "You can find out when the appeal began."),
    ],
  },
  {
    kind: "contacts",
    ...help.record,
    title: "Where did the appeal start?",
    lead: "Who should your grown-up ask for the first notice?",
    contacts: [
      hmm("The last person to forward it", "They may only know when they got their copy."),
      ok("Hall committee (already saved)", "The committee finds last June’s appeal and the update that evening, “Banner found!” There’s no search to pass on today."),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    ...help.trace,
    title: "A week later",
    lead: "Your grown-up wants to put this clip on the village page. What do you say?",
    message: { from: "A video in a walking group", text: "Look at the new rope bridge over our stream! Film by Pine Path Walks." },
    options: [
      ok("“Let’s leave it off the page for now.”", "You can look for the original caption before you decide."),
      hmm("“Post it with our village name.”", "What connects this bridge to your village?"),
      hmm("“Say the bridge is made up.”", "The clip could show a real bridge."),
    ],
  },
  {
    kind: "contacts",
    ...help.record,
    title: "Who knows where it was filmed?",
    lead: "Where should your grown-up ask for the first post?",
    contacts: [
      ok("Pine Path Walks (already saved)", "Pine Path Walks sends the original, “Opening day at Fern Gorge.” That’s in another county. Leave it off the village page."),
      hmm("Comments under the shared clip", "The comments are about this copy. Who filmed it?"),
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
        title: "A real picture with a wrong label",
        body: [
          "Sometimes a real picture gets a wrong label. Like a photo of snow from years ago, shared today saying \"look outside!\".",
          "So we ask: when did this first appear?",
        ],
      },
      {
        kind: "choice",
        ...help.trace,
        title: "The park",
        message: { from: "A post", text: "Look! Our town park is flooded TODAY! (with a photo)" },
        options: [no("Share it", "Let's check when the photo first appeared."), hmm("Wait", "Waiting is good. What could we check?"), ok("Check first", "Yes. Let's look at the clue.")],
      },
      {
        kind: "choice",
        ...help.trace,
        title: "The clue",
        cards: [{ from: "Clue card", text: "The same photo in a local newspaper from three years ago." }],
        options: [
          ok("Real photo, wrong day", "Yes. The photo is real, but it isn't from today."),
          hmm("It's a fake photo", "The photo is real. It's the day that's wrong."),
        ],
      },
      {
        kind: "choice",
        ...help.trace,
        title: "Fresh case",
        message: { from: "The school's own page", text: "Snow day! School closed today. (with a photo of the playground)" },
        options: [ok("This one's right", "Yes. The school posted it itself, today."), hmm("It's an old photo", "The school posted it itself, today. Some surprising things are true.")],
      },
      ...WEEK_LATER,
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
        ...help.trace,
        title: "The rehearsal room",
        lead: "You’re about to tell the cast where to meet. A screenshot lands in the group. What do you send?",
        message: { from: "Drama chat screenshot", text: "Rehearsal has moved to the gym today. From the Lantern Players noticeboard." },
        options: [
          hmm("Tell everyone to head to the gym", "The screenshot doesn’t show which day “today” means."),
          ok("Wait before announcing a change", "You need the date and the group named in the first notice."),
          hmm("Count how many friends have the screenshot", "They could all have copies of the same post."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "When did it first go up?",
        lead: "Who can find the original notice?",
        contacts: [
          hmm("Last person to share the screenshot", "They can tell you when they received it. Who posted it first?"),
          ok("Lantern Players director (already saved)", "The director finds last Tuesday’s post about a dress rehearsal. Today’s cast list still says studio. Send the current notice to the cast."),
        ],
      },
      {
        kind: "choice",
        ...help.trace,
        title: "A queue at the station",
        message: { from: "Group chat", text: "Huge queue at Hexley station RIGHT NOW. (with a video)" },
        lead: "Decide first. Then follow the trail.",
        options: [no("Forward it", "Check where the video first appeared."), ok("Trace it back first", "Good. Here's the trail."), hmm("Ignore it", "That's safe, but if friends are worried, the trail helps.")],
      },
      {
        kind: "choice",
        ...help.trace,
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
        ...help.source,
        title: "Fresh case",
        message: { from: "A post", text: "Government confirms schools shut all week. (over a real storm photo)" },
        options: [
          no("Share it: the photo is real", "A real photo doesn't make the caption true."),
          ok("Check the council or school site", "Yes. Real photo, invented claim. The official source settles it."),
        ],
      },
      {
        kind: "choice",
        ...help.source,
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
        kind: "choice",
        ...help.trace,
        title: "A week later",
        lead: "A clip shows boxes of graphic novels being unpacked. Your friends want to head over after school. What do you do?",
        message: { from: "Readers’ group repost", text: "Free comic swap at Pebble Branch this afternoon! Bring a book." },
        options: [
          hmm("Tell everyone the boxes prove it’s today", "A box of books doesn’t tell you when the swap runs."),
          hmm("Say it’s an old video", "You don’t have a date for the recording yet."),
          ok("Hold off making plans until I find the first post", "You want the branch, date and time together."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "Where did the clip start?",
        lead: "Who can show you the first upload?",
        contacts: [
          ok("Pebble Branch librarian (already saved)", "The librarian shows you the branch’s original post from this morning. It names your branch and gives today’s swap time as four. You can share that post."),
          hmm("Reader who added the music", "They made a version of the clip. Who announced the event?"),
        ],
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
        kind: "choice",
        ...help.trace,
        title: "The job advert",
        lead: "You’d have to give up a regular shift to attend an open interview. A cropped advert is circulating. What do you do?",
        message: { from: "Local vacancies feed", text: "Walk-in interviews this Saturday for paid floor staff at Mallow Stage. Original advert by the theatre." },
        options: [
          ok("Keep my shift while I trace the advert", "A repost can make an old opening look current."),
          hmm("Give up my shift and go along", "You’d lose pay if the interviews have already happened."),
          hmm("Ask how many people plan to go", "Other applicants may be relying on the same crop."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "Which Saturday?",
        lead: "Who can find the first advert with its full date?",
        contacts: [
          ok("Mallow Stage staffing office (already saved)", "The office opens its original advert. It was for last summer’s festival and the posts are filled. Keep your shift."),
          hmm("Vacancies feed tip line", "They can date the repost. You need the employer’s original date."),
        ],
      },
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
        ...help.evidence,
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
        ...help.correction,
        title: "Then the harder part",
        lead: "You realise you shared a different wrong post last week.",
        options: [
          hmm("Leave it: nobody noticed", "Others may still believe it."),
          ok("Delete it, say so, and share the correction", "Yes. Correcting yourself is what careful people do."),
        ],
      },
      {
        kind: "choice",
        ...help.trace,
        title: "A week later",
        lead: "You’ve paid for a pitch at a record fair. You’re about to book a van when a cropped map appears. What’s your move?",
        message: { from: "Vinyl sellers’ thread", text: "All traders now unload at West Quay instead of the main gate. Map from the fair organisers." },
        options: [
          hmm("Tell the driver to use West Quay", "The map might belong to another event."),
          ok("Hold the booking until I find the map in context", "The full notice should tell you which fair and which traders it covers."),
          hmm("Use the main gate because it’s on my first invoice", "The organisers might have issued an update since then."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "What did the organisers post?",
        lead: "Which contact can trace the map to its first publication?",
        contacts: [
          hmm("Driver who shared the crop", "The driver has the same partial map."),
          ok("Record fair office (already saved)", "The office shows you this morning’s full update for your fair. West Quay is for all traders, including your pitch. Use that address for the booking."),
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
