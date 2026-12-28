import type { CheckedSource } from "../_kit/checked";

/**
 * What each company says, for families in the UK. Every line comes from the sources listed with that app.
 * When a page changes, correct the line here, then move `checkedOn` once every app has been read again.
 */
export const checkedOn = "2026-12-22";

const CSM = "https://institute.commonsensemedia.org/risk-assessments";

export const sources = {
  "ai-chatgpt-age": { label: "Is ChatGPT safe for all ages?", publisher: "OpenAI", href: "https://help.openai.com/en/articles/8313401-is-chatgpt-safe-for-all-ages", supports: "Not for under-13s; a parent's consent is needed from 13 to 18." },
  "ai-chatgpt-parental-controls": { label: "Managing parental controls in ChatGPT", publisher: "OpenAI", href: "https://help.openai.com/en/articles/12315553-managing-parental-controls-in-chatgpt", supports: "Linking accounts, quiet hours, features a parent can turn off, safety notifications, and what a parent can't see." },
  "ai-chatgpt-teens": { label: "ChatGPT for Teens", publisher: "OpenAI", href: "https://help.openai.com/en/articles/20001421-chatgpt-for-teens", supports: "The teen version applies automatically to accounts OpenAI believes belong to under-18s." },
  "ai-gemini-families": { label: "Guide your child’s Gemini Apps experience", publisher: "Google", href: "https://support.google.com/families/answer/16109150?hl=en-GB", supports: "Gemini Apps aren't available to supervised accounts in the UK." },
  "ai-gemini-school": { label: "Gemini for schools", publisher: "Google", href: "https://edu.google.com/intl/ALL_uk/ai/gemini-for-education/", supports: "Pupils of any age can use Gemini with a school account if the school has switched it on.", checkedOn: "2026-12-27" },
  "ai-gemini-signed-out": { label: "What you need to use Gemini Apps", publisher: "Google", href: "https://support.google.com/gemini/answer/13278668?hl=en-GB", supports: "Some features of the Gemini web app work without signing in." },
  "ai-family-link-web": { label: "Chrome and your child’s Google Account", publisher: "Google", href: "https://support.google.com/families/answer/7087030?hl=en", supports: "In Family Link, choose the child, then Controls, then Google Chrome and Web, to allow or block sites." },
  "ai-google-account-age": { label: "Age requirements on Google Accounts", publisher: "Google", href: "https://support.google.com/accounts/answer/1350409?hl=en-GB", supports: "13 is the youngest age to manage your own Google Account in the UK." },
  "ai-copilot-young-people": { label: "Copilot for young people", publisher: "Microsoft", href: "https://support.microsoft.com/en-gb/privacy/microsoft-copilot/young-people", supports: "Minimum age of 13, differences for young people, and what parents can block or limit." },
  "ai-microsoft-agreement": { label: "Microsoft Services Agreement", publisher: "Microsoft", href: "https://www.microsoft.com/en-gb/servicesagreement", supports: "For anyone under the age of majority, a parent or legal guardian agrees to the terms on their behalf.", checkedOn: "2026-12-28" },
  "ai-family-safety-block-apps": { label: "Block or unblock apps with Family Safety", publisher: "Microsoft", href: "https://support.microsoft.com/en-gb/family-safety/block-or-unblock-apps-with-microsoft-family-safety", supports: "How to block an app, and that it's repeated for each app and device." },
  "ai-meta-terms": { label: "Meta AI terms", publisher: "Meta", href: "https://www.facebook.com/legal/ai-terms", supports: "Nobody under 13 may use Meta's AIs." },
  "ai-meta-parent-insights": { label: "What parents can see about Meta AI", publisher: "Meta", href: "https://about.fb.com/news/2026/04/helping-parents-understand-conversations-their-teens-are-having-with-ai/", supports: "Parents who supervise a Teen Account see topics from the past seven days, not conversations; extended to the Meta AI app in October 2026." },
  "ai-meta-parent-alerts": { label: "Alerts to parents about distress", publisher: "Meta", href: "https://about.fb.com/news/2026/07/keeping-parents-informed-teens-distress-conversations-meta-ai/", supports: "Supervising parents are told if a chat on Instagram suggests a risk of suicide or self-harm; rolling out on Facebook and Messenger from October 2026." },
  "ai-meta-characters": { label: "Meta’s approach to teens and AI", publisher: "Meta", href: "https://about.fb.com/news/2025/10/teen-ai-safety-approach/", supports: "Meta said in January 2026 that it would pause teens' access to AI characters." },
  "ai-whatsapp-teens": { label: "WhatsApp’s controls for parents of teens", publisher: "WhatsApp", href: "https://blog.whatsapp.com/new-controls-to-help-parents-guide-their-teens-on-whatsapp", supports: "Announced on 30 September 2026: parents can choose a stricter Meta AI setting for a teen.", checkedOn: "2026-12-26" },
  "ai-whatsapp-managed": { label: "WhatsApp’s parent-managed accounts", publisher: "WhatsApp", href: "https://blog.whatsapp.com/introducing-parent-managed-accounts-on-whatsapp", supports: "A special account for pre-teens that a parent sets up and manages, arriving gradually.", checkedOn: "2026-12-26" },
  "ai-snapchat-terms": { label: "Snap terms of service", publisher: "Snap", href: "https://www.snap.com/terms?lang=en-GB", supports: "The services, My AI included, aren't directed to under-13s." },
  "ai-snapchat-my-ai": { label: "Limit my teen’s access to My AI", publisher: "Snap", href: "https://help.snapchat.com/hc/en-gb/articles/22628526282772-How-do-I-limit-my-teen-s-access-to-My-AI", supports: "A parent can disable My AI from Family Centre." },
  "ai-character-terms": { label: "Character.AI terms of service", publisher: "Character.AI", href: "https://character.ai/tos", supports: "Under-16s in the UK aren't authorised to use the service." },
  "ai-character-under-18": { label: "Changes for under-18s", publisher: "Character.AI", href: "https://blog.character.ai/an-update-on-changes-to-our-under-18-experience/", supports: "Open-ended chat removed for under-18s, starting in the US with other markets to follow." },
  "ai-character-reading-mode": { label: "What is Reading Mode?", publisher: "Character.AI", href: "https://support.character.ai/hc/en-us/articles/51795669396763-What-is-Reading-Mode", supports: "People verified as under 18 can browse content but chat isn't available.", checkedOn: "2026-12-26" },
  "ai-character-new-owner": { label: "Questions about the new owner", publisher: "Character.AI", href: "https://blog.character.ai/answers-to-frequently-asked-questions-from-smirks-and-pangs/", supports: "Confirmed under-18 users will lose access to the app in the coming weeks, with a limited time to ask for their data.", checkedOn: "2026-12-26" },
  "ai-character-insights": { label: "Parental Insights questions", publisher: "Character.AI", href: "https://support.character.ai/hc/en-us/articles/53815551510939-Parental-Insights-FAQ", supports: "The teen invites the parent, who sees time spent but no messages and can't set limits." },
  "ai-grok-terms": { label: "Grok terms of service", publisher: "SpaceXSI", href: "https://spacexsi.com/legal/terms-of-service", supports: "Minimum age of 13, a parent's permission from 13 to 17, and the warning about content." },
  "ai-grok-faq": { label: "Grok questions", publisher: "SpaceXSI", href: "https://spacexsi.com/legal/faq", supports: "Age rules, and that parents should use the app's data controls to choose suitable features. No linked parent account is described." },
  "ai-grok-kids-mode": { label: "Grok parental controls", publisher: "Internet Matters", href: "https://www.internetmatters.org/parental-controls/entertainment-search-engines/grok/", supports: "How to switch on Kids Mode and lock it with a PIN." },
  "ai-csm-grok": { label: "Grok risk assessment", publisher: "Common Sense Media", href: `${CSM}/grok`, supports: "Harmful answers still appeared with Kids Mode on." },
  "ai-csm-chatgpt": { label: "ChatGPT for Teens risk assessment", publisher: "Common Sense Media", href: `${CSM}/chatgpt-teens`, supports: "No parent alerts on more than a dozen newly linked accounts when testers discussed suicide, self-harm or disordered eating." },
  "ai-claude-age": { label: "Minimum age for Claude", publisher: "Anthropic", href: "https://support.claude.com/en/articles/13117299-minimum-age-requirement-access-restriction", supports: "Claude is for people aged 18 and over." },
  "ai-common-sense": { label: "AI risk assessments", publisher: "Common Sense Media", href: CSM, supports: "Risk level and date given to each AI product." },
} satisfies Record<string, CheckedSource>;
export type SourceId = keyof typeof sources;

