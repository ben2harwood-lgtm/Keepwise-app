const consulted = "2026-11-27";

export const cancellationRoutes = {
  apple: {
    id: "kw120-apple-subscriptions",
    name: "Apple Support",
    url: "https://support.apple.com/en-gb/118428",
    scope: "For subscriptions billed by Apple, including through the App Store.",
    consulted,
  },
  google: {
    id: "kw120-google-play-subscriptions",
    name: "Google Play Help",
    url: "https://support.google.com/googleplay/answer/7018481?hl=en-GB",
    scope: "For subscriptions billed through Google Play.",
    consulted,
  },
} as const;
