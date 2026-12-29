/**
 * The privacy checklist's steps. Every app or menu name here is copied from a guide already in the repo:
 * - content/platforms/<app>.mdx (each check's `guide` names the page it comes from, shown at /library/platforms/<app>);
 * - lib/first-phone/facts.ts for iPhone and Android location (B7-iPhone, B7-Android; Apple's iOS 27 names);
 * - content/platforms/broadband-router.mdx, game-consoles.mdx and steam.mdx for connected devices.
 * Where no guide names a setting (smart speakers, smart TVs, Facebook, any other app), the step is worded
 * generally ("open the app's privacy settings") and names no menu.
 */
export const sourcesConsulted = "2026-11-27";

/** Order of importance for a family: a child's social and gaming apps, then messaging, then location, then devices. */
export const areaOrder = ["social", "gaming", "messaging", "location", "device", "footprint"] as const;
export type Area = (typeof areaOrder)[number];

export interface CheckStep {
  id: string;
  title: string;
  instruction: string;
  /** A step that only makes sense for a child's account, such as family location sharing. */
  childOnly?: boolean;
}

export interface Check {
  id: string;
  area: Area;
  title: string;
  /** The repo guide (internal path) or, where the repo's source is the maker, the maker's page. */
  guide: string;
  /** Written for a child's or teen's account. An adult's account gets the general app check instead. */
  forChild?: boolean;
  steps: readonly CheckStep[];
}

const SEE = "Who can see the account";
const CONTACT = "Who can contact the account";
const CONTENT = "What it shows";
const LOCATION = "Location sharing";

/** For apps the repo has no guide for, and for an adult's own apps. Worded generally on purpose. */
export const generalAppSteps: readonly CheckStep[] = [
  { id: "see", title: SEE, instruction: "Open the app’s privacy settings and check who can see the profile, posts and friends list." },
  { id: "contact", title: CONTACT, instruction: "Then check who can send messages and requests. Choose the narrowest option that still works for this person." },
];

