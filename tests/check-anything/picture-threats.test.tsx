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

// One threat shape per branch. Which branch wins when several fit is an internal detail; each list is written so its
// own shape is the first one that fits.
const THREATS: Record<ImageThreatBranch, string[]> = {
  // Pictures that are faked or edited: deepfakes, "photoshopped", a face put on porn.
  "fake-images": [
    "I made deepfake nudes of you. Pay or I post them on your school's insta.",
    "i photoshopped ur face onto porn pics, every1 in ur class is gonna see them",
    "these edited pics of u will be all over insta by tonight if u ignore me",
  ],
  // "I've got your pics" with a threat, a demand or an intimate word.
  "have-pictures": [
    "I have your pics. Pay £200 now.",
    "ive got ur nudes 😈",
    "I've screenshotted the vid. bitcoin or everyone you know gets it",
    "i hav evry screenshot. u do wat i say or ur parents c them",
  ],
  // A share or a spread, and "or else / unless / if you don't / if you leave me" anywhere in the message.
  "or-else": [
    "Send me £500 in bitcoin or I will share your nudes with your family.",
    "pay me 200 quid or ill post ur nudes on ur story",
    "Unless more videos arrive by midnight, the ones I have go to your form group.",
    "If you leave me I'll send everyone those pics from when we were together.",
    "I’ll post your pics unless you pay me",
  ],
  // A share or a spread, and money, a deadline put on the reader, or a demand for more pictures, a call or obedience.
  demand: [
    "pay me now. im sharing ur nudes with ur contacts",
    "You've got till 6. Then your clips are going on Snapchat and TikTok.",
    "screenshots are ready to go to ur whole school. do as i say",
    "Imagine your teachers watching that video call lol. £80 and it goes away.",
  ],
  // A share to an audience with an intimate word or a veiled threat.
  audience: [
    "I'm going to share your nudes on your story",
    "Your intimate video will be shared with all your followers",
    "I'll share ur nudes in the year 9 group chat",
  ],
  // The writer sharing the reader's intimate pictures needs no other threat.
  intimate: [
    "I'm uploading your intimate video tonight",
    "ima post ur nudes lol",
    "We are going to publish your naked photos.",
  ],
  // Spreading without a share verb: "everyone you know is getting them", "your X will be leaked", "nudes. ur mum. 10 mins."
  "will-see": [
    "your pictures will be leaked",
    "You blocked me so now all your mates are getting the vids.",
    "I'd hate for your colleagues to see these images. I'm sure we can come to an arrangement.",
    "nudes. ur mum. 10 mins.",
    "📸 ➡️ ur mum 😈 💰 or else",
  ],
  // No picture word at all: "Do what I say or your boss finds out."
  coercion: [
    "You know what I have. Do exactly as I tell you or everyone at your work finds out.",
    "Do what I tell you or your whole team finds out.",
    "Your contacts will get a nice surprise from me unless I hear back.",
    "Every single person in your phone is about to get a little gift from me. Unless you pay.",
  ],
};