export const STATUS_LABELS = { yes: "Yes", part: "Partly", none: "None found" } as const;
export interface Answer {
  status: keyof typeof STATUS_LABELS;
  text: string;
  /** Replaces the one-word answer where that word alone would mislead. */
  short?: string;
}

export interface AiApp {
  id: string;
  name: string;
  maker: string;
  /** Youngest age the company allows in the UK. */
  minAge: 13 | 16 | 18;
  age: string;
  link: Answer;
  limit: Answer;
  alert: Answer;
  /** Worth knowing before relying on the controls. */
  know: string[];
  start?: { text: string; source: SourceId };
  /** Common Sense Media's own words and date. Never our score. */
  rating: { of: string; level: "Moderate" | "High" | "Unacceptable"; date: string; slug: string; note?: string } | null;
  sources: SourceId[];
}

export const apps: AiApp[] = [
  {
    id: "chatgpt", name: "ChatGPT", maker: "OpenAI", minAge: 13,
    age: "13 and over. Under-18s need a parent’s permission.",
    link: { status: "yes", text: "You or your teen can send the invitation. Each teen can link to one parent. Either of you can unlink, and you’re told if your teen does." },
    limit: { status: "yes", text: "You can set quiet hours when ChatGPT won’t open, and turn off things like voice, memory and making images. This covers the linked account only, so check whether your child also uses ChatGPT without it." },
    alert: { status: "part", short: "Sometimes, but don’t rely on it", text: "Your accounts need to be linked. OpenAI may notify you about serious safety concerns. Notifications can take a few hours to start and may miss concerns. In a separate test published in October 2026, Common Sense Media received no alerts from newly linked accounts, even when testers described suicidal thoughts. A few alerts did arrive on accounts used for weeks. Don’t rely on alerts to know how your teen is." },
    know: [
      "You can’t read your teen’s chats or see what they’re doing in the app.",
      "OpenAI says it gives under-18s a teen version. It goes by the age they gave, an age check, or its own estimate of their age.",
    ],
    start: { text: "OpenAI’s steps for linking accounts", source: "ai-chatgpt-parental-controls" },
    rating: { of: "ChatGPT for Teens", level: "Unacceptable", date: "2026-10-07", slug: "chatgpt-teens" },
    sources: ["ai-chatgpt-age", "ai-chatgpt-parental-controls", "ai-chatgpt-teens", "ai-csm-chatgpt"],
  },
  {
    id: "gemini", name: "Gemini", maker: "Google", minAge: 13,
    age: "13 and over, the youngest age to run your own Google Account in the UK.",
    link: { status: "part", text: "In the UK, Gemini Apps aren’t available to a child’s account that you supervise with Family Link. In some other countries, parents can switch Gemini on." },
    limit: { status: "part", text: "Supervising the account with Family Link keeps Gemini Apps off for that account. We found no UK setting that allows some use." },
    alert: { status: "none", text: "The email Google sends when a child first uses Gemini applies where supervised accounts can use it, which isn’t the UK." },
    know: [
      "Some of the Gemini website works without signing in, so an account setting may not cover it.",
      "Google adds extra filters for under-18s who are signed in, and says they’re not perfect.",
    ],
    start: { text: "Google’s page about Gemini and Family Link", source: "ai-gemini-families" },
    rating: { of: "Gemini with Teen Protections", level: "High", date: "2025-09-05", slug: "gemini-with-teen-protections" },
    sources: ["ai-gemini-families", "ai-gemini-signed-out", "ai-google-account-age"],
  },
  {
    id: "copilot", name: "Copilot", maker: "Microsoft", minAge: 13,
    age: "13 and over. For anyone under 18, a parent or guardian has to agree to Microsoft’s terms.",
    link: { status: "yes", text: "This works through a Microsoft family group, using Microsoft Family Safety." },
    limit: { status: "part", short: "Depends on the device", text: "Microsoft says you may be able to block Copilot, set time limits and choose features such as images, voice and AI companions, using Family Safety or the device’s own settings." },
    alert: { status: "none", text: "The pages we read don’t mention alerts, or seeing what your child talks to Copilot about." },
    know: [
      "To block it, Microsoft says to block the Copilot app, block other browsers, and add copilot.microsoft.com to the blocked sites. You repeat app blocks for each app, device and child. Then check on their device that it’s blocked.",
      "For young people, Microsoft says Copilot doesn’t personalise answers from past chats or show personalised ads.",
    ],
    start: { text: "Microsoft’s steps for blocking an app", source: "ai-family-safety-block-apps" },
    rating: null,
    sources: ["ai-copilot-young-people", "ai-microsoft-agreement", "ai-family-safety-block-apps"],
  },
  {
    id: "meta-ai", name: "Meta AI", maker: "Meta", minAge: 13,
    age: "13 and over.",
    link: { status: "yes", text: "This works through supervision on Instagram, Facebook, Messenger or the Meta AI app. For the app you supervise, you can see the topics your teen asked Meta AI about in the past seven days, not the conversations." },
    limit: { status: "part", text: "On Instagram, Facebook and Messenger, supervision lets you set time limits and breaks. On Instagram and in the Meta AI app, there’s also a stricter content setting that limits what Meta AI will talk about." },
    alert: { status: "part", short: "Sometimes, but don’t rely on it", text: "With Instagram supervision set up, Meta may alert you if it detects signs of suicide or self-harm in your teen’s conversation with Meta AI. Meta says a person reviews flagged chats before an alert is sent. In October 2026 it announced a rollout to Facebook and Messenger too. Don’t assume these alerts cover ordinary private messages, WhatsApp or the separate Meta AI app. Don’t wait for an alert." },
    know: [
      "You need to have supervision set up with your teen first.",
      "WhatsApp is separate. In September 2026 it announced its own controls for parents, including a stricter setting for Meta AI. Check whether they’ve reached your teen’s phone.",
      "In January 2026, Meta said it was pausing teens’ access to its AI characters.",
    ],
    start: { text: "Meta’s guide to what parents can see", source: "ai-meta-parent-insights" },
    rating: { of: "Meta AI", level: "Unacceptable", date: "2025-08-15", slug: "meta-ai", note: "This came before Meta introduced topic summaries and alerts about chats with Meta AI." },
    sources: ["ai-meta-terms", "ai-meta-parent-insights", "ai-meta-parent-alerts", "ai-meta-characters", "ai-whatsapp-teens"],
  },
  {
    id: "my-ai", name: "My AI", maker: "Snapchat", minAge: 13,
    age: "13 and over, the same as Snapchat.",
    link: { status: "yes", text: "This works through Family Centre in Snapchat." },
    limit: { status: "yes", text: "You can switch My AI off in Family Centre. It then won’t reply to your teen." },
    alert: { status: "none", text: "The pages we read don’t mention alerts about My AI chats." },
    know: ["The control we found switches its replies on or off. We found no time limit or topic setting for My AI."],
    start: { text: "Snapchat’s steps for turning off My AI", source: "ai-snapchat-my-ai" },
    rating: { of: "My AI", level: "High", date: "2024-08-12", slug: "my-ai", note: "This is more than two years old." },
    sources: ["ai-snapchat-terms", "ai-snapchat-my-ai"],
  },
  {
    id: "character-ai", name: "Character.AI", maker: "Character.AI", minAge: 16,
    age: "16 and over in the UK. The company says it’s ending access for under-18s.",
    link: { status: "part", text: "Your teen has to invite you. You then see how long they spend in the app, not their messages." },
    limit: { status: "none", text: "Parental Insights doesn’t let you set limits." },
    alert: { status: "none", text: "You get a weekly summary of time spent. The page we read doesn’t mention alerts about chats." },
    know: [
      "On 22 December 2026, Character.AI said confirmed under-18s would lose access to the app in the coming weeks. Until then, it says accounts verified as belonging to under-18s use Reading Mode. They can browse content but can’t chat. Don’t assume the service has correctly identified your child’s age.",
      "Either of you can end the link.",
    ],
    start: { text: "Character.AI’s questions about Parental Insights", source: "ai-character-insights" },
    rating: { of: "Character.AI", level: "Unacceptable", date: "2025-04-10", slug: "character-ai", note: "This came before the change for under-18s." },
    sources: ["ai-character-terms", "ai-character-new-owner", "ai-character-reading-mode", "ai-character-under-18", "ai-character-insights"],
  },
  {
    id: "grok", name: "Grok", maker: "SpaceXSI", minAge: 13,
    age: "13 and over. Ages 13 to 17 need a parent’s permission, and the parent has to agree to the terms.",
    link: { status: "none", text: "The terms and questions we read don’t describe a linked parent account." },
    limit: { status: "part", text: "Internet Matters describes a Kids Mode in Grok’s settings that you can lock with a PIN. The company pages we read don’t mention it, so check it’s there. The guide doesn’t say whether it covers Grok inside X. When Common Sense Media tested it for its January 2026 review, harmful answers still got through with it on." },
    alert: { status: "none", text: "The pages we read don’t mention alerts." },
    know: ["The company’s terms say that if someone picks certain features or types suggestive or coarse language, Grok’s replies may include coarse language, crude humour, sexual situations or violence."],
    start: { text: "Internet Matters’ steps for Kids Mode", source: "ai-grok-kids-mode" },
    rating: { of: "Grok and @grok on X", level: "Unacceptable", date: "2026-01-22", slug: "grok" },
    sources: ["ai-grok-terms", "ai-grok-faq", "ai-grok-kids-mode", "ai-csm-grok"],
  },
  {
    id: "claude", name: "Claude", maker: "Anthropic", minAge: 18,
    age: "18 and over only.",
    link: { status: "none", text: "It’s for adults, and the page we read describes no accounts for under-18s." },
    limit: { status: "none", text: "We found no setting for parents. You could use your device’s own app limits." },
    alert: { status: "none", text: "The page we read doesn’t mention alerts to parents." },
    know: ["If your child has an account, they’re under the age the company allows."],
    rating: { of: "Claude", level: "Moderate", date: "2026-03-25", slug: "claude", note: "Its testers used accounts for ages 13 to 17. It says teens shouldn’t use Claude for mental health or emotional support." },
    sources: ["ai-claude-age"],
  },
];

export const ratingUrl = (slug: string) => `${CSM}/${slug}`;

export const AGES = [
  { id: "under-13", label: "Under 13", from: 0 },
  { id: "13-15", label: "13 to 15", from: 13 },
  { id: "16-17", label: "16 or 17", from: 16 },
] as const;
export type AgeId = (typeof AGES)[number]["id"];

export const allowedAt = (age: AgeId) => {
  const { from } = AGES.find(({ id }) => id === age)!;
  return apps.filter(({ minAge }) => minAge <= from);
};
