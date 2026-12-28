import { validDay } from "../../contracts/primitives";
import type { CheckedSource } from "../_kit/checked";

/** Official ways to ask. Correct a line here when its page changes, then move `checkedOn` once all have been read again. */
export const checkedOn = "2026-12-22";

export const sources = {
  "pub-google-images-under-18": { label: "Remove pictures of under-18s from Google", publisher: "Google", href: "https://support.google.com/websearch/answer/10949130?hl=en-GB", supports: "A child, parent or relative can ask; it covers Google Search results, not the website itself." },
  "pub-google-images-form": { label: "Google’s picture removal form", publisher: "Google", href: "https://support.google.com/websearch/contact/content_removal_form", supports: "Someone asking for another person must have their permission or authority.", checkedOn: "2026-12-27" },
  "pub-google-personal-info": { label: "Remove personal details from Google", publisher: "Google", href: "https://support.google.com/websearch/answer/9673730?hl=en-GB", supports: "Asking for results showing an address, phone number, email or ID to be removed." },
  "pub-google-results-about-you": { label: "Results about you", publisher: "Google", href: "https://support.google.com/websearch/answer/12719076?hl=en-GB", supports: "A tool for over-18s, in some countries, that finds and asks to remove results with contact details." },
  "pub-google-refresh": { label: "Refresh old Google results", publisher: "Google", href: "https://support.google.com/websearch/answer/6349986?hl=en-GB", supports: "Updating results after a page has changed or gone." },
  "pub-bing-request": { label: "Ask Bing to block results in Europe", publisher: "Microsoft", href: "https://www.bing.com/webmaster/tools/eu-privacy-request", supports: "UK residents can ask, a parent can ask for a child, and there's no promise of removal." },
  "pub-192": { label: "192.com removal form", publisher: "192.com", href: "https://www.192.com/c01/new-request/", supports: "Removal for yourself or immediate family; confirm by email; one form for each address." },
  "pub-open-register": { label: "Opt out of the open register", publisher: "GOV.UK", href: "https://www.gov.uk/electoral-register/opt-out-of-the-open-register", supports: "Anyone can opt out and it doesn't affect the right to vote." },
  "pub-anonymous-registration": { label: "Register to vote anonymously", publisher: "GOV.UK", href: "https://www.gov.uk/government/publications/register-to-vote-anonymously-paper-form", supports: "For people worried about their safety; keeps a name and address off the register; Northern Ireland has its own rules." },
  "pub-domestic-abuse": { label: "Domestic abuse: how to get help", publisher: "GOV.UK", href: "https://www.gov.uk/guidance/domestic-abuse-how-to-get-help", supports: "Helplines for England, Scotland and Northern Ireland, and calling 999 in immediate danger." },
  // GOV.UK's page above gave the wrong number for Wales on 22 December 2026, so Wales has its own link.
  "pub-live-fear-free": { label: "Live Fear Free helpline", publisher: "Welsh Government", href: "https://www.gov.wales/live-fear-free/contact-live-fear-free", supports: "Free, 24-hour helpline for Wales, by phone, chat, text or email." },
  "pub-ico-erasure": { label: "Your right to get your data deleted", publisher: "ICO", href: "https://ico.org.uk/for-the-public/your-right-to-get-your-data-deleted/", supports: "How to ask, one calendar month to answer, when it can be longer or refused, and how to complain." },
  "pub-ico-children-rights": { label: "What rights children have", publisher: "ICO", href: "https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/children-and-the-uk-gdpr/what-data-protection-rights-do-children-have/", supports: "The right belongs to the child, and when a parent can use it for them." },
  "pub-ico-school-photos": { label: "Photos in schools", publisher: "ICO", href: "https://ico.org.uk/for-the-public/schools/photos/", supports: "Photos taken by schools and by other parents; asking the account owner first." },
  "pub-dfe-photos": { label: "Photos and videos in schools", publisher: "Department for Education", href: "https://www.gov.uk/guidance/data-protection-in-schools/taking-and-using-photos-and-videos-and-using-cctv-in-schools", supports: "Consent can be withdrawn at any time; families can ask to opt out; some uses can continue." },
  "pub-facebook-photo": { label: "Ask Facebook to remove a photo of your child", publisher: "Meta", href: "https://www.facebook.com/help/428478523862899", supports: "Reporting a photo that breaks your child's privacy." },
  "pub-instagram-parents": { label: "Instagram’s tips for parents", publisher: "Meta", href: "https://help.instagram.com/154475974694511", supports: "Lists how to report an image of your child you want removed." },
  "pub-youtube-privacy": { label: "YouTube privacy complaints", publisher: "Google", href: "https://support.google.com/youtube/answer/142443?hl=en-GB", supports: "Asking for a video to be removed; the person must be identifiable." },
  "pub-tiktok-privacy": { label: "TikTok privacy report", publisher: "TikTok", href: "https://www.tiktok.com/legal/report/privacy", supports: "Form for reporting a privacy problem." },
  "pub-internet-archive": { label: "Ask the Internet Archive to remove a page", publisher: "Internet Archive", href: "https://help.archive.org/help/how-do-i-request-to-remove-something-from-archive-org/", supports: "Requests are made by email and aren't always agreed." },
} satisfies Record<string, CheckedSource>;
export type SourceId = keyof typeof sources;

