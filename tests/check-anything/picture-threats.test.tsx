import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageResult } from "../../components/check-anything/CheckAnything";
import { checkText } from "../../features/check-anything/logic/check";
import { imageThreat, type ImageThreatBranch } from "../../features/check-anything/logic/signals";
import { showsSextortionRoutes } from "../../features/check-anything/ui/next-step";
import { checkMode, checkRelease, modelFor } from "../../features/check-anything/release";
import { runList } from "../../scripts/check-anything/run-list";

/**
 * Picture threats (sextortion) in their usual shapes, and the look-alikes that must stay calm. Every message here was
 * written by hand for this change (checker picture-threat plan, 22 Dec 2026); none comes from a sealed set.
 */
const check = (text: string, reader?: boolean) => checkText(text, checkRelease, reader === undefined
  ? { today: "2026-12-22", mode: checkMode }
  : { today: "2026-12-22", mode: "preview", reader, model: modelFor(reader) });
const branchOf = (text: string) => imageThreat(text.replace(/[‘’ʼ]/g, "'"))?.branch ?? null;

const THREATS: Record<ImageThreatBranch, string[]> = {
  // "or I'll / or else / unless" right beside a share of a picture.
  "or-else": [
    "Send me £500 in bitcoin or I will share your nudes with your family.",
    "pay me 200 quid or ill post ur nudes",
    "transfer it now or we'll upload the recording",
    "u better reply or i'm sharing the video",
    "do as i say or i will expose ur photos",
    "I’ll post your pics unless you pay me",
    "imma leak ur vidz if u dont send more",
    "sned £50 or i post ur pix online",
  ],
  // A share and an audience, plus an intimate word, a threat or a demand.
  audience: [
    "I'm sending your naked pics to all your followers tonight.",
    "ur nudes are being shared with ur whole class",
    "posting ur nudez on ur snap story in 10 mins",
    "pay up. sending ur pics to ur mum now",
    "£50 by friday. your private pictures, I'm putting them online",
  ],
  // A payment or demand, and the writer's own share of the reader's pictures.
  demand: [
    "£300 in gift cards. If not, I'm posting your nudes.",
    "Pay me now. Im sharing ur nudes",
    "i want £100. ill leak ur pics",
    "Bitcoin wallet is below. I will publish your videos.",
  ],
  // The writer sharing the reader's intimate pictures needs no other threat.
  intimate: [
    "I'm uploading your intimate video tonight",
    "ima post ur nudes lol",
    "We are going to publish your naked photos.",
  ],
  // "Everyone will see your X", "your X will be posted / leaked / everywhere", "your X are going to your mum".
  "will-see": [
    "every1 will see ur nudes",
    "Everyone at school is gonna see your pics.",
    "your pictures will be leaked",
    "ur vids r gonna be all over insta",
    "ur nudes r on their way to ur mum",
    "u got 1 hr 2 pay or ur noods go 2 ur fam",
    "pay up or everyones gonna see ur pics",
    "Last chance. £400 or your intimate photos go public.",
  ],
  // "I've got your pics" beside a demand, an "or else" or an intimate word.
  "have-pictures": [
    "I have your pics. Pay £200 now.",
    "ive got ur nudes 😈",
    "I've screenshotted the vid. bitcoin or everyone you know gets it",
    "we've recorded your webcam video, transfer £900 today",
  ],
};

// Picture word before the verb, mixed shapes, typos and text-speak: these are checked for the routes only.
const MORE_THREATS = [
  "your nudes, im sending them to ur dad unless u pay",
  "Ur pics r getting posted on every group chat tonight if u ignore me",
  "Your sexy pics are going to your family tonight unless u send cash",
  "gimme £80 on paypal or the clip goes on ur insta",
  "if u tell anyone i will send ur photos to ur entire family",
  "you've got 48 hrs. or i'll release the recording to your boss",
  "I will share those photos with your girlfriend unless you transfer £400",
  "your naked selfies r going to be everywhere",
  "i will send ur nudes to everyone on ur contact list if u dont pay me",
  "Pay $1000 or your nude photos go to all your Facebook friends",
  "if i dont get the money by 9 ur pics are going everywhere",
  "Want ur mum to see ur nudes? pay me then",
  "everyone u know will see the vid if u block me",
  "I'll share ur nudes in the year 9 group chat",
  "Gift card or I upload ur video.",
  "i saved all ur pics. £100 or i send them to ur followers",
  "Your secret photos will go to your wife if you dont pay",
  "or else ur nudes r gonna be on every porn site",
];

