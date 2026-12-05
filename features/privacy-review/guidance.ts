export const sourcesConsulted = "2026-11-27";

export const reviewSources = {
  "h8-whatsapp": {
    title: "WhatsApp privacy settings",
    href: "https://faq.whatsapp.com/3307102709559968/",
  },
  "h8-apple-location": {
    title: "Apple’s iPhone guide for iOS 26",
    href: "https://support.apple.com/en-gb/guide/iphone/iph3dd5f9be/26/ios/26",
  },
  "h8-google-ads": {
    title: "Google’s My Ad Centre help",
    href: "https://support.google.com/My-Ad-Center-Help/answer/12155656?hl=en-GB",
  },
  "h8-ico-erasure": {
    title: "The ICO’s guidance on asking for data deletion",
    href: "https://ico.org.uk/for-the-public/your-right-to-get-your-data-deleted/",
  },
  "h8-google-removal": {
    title: "Google’s help for removing personal information from Search",
    href: "https://support.google.com/websearch/answer/12719076?hl=en-GB",
  },
  "h8-nest-camera": {
    title: "Google’s Nest camera and doorbell audio settings",
    href: "https://support.google.com/googlehome/answer/9218407?hl=en-GB",
  },
  "h8-nest-members": {
    title: "Google’s sharing guidance for Nest camera video",
    href: "https://support.google.com/googlehome/answer/9227530?hl=en-GB",
  },
  "h8-nest-speaker": {
    title: "Google’s Nest Mini microphone instructions",
    href: "https://support.google.com/googlehome/answer/7212130?hl=en-GB",
  },
  "h8-samsung-tv": {
    title: "Samsung UK’s Smart TV information",
    href: "https://www.samsung.com/uk/tvs/smart-tv/smart-hub-and-apps/",
  },
  "h8-ncsc-devices": {
    title: "The NCSC’s guidance for smart devices in the home",
    href: "https://www.ncsc.gov.uk/guidance/smart-devices-in-the-home",
  },
} as const;

type SourceId = keyof typeof reviewSources;

export const reviewGroups = {
  settings: "Account and phone settings",
  footprint: "Your public footprint",
  connected: "Connected home",
} as const;

export interface ReviewTask {
  id: string;
  title: string;
  instruction: string;
}

interface ReviewGuide {
  id: string;
  group: keyof typeof reviewGroups;
  title: string;
  applies: string;
  limits: string;
  sources: readonly SourceId[];
  tasks: readonly ReviewTask[];
}