export const SEARCHES = [
  { id: "name", text: "Their first name and surname, inside quotation marks", example: "“First Surname”" },
  { id: "town", text: "Their name and your town", example: "“First Surname” Anytown" },
  { id: "club", text: "Their name and a club, team or school", example: "“First Surname” swimming" },
  { id: "username", text: "Any username they use for games or social media", example: "“username”" },
  { id: "phone", text: "Your own phone number, then your own email address", example: "“07700 900000”" },
  { id: "address", text: "Your house number, street and postcode", example: "“1 Example Road”" },
  { id: "profiles", text: "Your own social media, looked at while signed out", example: null },
] as const;

export const LETTERS = {
  school: {
    title: "Message to a school or club",
    text: `Hello,

My child's [name, photo, video or other details] can be seen at [web address, or where you saw it].

Please take this down and tell me when that's done. If you need to keep any of it, please tell me what and why.

[For photos and videos: I'd also like to change our photo choices, so that you don't use pictures of (first name) on (your website / social media / printed material) from now on.]

Thank you,
[your name]`,
  },
  friend: {
    title: "Message to family or a friend",
    text: `Hi [name], could you please take down the picture of [child's first name]? We're trying to keep pictures of them off public pages. Next time, could you check with us first? Thank you.`,
  },
  listing: {
    title: "Request to take one detail off a page",
    text: `Hello,

Please remove [my address / my phone number / my child's name or school / another detail] from public view at [web address].

[For a child: I'm their parent or guardian, and I'm asking on their behalf.]

Please leave my account and the rest of my information as they are.

Please tell me when that's done. If you can't do it, please tell me why.

Thank you,
[your name]`,
  },
  company: {
    title: "Request to a website or company",
    text: `Hello,

Please delete [my whole account / only this information: say what]. It's about [me / my child, first name]. You can find it at [web address or account username].

I'm asking under the right to erasure in UK data protection law. [For a child: I'm their parent or guardian, and I'm asking on their behalf because (they've asked me to / they're too young to do this themselves).]

Please reply within one calendar month to say what you've deleted. If you're refusing any part of this, please tell me why.

Thank you,
[your name]`,
  },
  chase: {
    title: "Reminder if nobody answers",
    text: `Hello,

I wrote to you on [date] asking you to [delete / take down] information about [me / my child, first name]. You can find it at [web address or account username].

I haven't had an answer. Please reply within 14 days. If I don't hear from you, I may complain to the ICO, the UK's data protection regulator.

Thank you,
[your name]`,
  },
} as const;
export type LetterId = keyof typeof LETTERS;

export interface Route {
  id: string;
  label: string;
  title: string;
  steps: { text: string; source?: SourceId }[];
  /** What the route can't do. */
  limits: string[];
  letter?: LetterId;
  sources: SourceId[];
}

