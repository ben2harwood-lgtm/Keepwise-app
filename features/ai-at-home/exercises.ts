export const projects = {
  story: {
    title: "Finish a story on paper",
    prompt: "An invented robot called Pip finds a box of seeds on the Moon. Give two endings for a short story.",
    reply: "Pip plants the seeds outside, where they grow overnight. Or Pip carries them into a greenhouse and tests what they need to grow.",
    discuss: "Pick an ending and improve it together. Which detail belongs to the story, and which would you check if you were writing a science explanation?",
  },
  poster: {
    title: "Make a poster for an invented club",
    prompt: "Suggest two lines for a poster for the imaginary Bramble Bay Kite Club. Use these made-up details only: Saturday at noon, Willow Field, bring a kite.",
    reply: "Kites at Willow Field on Saturday at noon. Bring your kite and enjoy free refreshments.",
    discuss: "Circle any detail the reply added. Make a new poster on paper with the three supplied details and say which words came from your family.",
  },
} as const;

export const claimChecks = {
  source: "Find who first made the claim",
  context: "Check the date and what was left out",
  independent: "Look for another source with its own evidence",
} as const;

export const claims = {
  library: {
    title: "A library closure message",
    message: "A forwarded post says, “Bramble Bay Library is closing for good. Share this now.”",
    checks: {
      source: "The post is a crop of an unsigned picture. It links to no original announcement. In real life, go directly to the library’s own site or contact the library.",
      context: "The full fictional notice says the library closed on one afternoon for repairs. It was written six months ago.",
      independent: "A fictional local paper covered the afternoon closure last year. It gives no evidence of a permanent closure.",
    },
    supported: "The evidence here supports a past one-afternoon closure. The broader claim remains unconfirmed.",
  },
  fair: {
    title: "A photo of a crowded fair",
    message: "An account posts a photo captioned “Saturday’s Bramble Bay fair broke its attendance record.”",
    checks: {
      source: "The page is a fan account. The photo is credited to the organiser, but the caption contains no attendance figure.",
      context: "The organiser’s fictional archive dates the photo to the previous year. A busy photo cannot establish how many people attended this Saturday.",
      independent: "A fictional radio station repeats the caption and links back to the same post. It offers no independent count.",
    },
    supported: "This photo cannot establish this year’s turnout. A count from the organiser and independent reporting would be more informative.",
  },
} as const;