export const reviews = [
  {
    id: "whatsapp",
    group: "settings",
    title: "WhatsApp profile and group invitations",
    applies: "Your own adult WhatsApp account on Android or iPhone when Settings has a Privacy menu. The app version is unknown here; menu names and availability may differ.",
    limits: "Profile visibility and group invitations are separate controls. Changing them leaves other contact routes and previously shared copies outside this review.",
    sources: ["h8-whatsapp"],
    tasks: [
      { id: "profile", title: "Review who can see your profile", instruction: "Open Settings, then Privacy. Look at the audiences shown for Profile Photo, About and Last Seen. Decide whether each audience matches what you intend to share." },
      { id: "invitations", title: "Review who can add you to groups", instruction: "In Privacy, check the Groups setting and its current audience. If you do not see the same options, use the provider’s guidance for your account." },
    ],
  },
  {
    id: "iphone-location",
    group: "settings",
    title: "App location on iPhone",
    applies: "An iPhone you manage running iOS 26. Use the guide for your own iOS version if it differs.",
    limits: "This reviews one app’s phone permission. It leaves previously shared location, an app’s own sharing options and other devices outside the review.",
    sources: ["h8-apple-location"],
    tasks: [
      { id: "access", title: "Review one app’s access to location", instruction: "In Settings, open Privacy & Security, then Location Services. Select an app and compare the permission shown with when you actually need it to use your location." },
      { id: "precision", title: "Review location precision where shown", instruction: "If the app offers Precise Location, decide whether it needs your exact location or whether approximate location would be enough." },
    ],
  },
  {
    id: "google-ads",
    group: "settings",
    title: "Google ad personalisation",
    applies: "Your own signed-in adult Google Account on the web, where My Ad Centre shows a personalised ads control. The current web version and account availability are unknown here.",
    limits: "Other ad providers have separate settings. Ads can still appear with personalisation off. Signed-out settings follow a separate route.",
    sources: ["h8-google-ads"],
    tasks: [
      { id: "scope", title: "Check which account you are reviewing", instruction: "Open My Ad Centre from Google’s help page. Establish which account you are signed into without entering it here." },
      { id: "preference", title: "Review the personalised ads choice", instruction: "Read the current choice and Google’s explanation of what changing it would affect. If the control is unavailable for your account, record that as unknown." },
    ],
  },
  {
    id: "own-page",
    group: "footprint",
    title: "A page or profile you control",
    applies: "Public material about you on your own page, post or adult account that you manage. Review only your own exposure, never another person’s private information.",
    limits: "A change to the original leaves copies, shared screenshots and search snippets to be checked separately.",
    sources: ["h8-google-removal"],
    tasks: [
      { id: "audience", title: "Compare the public audience with your intended audience", instruction: "Use the platform’s public view if it offers one. Review the visibility of one item you control and decide whether to leave it, limit its audience or remove it through that service." },
      { id: "source", title: "Recheck what the original page shows", instruction: "If you changed it, review the original public page separately. If a search result still shows old material, check the search provider’s refresh route." },
    ],
  },
  {
    id: "publisher",
    group: "footprint",
    title: "Your information on another organisation’s site",
    applies: "Personal information about you that you already know is published by a UK organisation. This checklist is for your own exposure.",
    limits: "The organisation considers the request under its applicable rules and may decline. Removal is not guaranteed. Copies elsewhere can remain.",
    sources: ["h8-ico-erasure"],
    tasks: [
      { id: "publisher-route", title: "Find the organisation’s own request route", instruction: "Find its official privacy or contact page yourself. Note which item you are asking it to review outside this checklist." },
      { id: "follow-up", title: "Keep the reply and plan a follow-up", instruction: "If you choose to make a request, send it through that organisation’s route. Make a separate note to check the original page again after the organisation responds." },
    ],
  },
  {
    id: "search-result",
    group: "footprint",
    title: "Your personal information in a Google Search result",
    applies: "An existing Google Search result about you. Check Google’s eligibility and account requirements before using its routes.",
    limits: "Removing a Search result leaves the source page in place. Removal is not guaranteed. Google decides what qualifies, and other search services may still list it.",
    sources: ["h8-google-removal", "h8-ico-erasure"],
    tasks: [
      { id: "source-page", title: "Separate the search result from the original page", instruction: "Check whether the original page still shows the information. If it does, decide separately whether to contact the publisher through its official route." },
      { id: "search-route", title: "Choose a Google request route", instruction: "Use Google’s guidance for information still showing in Search. If the source changed already, check the route to refresh an outdated result. Confirm what changed yourself if Google responds." },
    ],
  },
  {
    id: "nest-camera",
    group: "connected",
    title: "Nest Cam (indoor, wired)",
    applies: "Your own Nest Cam (indoor, wired) in Google Home on Android or iPhone, where you manage the selected Home and the camera tile shows Audio. The app version and account availability are unknown here.",
    limits: "The microphone, recording and access to stored history are separate. History depends on the device and plan. Any unlisted access stays unknown in this checklist.",
    sources: ["h8-nest-camera", "h8-nest-members"],
    tasks: [
      { id: "audio", title: "Review the camera microphone and recording separately", instruction: "Find the camera in Google Home, then its settings and Audio. Compare the microphone and audio recording choices. Google says turning off audio recording can still leave audio available in a live stream if the microphone remains on." },
      { id: "members", title: "Review who can use the Home", instruction: "Check who has access in the provider’s Home settings and what that access includes. Discuss intended access with authorised household members before changing a shared setting." },
    ],
  },
  {
    id: "nest-mini",
    group: "connected",
    title: "Nest Mini speaker (2nd generation)",
    applies: "The second-generation Google Nest Mini you manage, with a microphone switch on the side. Use your manual if the speaker differs.",
    limits: "The switch controls this speaker’s microphone. Provider account history, other household speakers and retained recordings need separate checks.",
    sources: ["h8-nest-speaker"],
    tasks: [
      { id: "switch", title: "Identify the speaker’s microphone switch", instruction: "Locate the side switch shown in Google’s guide and agree when the household expects voice features to be available." },
      { id: "history", title: "Separate the device switch from account history", instruction: "Use the provider’s settings for the account linked to the speaker to review any available history controls separately. Record unknown here if you cannot access them." },
    ],
  },
  {
    id: "samsung-tv",
    group: "connected",
    title: "Samsung Smart TV advertising choices",
    applies: "A UK Samsung Smart TV you manage that displays Privacy Choices or an advertising choice in device settings. Availability varies by model, year and region.",
    limits: "The described choice concerns interest-based ads on the TV. Generic ads can still appear, and streaming apps have separate privacy choices.",
    sources: ["h8-samsung-tv"],
    tasks: [
      { id: "tv-choice", title: "Look for the TV’s advertising choice", instruction: "Check whether the TV offers Privacy Choices or a relevant device setting. Check Samsung’s model-specific help if what you see differs." },
      { id: "app-choice", title: "Review streaming app choices separately", instruction: "Choose one streaming service you use. Check its own privacy information and controls separately from the TV’s setting." },
    ],
  },
  {
    id: "other-device",
    group: "connected",
    title: "Another smart device",
    applies: "A connected device you are authorised to manage whose model or settings are outside the guides above.",
    limits: "No model-specific setting is assumed. The manufacturer and any linked service may each have access or separate settings.",
    sources: ["h8-ncsc-devices"],
    tasks: [
      { id: "manual", title: "Find the exact model’s support page", instruction: "Use the model and version shown on the device or its packaging to find the manufacturer’s instructions yourself. Keep those details outside this checklist." },
      { id: "provider", title: "Identify the device and account controls", instruction: "Check which app or account manages the device, what it says about remote access, and which controls it documents. Mark missing or unclear settings as unknown." },
    ],
  },
] as const satisfies readonly ReviewGuide[];

export type Review = (typeof reviews)[number];