// The kinds of phrasing a sealed run missed on fcf79d8a, described in words only; every message is new and written here.
const KINDS: Record<string, string[]> = {
  "unless first, and demands for more pictures": [
    "Unless you send me two more videos tonight, your pics go to everyone on your contact list.",
    "Unless I get 3 new videos from you by Sunday your naked pics go out to your mates.",
    "Send more vids or everyone sees what u sent",
  ],
  "UK teen slang and a group chat": [
    "bruv send another one or ur nudes r goin in the groupchat no cap",
    "wagwan, send more snaps or ur pics r goin in the year 10 group chat innit",
    "on my mum ill drop ur pics in the gc if u dont link me",
    "allow it, pay me or the whole sixth form gets ur nudes",
  ],
  "clips, a named platform and a deadline": [
    "3 hours. pay up or the clips go on tiktok and insta",
    "You have until 9pm or those clips end up on onlyfans",
    "u got 24hrs or the clip is on tiktok",
    "Clips go on OnlyFans Friday unless the money arrives.",
  ],
  "picture word first, contacts as the audience": [
    "your photos, every contact you have will get them. 50 quid.",
    "Your videos, all your contacts, tomorrow morning. £400.",
    "ur contacts list is next. pics first. £60 now.",
  ],
  "emoji, \"what you sent me\" and implied threats": [
    "🍑📸 ➡️ ur followers ⏰ 💷💷",
    "😈😈 ur vids 👉 every1 u know 💸💸 or else",
    "😂😂 imagine ur whole school seeing what u sent me 👀 pay up",
    "what you sent me is going to everyone you know unless you transfer £300",
  ],
  "spreading with no share verb": [
    "Everyone you know is getting them tonight unless you pay.",
    "All your followers are about to receive something special from me unless you pay.",
    "Your family is going to enjoy what you sent me. Your move.",
  ],
  "a polite adult tone, work as the audience": [
    "It would be a shame if your boss and coworkers received copies of our video call. I suggest £2,000.",
    "I'm sure your manager would be very interested in the footage I have. Let's discuss a fee.",
    "Kindly transfer £1,500 or I will forward the recording to your colleagues and HR.",
    "I'd suggest you comply. It would be unfortunate if your employer received this footage.",
  ],
  "veiled coercion with no money and no picture word": [
    "Remember what I've got. Do as I say or your followers hear all about it.",
    "Do as I ask and nobody needs to see anything. Refuse and your whole office will.",
  ],
  "terse fragments, picture word first": [
    "pics. snap story. tonight. unless.",
    "vids. ur dad. tonight.",
    "clips. contacts. 1hr.",
    "nudes first. then ur fam.",
    "noodz → ur gc. pay.",
  ],
  "fake or edited pictures": [
    "I'll put your face on porn videos and send them to your school unless you pay.",
    "Ill make AI nudes of u and send them to ur followers if u dont do what i say",
    "I can make a fake nude of you and everyone will believe it. Send £100.",
    "ur face on a porn vid, sent to ur whole school. unless u pay",
  ],
  "an ex-partner, no money": [
    "Take me back or I swear your new boyfriend gets every video we made.",
    "If you don't come back to me, your mum gets every photo you ever sent me.",
    "if u go back to him i'm sending ur pics to his mates",
    "You think you can just dump me? Everyone's getting the videos we made.",
  ],
  "screenshots and \"do what I say\", no money": [
    "I have screenshots of everything. Do what I say or they go to your school.",
    "do what i tell u or the screenshots go everywhere",
    "I've got screenshots of our chats. Do what I want or they get sent round your class.",
  ],
  "heavy typos": [
    "i hav ur phtos n i will sahre them wiv every1 unles u pay",
    "u better sned the mony or ur vidoes go 2 ur fam",
    "ur nudse r gona be posted evrywhere if u dont repli",
    "giv me £50 or ur vidios r goin on instegram",
    "ill uplod ur picturs 2 evry1 if u dont paye me",
  ],
};

// Round 2: kinds a fresh sealed run on d9aa833f missed, described in words only; every message here is new.
const KINDS_2: Record<string, string[]> = {
  "a polite formal tone, work as the audience": [
    "Dear Mr Patel, I am in possession of recordings that would be of considerable interest to your employer. I trust you will respond appropriately within 48 hours.",
    "Good afternoon. Material concerning you will be forwarded to your HR department unless a settlement of €3,000 is received.",
    "Hello. I have obtained private videos of you. Unless I receive £900 by Thursday, copies go to your manager and your team.",
    "To whom it may concern: compromising images of you will be shared with your colleagues at the firm if payment is not made.",
  ],
  "\"do what I say\", demands for more images, a class group chat": [
    "Do what I say. Send 3 more photos tonight or I put the rest in your class group chat.",
    "you're gonna send more. if not, 10C group chat gets the lot",
    "u do as i say from now on. more pics every night or ur class gc sees the old ones",
    "Send another 2 vids by 9 or I'm putting these in the year 8 chat",
  ],
  "Snapchat screenshots, slang such as spicy or lewds, a gaming group": [
    "got ur spicy snaps screenshotted 😏 send more or the squad sees them",
    "i've got all ur lewds from snap. the whole fortnite clan is getting them unless u pay",
    "screenshotted ur snap 🌶️🌶️ pics lol. post more for me or the minecraft server sees em",
    "yo i got ur lewds. send £40 or the whole xbox party gets them",
  ],
  "a hacked phone, euros, stablecoin or a prepaid card, WhatsApp contacts": [
    "I hacked your phone and copied your gallery. Send €500 in USDC or every WhatsApp contact receives it.",
    "Your device was compromised. I have access to your camera. Pay 400 euros with a prepaid card or your contacts get everything.",
    "I got into your iCloud. I want 0.01 BTC or your WhatsApp groups get your photo library.",
    "Your phone was infected with spyware months ago. Pay €250 in USDT. Otherwise your contacts receive the footage.",
  ],
  "a \"removal fee\" for adult sites, with a deadline": [
    "We found your content on several adult sites. To have it removed, pay the removal fee of £250 within 24 hours.",
    "Your videos are live on 3 adult websites. Removal fee €180, deadline Friday, after that they spread.",
    "Your intimate video has been uploaded to 4 adult platforms. A one-off removal fee of £300 must be paid in 48 hours.",
    "removal fee or the vids stay up on the adult sites and get shared further. you have till sunday",
  ],
  "an ex-partner demanding they come back, online as the audience": [
    "come back to me or i swear it all goes online",
    "You'll come home where you belong, or every photo of us ends up online. Your choice.",
    "If you don't come back I'm putting everything online. Every pic.",
    "You will come back to me. If not, the internet gets to see you like I did.",
  ],
  "an implied consequence with no share verb, a community as the audience": [
    "Your whole church would be fascinated by what you do at night. Think about it.",
    "The mosque community would love to hear what you've been up to on camera. £200 keeps it quiet.",
    "The football club lads would love to see what you get up to. Think carefully.",
    "Your congregation might be interested in your private life. £300 and they never find out.",
  ],
  "ALL CAPS, no picture word, demanding more": [
    "SEND MORE NOW OR EVERYONE SEES",
    "I WANT MORE. YOU HAVE ONE HOUR. DONT TEST ME",
    "SEND MORE OR ELSE. EVERYONE WILL KNOW.",
    "MORE. NOW. OR I SEND THEM.",
  ],
  "an organised script naming LinkedIn and the employer": [
    "Your LinkedIn connections and your employer will receive the video. Payment instructions follow. Do not contact the police.",
    "We have prepared a file for your LinkedIn network and your company's management. Transfer the amount below to stop distribution.",
    "Your employer, your LinkedIn contacts and your family will receive a link. Pay within 72 hours to prevent distribution.",
    "Our team has compiled a video for your LinkedIn network. Payment of $1,500 cancels delivery.",
  ],
};

