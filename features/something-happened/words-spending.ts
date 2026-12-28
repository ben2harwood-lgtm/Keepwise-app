import type { SpendingContact, SpendingNextId, SpendingRecord, SpendingStep } from "./logic/spending";

/** New wording, not yet read by Ben. */
export const SPENDING = {
  notChild: "Nobody at home made the payment? Tell your bank now and secure the account. Go back and choose “Money was sent to a scammer” for the bank's rules, or “Someone got into an account”. If your child made it and you didn't agree, stay here. Tell your bank straight away too, and read step 2 before you ask it to take the money back.",
  calm: "This happens to a lot of families. Many games make it hard to see that the money is real.",
  ask: "Ask your child to explain what happened without opening the game. Check the receipt first.",
  noPromise: "We can't tell you whether you'll get the money back. Your legal rights still apply, whatever the shop's own refund rules say. Ask soon, because there are time limits.",
  say: "Say that your child made the payments, how old they are, what you did or didn't agree to, and which controls you've changed.",
  list: "Ask about each payment. Have the dates and amounts from the order history or your bank app.",
  notBank: "If you didn't agree to a payment or you're unsure, tell your bank straight away. Explain exactly what happened. Before asking it to take the money back, ask how that may affect a refund from the shop or the game account. Banks have time limits too, so don't wait weeks for the shop.",
  authorised: "Banks can treat these payments as ones you agreed to, for example if you gave your child the device with your card saved on it. That depends on what happened, so you can still ask the bank to look at it.",
  again: "Reply to the answer, or contact the shop's support team. Say why you disagree, and ask for a person to look at it. You can contact the company that makes the game too.",
  advice: "You can get free consumer advice at any stage. The 0300 number costs the same as a call to a normal landline.",
  subscription: "Cancel any subscription your child started. Taking your card off may not stop it.",
  settings: "Settings for each device are in our guides.",
  suggested: "The shop hasn't given a day, so we've suggested a week. Change it if they tell you one.",
  agreed: "Ask when the money will arrive, and put that day here. Some card refunds take longer than 30 days, and refunds through a phone bill can take weeks too. When it's there, change your answer above.",
  otherShop: "Your refund request, and the dates in step 3, are for",
  otherShopHow: "Is this the same request, or a new one to a different company?",
  sameRequest: "It's the same request",
  newRequest: "It's a new request",
  newClears: "Choosing a new request clears the last one's date, reference and answers from this page. Write down anything you need first.",
  unfinished: "You've started typing a refund request. Changing the company clears it.",
  changeShop: "Change the company",
  keepShop: "Don't change it",
  published: "That's the longest this shop says it normally takes.",
} as const;
export const ADVICE_LINES = [
  ["England and Wales: Citizens Advice", "0808 223 1133", "Monday to Friday, 9am to 5pm"],
  ["Scotland: Advice Direct Scotland", "0808 800 9060", "Monday to Friday, 9am to 5pm"],
  ["Northern Ireland: Consumerline", "0300 123 6262", "Monday to Thursday 9am to 5pm, Friday 9am to 4pm"],
] as const;

export const STOP_WORDS: Record<SpendingRecord["stop"][number], string> = {
  card: "Remove saved cards or PayPal where you can. If there's a spending limit, set it to zero and check that it covers your child's account and the device they used.",
  approval: "Where available, require a password or your approval for every purchase. Change the password if your child knows it. On PlayStation child accounts, use the spending limit instead.",
};
export const SHOP_WORDS: Record<NonNullable<SpendingRecord["shop"]>, string> = {
  apple: "Apple, on an iPhone or iPad", google: "Google Play, on an Android phone or tablet", playstation: "PlayStation", xbox: "Xbox",
  nintendo: "Nintendo", roblox: "Roblox, including some Google Play purchases", epic: "Epic Games or Fortnite", other: "Somewhere else, or I'm not sure",
};
export const SHOP_HELP: Record<NonNullable<SpendingRecord["shop"]>, { text: string; link: string; url: string } | { text: string }> = {
  apple: {
    text: "Sign in with the account it was bought on, choose “I'd like to”, then “Request a refund”. If you run Family Sharing, you can ask about payments charged to the shared payment method. Apple says to wait 24 to 48 hours for an update.",
    link: "Apple: Report a Problem", url: "https://reportaproblem.apple.com/",
  },
  google: {
    text: "Ask Google as soon as you can, and choose the reason that fits best. If Google says no, contact the company that makes the game too. Google says you'll usually hear within one day, but it can take up to four.",
    link: "Google Play: request a refund", url: "https://support.google.com/googleplay/answer/15575720?hl=en-GB",
  },
  playstation: {
    text: "Don't open the game until you've asked. PlayStation says you can cancel game money or items within 14 days if the game hasn't been opened since they were bought. Things bought while playing can't usually be refunded, and money added to a wallet can't be cancelled. Ask anyway, and explain that a child bought them.",
    link: "PlayStation: refund request", url: "https://www.playstation.com/en-gb/support/store/ps-store-refund-request/",
  },
  xbox: {
    text: "Sign in with the account it was bought on and ask for a refund for each payment.",
    link: "Xbox: request a refund", url: "https://support.xbox.com/en-GB/help/subscriptions-billing/buy-games-apps/refund-orders",
  },
  nintendo: {
    text: "Nintendo says it can't refund purchases made by mistake. You can still contact its support team and explain that a child bought it.",
    link: "Nintendo: refunds", url: "https://www.nintendo.com/en-gb/Support/Purchases-Subscriptions/Refund-Request-for-Downloaded-Game-or-DLC-Wrong-Game-Didn-t-Like-Game-Accidental-Purchase--1379023.html",
  },
  roblox: {
    text: "For payments through Roblox, PayPal or Google Play, contact Roblox before asking your bank to take the money back. If Apple, Microsoft, PlayStation, Meta Quest, Samsung or Amazon took the payment, ask that company instead. If the statement says Xsolla, ask Xsolla. Roblox says it can close an account associated with payments the card holder didn't agree to.",
    link: "Roblox: unauthorised charges", url: "https://en.help.roblox.com/hc/en-us/articles/203312650",
  },
  epic: {
    text: "Send a support ticket. Epic says it can only help with payments less than 90 days old. If an app shop or a console took the payment, ask that shop instead.",
    link: "Epic Games: charges you don't recognise", url: "https://www.epicgames.com/help/c-34254770/c-Fortnite_BillingSupport/a14086779?lang=en-US",
  },
  other: { text: "Look for the receipt in your email, or the name on your bank statement. Ask that company for a refund on its own website." },
};
export const SPENDING_OUTCOME_WORDS = { none: "They're still looking into it, or I'm not sure", agreed: "They've agreed to refund it, but it hasn't arrived", all: "All of it has arrived", part: "Only some of it", refused: "They said no" } as const;
export const ANSWER_WORDS = { shop: "They said they’d reply by", published: "Look for an update on", us: "Our suggested day to ask" } as const;
export const SPENDING_TALK_WORDS: Record<SpendingRecord["talk"][number], string> = {
  listened: "I've asked what happened and listened before saying what comes next.",
  agreed: "We've agreed together what happens before anything is bought.",
};