export const routes: Route[] = [
  {
    id: "school", label: "A school or club’s page", title: "A photo or details on a school or club’s page",
    steps: [
      { text: "Send the message below to the school office, or the person who runs the club’s page." },
      { text: "Ask to see your photo choices, and change them if they’re out of date. If the school relied on your consent, you can withdraw it at any time." },
      { text: "Once it’s gone, ask Google to refresh the old result.", source: "pub-google-refresh" },
    ],
    limits: ["A school may still be able to use some photos, for example on an ID card. It should explain why."],
    letter: "school", sources: ["pub-dfe-photos", "pub-ico-school-photos"],
  },
  {
    id: "friend", label: "A photo a relative or friend posted", title: "A photo a relative or friend posted",
    steps: [
      { text: "Ask them privately. It’s usually the quickest way." },
      { text: "Ask them to check who can see their other posts too." },
    ],
    limits: ["If the account is private and it’s a personal post, data protection law probably doesn’t apply. You’re relying on a friendly yes.", "If the post is public, the law may apply. The ICO, the UK’s data protection regulator, suggests asking the person, allowing a month, then complaining to it, though it may do no more than contact them."],
    letter: "friend", sources: ["pub-ico-school-photos"],
  },
  {
    id: "app", label: "A post by someone you can’t ask, or who said no", title: "A post on a social media app",
    steps: [
      { text: "Facebook has a page for photos of your child. Depending on their age, your child may need to report it themselves.", source: "pub-facebook-photo" },
      { text: "Instagram’s tips for parents explain how to report an image of your child.", source: "pub-instagram-parents" },
      { text: "YouTube takes privacy complaints about videos.", source: "pub-youtube-privacy" },
      { text: "TikTok has a privacy report form.", source: "pub-tiktok-privacy" },
    ],
    limits: ["Each app decides by its own rules. Say how someone could tell it’s your child, including from their name or voice."],
    sources: ["pub-facebook-photo", "pub-instagram-parents", "pub-youtube-privacy", "pub-tiktok-privacy"],
  },
  {
    id: "address", label: "Your address or phone number", title: "Your address or phone number",
    steps: [
      { text: "If someone finding your address could put you at risk, look at registering to vote anonymously first. Your name and address then stay off both the full register and the open one. You’ll need to send evidence and renew it, and Northern Ireland has its own process.", source: "pub-anonymous-registration" },
      { text: "On 192.com, fill in the removal form for yourself or your immediate family. Use a separate form for each address, and click the link it emails you.", source: "pub-192" },
      { text: "Opt out of the open register, which anyone can buy. You’ll stay on the full register, and it won’t affect your right to vote.", source: "pub-open-register" },
      { text: "For any other site, look for its own removal page. If there isn’t one, check you’re on the real site, find its contact details there and send the request below." },
      { text: "Ask Google to remove results that show your address, phone number or email.", source: "pub-google-personal-info" },
    ],
    limits: [
      "Opting out doesn’t remove copies that companies already have.",
      "In Northern Ireland, the open register is called the edited register, and the Electoral Office for Northern Ireland runs it.",
    ],
    letter: "listing", sources: ["pub-192", "pub-open-register", "pub-anonymous-registration", "pub-google-personal-info", "pub-ico-erasure"],
  },
  {
    id: "account", label: "An old account or profile", title: "An old account or profile",
    steps: [
      { text: "If anyone has threatened or abused you or your child, get advice before you delete anything." },
      { text: "If the account is yours, or you have permission to close it, delete it from its own settings. First check what you’d lose, such as things you’ve bought, or other accounts that use it to sign in." },
      { text: "If the account is yours, or you have permission to ask, but you can’t get in, send the company the request below." },
      { text: "Leave out passwords. Check the email address is the company’s own. It may ask for proof of who you are, so send only what it needs." },
    ],
    limits: ["A company can refuse in some cases, but it has to tell you why."],
    letter: "company", sources: ["pub-ico-erasure", "pub-ico-children-rights"],
  },
  {
    id: "search", label: "Something in search results", title: "Something in search results",
    steps: [
      { text: "If it doesn’t put anyone at risk, ask the website to remove it first. You can use the message below. Search engines only hide a result. The page itself stays up." },
      { text: "For an ordinary picture of someone under 18 on a page or account you don’t manage, use Google’s form. These steps are only for ordinary pictures. For nude or sexual pictures, stop and follow the first red box on this page. The child in the picture can ask, or a parent or relative authorised to act for them. It needs the address of the picture itself, not the page it’s on.", source: "pub-google-images-under-18" },
      { text: "Adults can use Google’s “Results about you” to look for their own contact details, where it’s available.", source: "pub-google-results-about-you" },
      { text: "Bing has its own form. A parent can fill it in for a child. It asks for full names and proof, and covers searches for a name.", source: "pub-bing-request" },
      { text: "If the page has already gone, ask Google to refresh the result.", source: "pub-google-refresh" },
      { text: "Old copies can stay on the Internet Archive, which takes requests by email.", source: "pub-internet-archive" },
    ],
    limits: ["Search engines can say no, for example if a page is news or of public interest."],
    letter: "listing",
    sources: ["pub-google-images-under-18", "pub-google-images-form", "pub-google-results-about-you", "pub-bing-request", "pub-google-refresh", "pub-internet-archive"],
  },
];

/** The same date next month, or the last day of that month if it's shorter. */
export function oneMonthAfter(day: string): string | null {
  if (!validDay(day)) return null;
  const [year, month, date] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date, last))).toISOString().slice(0, 10);
}