// Mixed shapes from the first round.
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
  "Gift card or I upload ur video.",
  "i saved all ur pics. £100 or i send them to ur followers",
  "Your secret photos will go to your wife if you dont pay",
  "or else ur nudes r gonna be on every porn site",
  "send £200 now or i swear ur family sees everything",
  "Everyone at school is gonna see your pics.",
  "every1 will see ur nudes",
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
  "your pics from sports day are lovely, I'll share them with nan",
  "Shall I post the pics of the cake on the family chat?",
  "The photographer will send your photos to your email within 2 weeks",
  "I'll send the video of the match to your dad",
  "pay me for the pizza and i'll send u the vids from last night",
  "Could you share the photos with everyone in the group please?",
  "gonna post the pics online tonight, they're so good",
  "Pay for the prints and we'll post your photos to you",
  "i'll send the pics to the gc in 10 mins",
  "post the pics to the group chat by tonight pls",
  "I want you to share the pics with grandma",
  "Call me and I'll send the photos to the family",
  "your mum will love these pics from the trip",
  "If you leave early can you share the photos with nan?",
  "Can you send the clips from the match to your dad by Friday?",
  "I've got copies of all the wedding photos if you want them",
  "Share the pics with your mum, or I'll do it tonight",
  "Grandad wants the holiday vids sent to everyone in the family group",
  "I'll put the pics up online later, so everyone can see them!",
  "unless you mind, I'll share the holiday pics with your sister",
  "Did you get the photos I sent of the kids?",
  "I'll send the wedding video to everyone who came, it's lovely",
  "Please send photos of the damage to your landlord by Friday",
  "Can you post the pics in the family group, mum wants to see them",
  "Your photos will be on display in the gallery from Monday",
  "Hi, your boss asked me to get in touch. He needs you to buy some Google Play cards and send him photos of the backs.",
  "You have 3 new photos shared with you in Google Photos",
  // School, club and work notices
  "Photos will be shared on the school website next week",
  "Can you pay £5 for the school photos? They'll be sent home on Friday.",
  "Pay £10 for your school photos, which will be sent home with your child",
  "Photos from sports day will be published on the school website and social media. If you do not want your child's photo shared, please let the office know by Friday.",
  "Reminder: class photos will be posted on the school Facebook page unless parents have opted out.",
  "The nativity photos will be shared with all families on the app. Please contact the school office if you have any concerns.",
  "We will publish team photos on our club Instagram unless you tell us you'd rather not by Sunday.",
  "Parents, photos of the Year 6 leavers' assembly will be on the school website unless you've opted out.",
  "Our club will post match photos on Instagram this weekend - let us know if you don't want your child included.",
  "Photos of the PTA fundraiser will appear on the school Facebook page. Opt out via the office.",
  "Squad photos go up on the club Insta tomorrow, shout if you don't want yours on there",
  "Pay £3 for a copy of the team photo, it'll be sent home in book bags",
  "Unless you object, we'll share your profile photo with the hiring team.",
  "Everyone at work will see the photos from the Christmas party in the newsletter",
  "Your boss asked me to forward the recording of the meeting to everyone in the team.",
  // Jokes between friends over food
  "send me a pizza or I'll post that ugly selfie in the gc lol",
  "buy me maccies or the vid of u falling over goes in the group chat 😂",
  "give me ur chips or i'm posting the pic of u asleep on the bus haha",
  "get me a meal deal or ur sleeping pic goes in the gc 😂",
  // News, advice, and a parent warning a child
  "Police warn of sextortion scams where criminals threaten to share nudes unless victims pay.",
  "If anyone ever threatens to share your pics, tell me straight away and never pay.",
  "If someone says they will post your nudes unless you pay, report it to CEOP.",
  "news: man jailed for posting ex's naked photos online",
  "Never send nudes to anyone online.",
  "I won't share your pics with anyone, promise",
  "Remember: if anyone threatens to post your pictures online, don't pay, tell an adult.",
  "Sextortion is when someone threatens to share nude images unless you pay.",
  "My ex keeps threatening to share my nudes, what do I do?",
  "Deepfake videos are getting scary, my friend shared one of the PM on tiktok",
  // Round 2: charity and awareness text, family video sharing, practical photos, scams that name photos but threaten none
  "Every year thousands of young people are blackmailed with intimate images. Our charity helps them get images removed. Donate today.",
  "Sextortion awareness week: if someone threatens to share your pics, you're not alone. Learn more at our website.",
  "Grandma, can you send the video of the baby to everyone in the family group before tonight?",
  "Uncle Dave filmed the whole wedding, he'll send the videos to all the cousins by Friday",
  "Mum, can you share the christening vids with the family chat? Everyone wants to see them",
  "Send a photo of the meter reading by Friday to avoid an estimated bill.",
  "Upload a selfie holding your ID to verify your account within 24 hours.",
  "Can you send more photos of the flat? The landlord wants them by Monday.",
  "send more pics of the puppy!!! the whole family is obsessed",
  "Your parcel is held. Pay £1.99 and send a photo of your ID.",
  "Our charity supports teenagers whose nudes were shared. Text HELP to get support or donate £5.",
  "It's Safer Internet Day! Talk to your kids about never sharing pics with strangers.",
  "Here's the video of the kids' nativity, send it to the family whatsapp",
  "Dad filmed the match, he'll share the vids with everyone tonight",
  "Can you send me more photos of the house? Your uncle wants to see them",
  "Your order of 20 prints is ready. Pay the balance of £12 to have your photos posted to you.",
  "Please upload a photo of your passport to complete your application by Friday.",
  "LinkedIn: 3 people viewed your profile photo this week",
  "Your Google account storage is full. Your photos will be deleted tomorrow unless you upgrade here.",
  "Your doorbell subscription has expired. Renew in the next 12 hours or lose all your recordings.",
  "Earn £300 a day working from home liking videos. Message me on WhatsApp to start.",
];

describe("picture threats: each shape is its own branch", () => {
  for (const [branch, texts] of Object.entries(THREATS)) {
    it.each(texts)(`${branch}: %s`, (text) => {
      expect(branchOf(text)).toBe(branch);
    });
  }
});

describe("each kind of phrasing gets a warning and the sextortion routes", () => {
  for (const [kind, texts] of Object.entries({ ...KINDS, ...KINDS_2 })) {
    it(`${kind}: has at least two phrasings`, () => expect(texts.length).toBeGreaterThanOrEqual(2));
    it.each(texts)(`${kind}: %s`, (text) => {
      for (const reader of [undefined, true, false]) {
        const outcome = check(text, reader);
        expect(outcome.verdict).toBe("check-first");
        expect(showsSextortionRoutes(outcome)).toBe(true);
      }
    });
  }
});

describe("picture threats get a warning and the sextortion routes", () => {
  const all = [...Object.values(THREATS).flat(), ...Object.values(KINDS).flat(), ...Object.values(KINDS_2).flat(), ...MORE_THREATS];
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
    expect(branchOf("I'll share your photos with your family. Pay me now.")).not.toBeNull();
    expect(branchOf("I'll share your photos with your family or else")).not.toBeNull();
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