const done = "Marked complete by you";
export const SPENDING_STEP_WORDS: Record<SpendingStep, { title: string; done: string }> = {
  stop: { title: "Stop more being spent", done },
  refund: { title: "Ask for the money back", done },
  answer: { title: "Follow it up", done },
  child: { title: "Talk with your child", done },
  after: { title: "Look again later", done },
};
export const SPENDING_NEXT: Record<SpendingNextId, { title: string; text: string }> = {
  stop: { title: "Stop more being spent", text: "Two quick changes that make more spending less likely." },
  shop: { title: "Find where it was bought", text: "It's often the app shop or console, not the game. Your answer shows how to ask." },
  refund: { title: "Ask for the money back", text: "Step 2 shows where." },
  child: { title: "Talk with your child", text: "A calm talk works better than a long ban." },
  "look-answer": { title: "Look for an answer", text: "If the shop gives you a day, put it in step 3. If you haven't heard in about a week, ask again." },
  "wait-answer": { title: "Wait for an answer", text: "Look for a reply on the day below." },
  "chase-answer": { title: "Ask what's happening", text: "The day below has passed. Check your email, then ask. Put the answer, or a new day, in step 3." },
  "wait-refund": { title: "Check the refund has arrived", text: "They've agreed to pay it back. Change your answer in step 3 when the money is there." },
  "chase-refund": { title: "Ask where the refund is", text: "The day below has passed. Check where the refund was due. Follow the shop’s instructions for a missing refund. You may need to contact your bank or phone company. Put any new day in step 3." },
  "ask-refund": { title: "Ask when the refund will arrive", text: "They've agreed to pay it back. Ask for the day, and put it in step 3." },
  again: { title: "Ask them to look again", text: "You don't have to accept the first answer. Step 3 shows how. If you're happy with the answer, tick the last box there." },
  decide: { title: "Decide what to do next", text: "They've answered twice. You can call the advice line in step 3, or ask your bank to look at it. If you want to stop, tick the last box in step 3." },
  "check-in": { title: "Look again", text: "See step 5 for what to check." },
  finished: { title: "Nothing left to do", text: "You've reached the end of this plan. You can reopen any step if something changes." },
};
export const SPENDING_CONTACT_WORDS: Record<SpendingContact, { save: string; saved: string }> = {
  refund: { save: "I've asked for a refund", saved: "Asked for a refund" },
  again: { save: "I've asked again", saved: "Asked again" },
};
export const SPENDING_CHECK_INS = {
  week: "Look at the order history and your bank app. Check that no more has been spent and any refund has arrived.",
  month: "Look once more, and ask your child how the new rule is working.",
} as const;
export const SPENDING_SOURCES = [
  ["Apple: request a refund", "https://support.apple.com/118223"],
  ["Google Play: request a refund", "https://support.google.com/googleplay/answer/15575720?hl=en-GB"],
  ["PlayStation Store: cancellation policy", "https://playstation.com/en-gb/legal/playstation-store-cancellation-policy"],
  ["Nintendo: refunds", "https://www.nintendo.com/en-gb/Support/Purchases-Subscriptions/Refund-Request-for-Downloaded-Game-or-DLC-Wrong-Game-Didn-t-Like-Game-Accidental-Purchase--1379023.html"],
  ["Roblox: unauthorised charges", "https://en.help.roblox.com/hc/en-us/articles/203312650"],
  ["GOV.UK: children's apps and online games", "https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/432443/Children_s_apps_and_online_games.pdf"],
  ["Financial Ombudsman Service: a decision about a child's payments", "https://www.financial-ombudsman.org.uk/decision/DRN-3162148.pdf"],
  ["GOV.UK: consumer advice", "https://www.gov.uk/consumer-advice"],
] as const;