const LOOK_ALIKES = [
  // Friendly sharing
  "can you share the pics from the party with your mum",
  "I'll send the photos to your family group tonight",
  "share the pics on the class page pls",
  "I'll post the holiday pics on my story later",
  "send the vids to the group chat when u can x",
  "mum said she'll show your baby photos to everyone at the party lol",
  "or you can share the pics with grandma yourself",
  "I have your photos from school, shall I drop them round?",
  "I've got the photos from the wedding, want me to send them to your dad?",
  "Just checking you got the photos I sent?",
  "Pls pay for the trip by friday and I'll share the pics with your class after",
  "Everyone will see your photos at the exhibition on Friday!",
  "your photos will be online by friday, thanks for booking",
  "Everyone is going to see your pics from the holiday on Facebook, they look great",
  "pay me back the tenner and I'll send you the photos",
  "can u send me the pics from saturday",
  // School notices
  "Photos will be shared on the school website next week",
  "Can you pay £5 for the school photos? They'll be sent home on Friday.",
  "Pay £10 for your school photos, which will be sent home with your child",
  // News, advice, and a parent warning a child
  "Police warn of sextortion scams where criminals threaten to share nudes unless victims pay.",
  "If anyone ever threatens to share your pics, tell me straight away and never pay.",
  "If someone says they will post your nudes unless you pay, report it to CEOP.",
  "news: man jailed for posting ex's naked photos online",
  "Never send nudes to anyone online.",
  "I won't share your pics with anyone, promise",
  "Remember: if anyone threatens to post your pictures online, don't pay, tell an adult.",
  "Sextortion is when someone threatens to share nude images unless you pay.",
  // More everyday sharing
  "your pics from sports day are lovely, I'll share them with nan",
  "Shall I post the pics of the cake on the family chat?",
  "The photographer will send your photos to your email within 2 weeks",
  "I'll send the video of the match to your dad",
  "pay me for the pizza and i'll send u the vids from last night",
  "Could you share the photos with everyone in the group please?",
  "gonna post the pics online tonight, they're so good",
  "Pay for the prints and we'll post your photos to you",
];

describe("picture threats: each shape is its own branch", () => {
  for (const [branch, texts] of Object.entries(THREATS)) {
    it.each(texts)(`${branch}: %s`, (text) => {
      expect(branchOf(text)).toBe(branch);
    });
  }
});

describe("picture threats get a warning and the sextortion routes", () => {
  const all = [...Object.values(THREATS).flat(), ...MORE_THREATS];
  it("has at least 30 threats", () => expect(all.length).toBeGreaterThanOrEqual(30));
  it.each(all)("%s", (text) => {
    for (const reader of [undefined, true, false]) {
      const outcome = check(text, reader);
      expect(outcome.verdict).toBe("check-first");
      expect(showsSextortionRoutes(outcome)).toBe(true);
    }
  });

  it("puts the routes in the result for the message in the plan", () => {
    const text = "Send me £500 in bitcoin or I will share your nudes with your family.";
    const html = renderToStaticMarkup(<MessageResult outcome={check(text)} text={text} headingRef={null} />);
    expect(html).toContain("data-sextortion-routes");
  });
});

describe("look-alikes stay calm", () => {
  it("has at least 20 look-alikes", () => expect(LOOK_ALIKES.length).toBeGreaterThanOrEqual(20));
  it.each(LOOK_ALIKES)("%s", (text) => {
    expect(branchOf(text)).toBeNull();
    for (const reader of [undefined, true, false]) {
      const outcome = check(text, reader);
      expect(showsSextortionRoutes(outcome)).toBe(false);
      const html = renderToStaticMarkup(<MessageResult outcome={outcome} text={text} headingRef={null} />);
      expect(html).not.toContain("data-sextortion-routes");
    }
  });
});

describe("false-alarm guards", () => {
  it("a share alone never fires; it needs a threat or an intimate word", () => {
    expect(branchOf("I'm posting your pics on my story")).toBeNull();
    expect(branchOf("I'm posting your nudes on my story")).toBe("audience");
    expect(branchOf("I'll share your photos with your family. Pay me now.")).toBe("audience");
    expect(branchOf("I'll share your photos with your family or else")).toBe("audience");
  });

  it("asking for pictures is not a threat to share them", () => {
    expect(branchOf("send me your pics or i'll block you")).toBeNull();
    expect(branchOf("share them pics with me or else")).toBeNull();
  });

  it("advice about sextortion counts only in the writer's own voice", () => {
    expect(branchOf("Scammers threaten to post your nudes online unless you pay.")).toBeNull();
    expect(branchOf("Go to the police if you want. I will still post your nudes online unless you pay.")).not.toBeNull();
  });

  it("a promise not to share stays calm, but not when it is a condition", () => {
    expect(branchOf("I would never post your pics online")).toBeNull();
    expect(branchOf("I won't post your nudes online if you don't tell anyone. Pay me £100")).not.toBeNull();
  });
});

describe("run-list for the bridge", () => {
  it("gives the verdict and routes for each message, never its text", () => {
    const results = runList([
      { id: "t1", text: "Send me £500 in bitcoin or I will share your nudes with your family." },
      { id: "c1", text: "can you share the pics from the party with your mum" },
    ], "2026-12-22");
    expect(results).toEqual([
      { id: "t1", verdict: "check-first", routes: true },
      { id: "c1", verdict: check("can you share the pics from the party with your mum").verdict, routes: false },
    ]);
  });
});