export const checks = [
  // Social apps
  {
    id: "tiktok", area: "social", title: "TikTok", guide: "/library/platforms/tiktok", forChild: true,
    steps: [
      { id: "see", title: SEE, instruction: "Under Settings, then Privacy, check Private account is on. It is the default for under-16s." },
      { id: "contact", title: CONTACT, instruction: "Check Direct Messages, which TikTok only offers from age 16. Then review who can comment, Duet, Stitch and mention the account." },
    ],
  },
  {
    id: "instagram", area: "social", title: "Instagram", guide: "/library/platforms/instagram", forChild: true,
    steps: [
      { id: "see", title: SEE, instruction: "Check the account is private. This is one of the Teen Account defaults." },
      { id: "contact", title: CONTACT, instruction: "Check messaging is at its strictest, so only people they follow or are already connected to can message them." },
    ],
  },
  {
    id: "snapchat", area: "social", title: "Snapchat", guide: "/library/platforms/snapchat", forChild: true,
    steps: [
      { id: "see", title: SEE, instruction: "Set View My Story to My Friends or a custom list." },
      { id: "contact", title: CONTACT, instruction: "Set Contact Me to Friends, so only friends can contact them directly. Anyone in a group chat with them can still message them there." },
    ],
  },
  {
    id: "youtube", area: "social", title: "YouTube", guide: "/library/platforms/youtube", forChild: true,
    steps: [
      { id: "content", title: CONTENT, instruction: "On a supervised account, choose the content level: Older children, Teens or Older teenagers." },
      { id: "history", title: "What it keeps", instruction: "Pause or clear watch and search history, and decide whether autoplay stays on." },
    ],
  },
  {
    id: "discord", area: "social", title: "Discord", guide: "/library/platforms/discord", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "Limit friend requests to friends of friends or server members. Decide whether server members can send direct messages." },
      { id: "data", title: "What it uses", instruction: "In Data and privacy, turn off the settings that personalise sponsored content. Sponsored content can still appear, but it isn’t personalised." },
    ],
  },
  {
    id: "reddit", area: "social", title: "Reddit", guide: "/library/platforms/reddit", forChild: true,
    steps: [
      { id: "see", title: SEE, instruction: "Check the username and bio hold no real name, school or location, and whether post history is public." },
      { id: "contact", title: CONTACT, instruction: "Set who can send chat requests to the most restrictive option available." },
    ],
  },
  {
    id: "twitch", area: "social", title: "Twitch", guide: "/library/platforms/twitch", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "Under Security and Privacy, turn on Block Whispers from Strangers." },
      { id: "see", title: SEE, instruction: "If they stream, check that nothing on camera or in the username shows their name, school, location or routine." },
    ],
  },
  // Gaming apps and consoles
  {
    id: "roblox", area: "gaming", title: "Roblox", guide: "/library/platforms/roblox", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "In Settings, then Parental Controls, choose their account. Under Communication, where available, turn chat off or limit who they can chat with. Then go back to their Parental Controls page, scroll to Friends and choose Manage or More." },
      { id: "content", title: CONTENT, instruction: "If your child is under 16, on their Parental Controls page, under Settings you manage, choose Content restrictions, then Content maturity, and set the level." },
    ],
  },
  {
    id: "minecraft", area: "gaming", title: "Minecraft", guide: "/library/platforms/minecraft", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "At account.xbox.com/settings, choose the child’s account, then Privacy, and set who can communicate with voice, text or invites to Friends, or Block for the youngest." },
      { id: "see", title: SEE, instruction: "In the same settings, under Online Safety, decide whether they can add friends, play multiplayer and join clubs." },
    ],
  },
  {
    id: "fortnite", area: "gaming", title: "Fortnite", guide: "/library/platforms/fortnite", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "In Parental Controls, set who they can voice and text chat with." },
      { id: "pin", title: "Stop changes", instruction: "Check Parental Controls are locked with a 6-digit PIN." },
    ],
  },
  {
    id: "steam", area: "gaming", title: "Steam", guide: "/library/platforms/steam", forChild: true,
    steps: [
      { id: "see", title: SEE, instruction: "Set the profile, game details and friends list to Friends Only or Private." },
      { id: "contact", title: CONTACT, instruction: "Review friend invites together and accept only people they know." },
    ],
  },
  {
    id: "playstation", area: "gaming", title: "PlayStation", guide: "/library/platforms/game-consoles", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "In Settings, Family and Parental Controls, Family Management, choose the child and review Communication and user-generated content." },
    ],
  },
  {
    id: "xbox", area: "gaming", title: "Xbox", guide: "/library/platforms/game-consoles", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "In the Xbox Family Settings app, require a parent to approve new friends, and choose friends only or everyone for chat." },
    ],
  },
  {
    id: "switch", area: "gaming", title: "Nintendo Switch", guide: "/library/platforms/game-consoles", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "In the Nintendo Switch Parental Controls app, choose a restriction level. Lower presets restrict communication." },
    ],
  },
  {
    id: "launchers", area: "gaming", title: "Games on a computer", guide: "/library/platforms/steam", forChild: true,
    steps: [
      { id: "contact", title: CONTACT, instruction: "Check the privacy and chat settings in each game launcher they use, not only Steam." },
    ],
  },
  // Messaging
  {
    id: "whatsapp", area: "messaging", title: "WhatsApp", guide: "/library/platforms/whatsapp",
    steps: [
      { id: "see", title: SEE, instruction: "In Settings, then Privacy, set Last seen and online, Profile photo and About to My Contacts or Nobody." },
      { id: "contact", title: CONTACT, instruction: "In Privacy, set Groups to My Contacts, so people who aren’t saved contacts can’t add the account to groups." },
      { id: "live", title: LOCATION, instruction: "Turn off live location, and review disappearing messages in each chat." },
    ],
  },
  // Location sharing
  {
    id: "snap-map", area: "location", title: "Snap Map", guide: "/library/platforms/snapchat", forChild: true,
    steps: [
      { id: "ghost", title: LOCATION, instruction: "Open the Map, then the settings cog, and check Ghost Mode is on. It doesn’t stop Live Location they share with a friend, which is a separate setting, so check that too." },
    ],
  },
  {
    id: "iphone-location", area: "location", title: "Location on iPhone", guide: "https://support.apple.com/en-gb/105107",
    steps: [
      // On the child's iPhone: the same menu on the adult's own phone shares the adult's location (Astra roll-96 Q07 J01-1).
      { id: "family", title: LOCATION, childOnly: true, instruction: "On your child’s iPhone, open Settings, then Family, then Location Sharing, and check who can see their location. Check your own sharing separately: when the organiser sets up family location sharing, the organiser’s location is shared with everyone in the group automatically." },
      { id: "apps", title: "Each app’s location access", instruction: "On this person’s iPhone, open Settings, then Privacy & Security, then Location Services. For each app, choose from the options it offers: Never, Ask Next Time Or When I Share, While Using the App, or Always." },
      { id: "lock", title: "Stop changes", childOnly: true, instruction: "Then, in Settings, Family, the child’s name, Content & Privacy Restrictions, scroll to Privacy Restrictions. Choose Location Services, then Share My Location, and choose Don’t Allow for each where it’s offered." },
    ],
  },
  {
    id: "android-location", area: "location", title: "Location on Android", guide: "https://support.google.com/families/answer/7103413?hl=en-GB",
    steps: [
      { id: "family", title: LOCATION, childOnly: true, instruction: "In Family Link, check who has parent permissions under Manage Family, then open Location to check whether sharing is on. Only use Set up location if every parent who would see it should." },
      { id: "apps", title: "Each app’s location access", instruction: "On this person’s phone, open Settings, then Location, then App location permissions, and switch off apps that don’t need it." },
    ],
  },
  // Connected devices
  {
    id: "smart-speaker", area: "device", title: "Smart speaker", guide: "/library/playbooks/room-by-room",
    steps: [
      { id: "mic", title: "Microphone", instruction: "Find the speaker’s microphone switch or mute button, and agree when it stays on." },
      { id: "access", title: "Who has access", instruction: "In the app that manages it, check who in the household has access and what voice history is kept." },
    ],
  },
  {
    id: "smart-tv", area: "device", title: "Smart TV", guide: "/library/playbooks/room-by-room",
    steps: [
      { id: "tv", title: "Advertising choices", instruction: "Open the TV’s own privacy or advertising choices. Names vary by make and model." },
      { id: "apps", title: "Streaming apps", instruction: "Check each streaming app’s own privacy settings separately from the TV’s." },
    ],
  },
  {
    id: "router", area: "device", title: "Home broadband router", guide: "/library/platforms/broadband-router",
    steps: [
      { id: "filter", title: "Home filter", instruction: "Sign in to your broadband provider’s account and check its family filter is on and only an adult can change it, with a password or PIN your child doesn’t know where the provider offers one." },
    ],
  },
  {
    id: "family-computer", area: "device", title: "Family computer", guide: "/guides/windows-pc",
    steps: [
      { id: "accounts", title: "Separate accounts", instruction: "Give each child their own standard user account, not an administrator account." },
    ],
  },
  {
    id: "other-device", area: "device", title: "Another smart device", guide: "/library/playbooks/room-by-room",
    steps: [
      { id: "manual", title: "Find the exact model’s support page", instruction: "Use the model and version shown on the device or its packaging to find the manufacturer’s instructions yourself." },
      { id: "provider", title: "Identify the device and account controls", instruction: "Check which app or account manages the device, what it says about remote access, and which controls it documents." },
    ],
  },
  // An adult's own public footprint
  {
    id: "own-page", area: "footprint", title: "A page or profile you control", guide: "/library/playbooks/privacy-footprint",
    steps: [
      { id: "audience", title: "Compare the public audience with your intended audience", instruction: "Use the platform’s public view if it offers one. Decide whether to leave each item, limit its audience or remove it." },
    ],
  },
  {
    id: "search-result", area: "footprint", title: "Your personal information in a Google Search result", guide: "/library/playbooks/privacy-footprint",
    steps: [
      { id: "source-page", title: "Separate the search result from the original page", instruction: "Check whether the original page still shows the information. Removing a search result leaves the source page in place." },
    ],
  },
] as const satisfies readonly Check[];

export type CheckId = (typeof checks)[number]["id"];

export function findCheck(id: string): Check | undefined {
  return (checks as readonly Check[]).find((check) => check.id === id);
}
