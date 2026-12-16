import type { Guide } from "../../lib/guides";
import { validDay } from "../../contracts/primitives";
import { claims } from "../claims/register.json";

// Drafts live outside the automatic MDX scan. Only publishedScamTexts feeds the public catalogue.
const impersonation = {
  title: "Take Five on impersonation fraud",
  url: "https://www.takefive-stopfraud.org.uk/protect-yourself/impersonation-fraud/",
};
const phishing = {
  title: "National Cyber Security Centre guidance on spotting scams",
  url: "https://www.ncsc.gov.uk/collection/phishing-scams/spot-scams",
};
const reporting = {
  title: "GOV.UK guidance on reporting suspicious messages",
  url: "https://www.gov.uk/report-suspicious-emails-websites-phishing/report-internet-scams-and-phishing",
};

const drafts = [
  {
    slug: "royal-mail-parcel-fee",
    title: "Royal Mail text asking for a parcel fee",
    sourceLinks: [
      { title: "Royal Mail scam advice", url: "https://www.royalmail.com/help/scam-protection" },
      { title: "NCSC guidance on missed parcel texts", url: "https://www.ncsc.gov.uk/guidance/scam-missed-parcel-sms-messages" },
    ],
    copy: `Leave the payment link alone. Check the parcel using the tracking number from the shop where you placed the order.

If you entered card details or paid a fee, call your bank now using the number on your card. Tell them which card you used and whether you approved a payment.

It’s easy to picture the parcel when you’re expecting a delivery. Start with the order you remember placing. Open the shop’s app or find the original receipt and see which company is delivering it. If it’s Royal Mail, type its web address yourself and enter the tracking number there.

Still unsure about a charge? Ask the shop about that particular order. Don’t install an app from the text, even if it says you need one to choose another delivery time.

## Fictional example

“Royal Mail delivery on hold. Pay the outstanding postage here to book another delivery.”

## What to do now

1. Close the message without following the link or downloading anything.
2. Find the tracking number in your original order and check it on the courier’s own site.
3. If the details disagree, contact the shop through your order history.`,
  },
  {
    slug: "hmrc-refund",
    title: "A text offering an HMRC tax refund",
    sourceLinks: [phishing, impersonation],
    copy: `Don’t use the refund link or reply with bank details. Type GOV.UK into your browser and look up how to contact HMRC yourself.

If you shared your card details or approved a payment, call the bank now on the number on your card. If you typed a password into the linked page, change it through the account’s own website. Change it anywhere else you used it too.

A refund can sound quite plausible after a change of job or a tax return. You can check the tax question separately. Put the message aside and start with your own records. When you contact HMRC, ask whether there’s a repayment due and what you need to do next. Leave the sender’s phone number and any reference in the text out of that first check.

## Fictional example

“HMRC repayment available. Confirm the card you would like us to credit using this link.”

## What to do now

1. Leave the link unopened and keep your login details private.
2. Go to GOV.UK yourself and search for HMRC contact details.
3. Ask HMRC about your tax position through the contact route you found independently.`,
  },
  {
    slug: "hi-mum-new-number",
    title: "“Hi Mum” from a new number asking for money",
    sourceLinks: [
      { title: "PSNI advice on family impersonation messages", url: "https://www.psni.police.uk/safety-and-support/keeping-safe/scams-and-fraud/whatsapp-family-impersonation-scam" },
      impersonation,
    ],
    copy: `Pause before sending money. Call your child on the number you already have for them. Keep that contact even if the message asks you to replace it.

If you’ve already paid, call your bank now on the number on your card and ask whether they can stop or recall the transfer.

It’s hard to leave a message unanswered when you think your child is stuck. You can still help while you check. If their usual phone goes to voicemail, try someone who might be with them. Ask that person to get in touch with your child and have them call you.

Avoid offering clues in the new chat. Even asking “Is that you, Sam?” gives the sender a name. Wait until you’ve spoken independently before discussing the bill.

## Fictional example

“Hi Mum, phone broke. Save this number instead. Can you pay my rent while I sort the banking app?”

## What to do now

1. Leave the new number unanswered and hold off on the transfer.
2. Ring your child using the contact you saved before this message.
3. If you can’t get through, try another relative or someone who is with them.`,
  },
  {
    slug: "dvla-vehicle-tax",
    title: "DVLA text about unpaid vehicle tax",
    sourceLinks: [impersonation, phishing],
    copy: `Leave the link in the text alone. Go to GOV.UK yourself and search for the vehicle tax check to find out where you stand.

If you entered card details, contact your bank now on the number on your card. Tell them what you typed in, even if the page showed an error and you didn’t see a payment go through.

A warning about a missed payment can make you want to settle it straight away. Start with the vehicle you own. Use your own registration details to check its tax status. If someone else in the household usually handles the tax, speak to them before paying anything.

If the result surprises you, find DVLA contact details on GOV.UK. Ask about the vehicle directly, leaving the number in the message unused.

## Fictional example

“DVLA vehicle tax payment failed. Update your card at this link to avoid a penalty.”

## What to do now

1. Close the request for payment without entering any details.
2. Search GOV.UK for the vehicle tax check and use your own registration.
3. If there’s a problem, contact DVLA using details you found on GOV.UK.`,
  },
  {
    slug: "bank-fraud-team-call",
    title: "A call from someone claiming to be your bank’s fraud team",
    sourceLinks: [
      { title: "Stop Scams UK on calling your bank", url: "https://stopscamsuk.org.uk/our-programmes/159-phone-number/" },
      impersonation,
    ],
    copy: `Hang up. Don’t move money, approve a payment or read out a code. Call your bank yourself using the number on your card.

If you took the call on a landline, use a different phone to call back. If you’ve already moved money or given the caller access to your account, tell the bank straight away and ask them to try to stop the transfer.

The caller might know your name and talk you through a payment you don’t recognise. You can take that concern seriously without following their instructions. Let the bank you reach independently check the transaction.

Explain exactly what the caller asked you to do, including any new payee they asked you to add. Mention any prompts you accepted in your banking app.

## Fictional example

“This is the fraud team. We’ve spotted a transfer. Move your balance to the account I’m about to give you.”

## What to do now

1. End the call and decline any unexpected approval request.
2. Dial the number printed on your bank card, using another phone after a landline call.
3. Ask your bank to check recent payments and any new payees with you.`,
  },
  {
    slug: "whatsapp-code-request",
    title: "A WhatsApp contact wants the code on your phone",
    sourceLinks: [
      { title: "NCSC guidance on recovering a hacked account", url: "https://www.ncsc.gov.uk/guidance/recovering-a-hacked-account" },
      { title: "Stop Think Fraud on sharing personal information", url: "https://stopthinkfraud.campaign.gov.uk/recovery-from-fraud/recovering-losses/what-to-do-if-youve-shared-personal-information/" },
      impersonation,
    ],
    copy: `Keep the code to yourself, even if the request comes from a friend’s usual chat. Don’t read it out or send a picture of it.

If you’ve already shared a code, go straight to WhatsApp’s own help for account recovery. If you also approved a bank payment or shared banking details, call your bank now using the number on your card.

A friend might appear to be asking for a small favour. Read the message that came with the code privately. If it mentions registering your phone number, think about whether you started that process yourself. You can leave an unexpected code unused.

Call your friend using their saved phone number outside WhatsApp. Ask whether they sent the request and let them know what happened without repeating the code.

## Fictional example

“Sorry, I put your number in by mistake. Could you send me the code that just came through?”

## What to do now

1. Leave the code private and stop replying in that chat.
2. Phone your friend outside the app using a number you already know.
3. If you shared the code, follow [the account recovery guide](/guides/hacked-account-or-lost-phone) and warn contacts another way.`,
  },
  {
    slug: "deepfake-voice-call",
    title: "Could a familiar voice on a call be a deepfake?",
    sourceLinks: [
      { title: "Police Scotland on voice cloning scams", url: "https://www.scotland.police.uk/advice/scams-and-frauds/voice-cloning-scams/" },
      { title: "Stop Think Fraud on phone fraud", url: "https://stopthinkfraud.campaign.gov.uk/how-to-spot-fraud/how-to-spot-phone-fraud/" },
    ],
    copy: `If someone is in immediate danger or a crime is happening now, call 999. Otherwise, hang up and ring your relative on the number you already know.

If you’ve sent money, contact your bank now using the number on your card. Ask whether they can stop or recall the payment.

Hearing a familiar voice in distress can make it very hard to pause. A voice can be copied. You don’t have to work out whether the caller used AI before deciding what to do. Focus on what they want you to do, especially if they ask for money or secrecy.

If your relative doesn’t answer, try someone who can check on them in person. Keep the payment on hold while you make those calls.

## Fictional example

A voice like your brother’s says, “I’ve had an accident. Please pay the garage for me. Don’t tell anyone yet.”

## What to do now

1. For immediate danger or a crime in progress, call 999.
2. Hang up and call your relative using an existing contact.
3. If they don’t answer, contact someone who can check on them independently.`,
  },
  {
    slug: "delivery-app-refund",
    title: "A delivery app refund offered by text",
    sourceLinks: [phishing, { title: "Stop Think Fraud on fake websites", url: "https://stopthinkfraud.campaign.gov.uk/how-to-spot-fraud/how-to-spot-a-fake-website/" }],
    copy: `Open the delivery app yourself and find the order. Leave the refund link in the message alone, even if there really was a problem with the delivery.

If you entered card details or approved a payment, call your bank now on the number on your card. Tell them you were expecting money back and describe any payment request you accepted.

Perhaps a bag was missing or the food arrived cold. Start with that problem. Check which account placed the order and ask the person who placed it to open the receipt. Use the help option for that order to ask about a refund.

If someone calls while you’re doing this, end the call. Keep any conversation about the missing items inside the app you opened yourself.

## Fictional example

“Sorry your order arrived late. Follow this link and confirm your bank card to collect your delivery refund.”

## What to do now

1. Close the text without entering a card number or code.
2. Open your usual delivery app and find the original order.
3. Ask about the missing item or refund through the app’s own help section.`,
  },
];

const reportAndShare = `## Reporting a scam

If someone is in danger or a crime is happening now, call 999. If money or account details have gone to someone else, follow [the first hour after a scam](/first-hour).

**If a nude or sexual image of anyone under 18 is involved, do not save, screenshot, copy, download or forward it.** Use the [emergency signpost](/emergency) for help.

Only forward messages containing text alone. Forward a suspicious SMS to **7726** or a suspicious email to [report@phishing.gov.uk](mailto:report@phishing.gov.uk). For a message in an app, report the account there too.

- In England, Wales and Northern Ireland, report fraud to [Report Fraud](https://www.reportfraud.police.uk/) or call **0300 123 2040**.
- In Scotland, call Police Scotland on **101**.

## Ask someone you trust

[Ask someone for a call by email](mailto:?body=Could%20you%20call%20me%20to%20help%20me%20check%20a%20request%20I%20received%3F) or say, “Could you call me to help me check a request I received?” Leave out the original message, links and codes.

[Make a family callback card](/code-word) together so you know which numbers to try next time.

Updated <time dateTime="2026-12-16">16 December 2026</time>`;

// Reserved mount point only. No checker route, preview, script or input is connected.
const CHECKER_OPEN = false;

export const scamTextGuides: Guide[] = drafts.map(({ slug, title, copy, sourceLinks }, index) => {
  const [summary, ...paragraphs] = copy.split("\n\n");
  const links = [...sourceLinks, reporting];
  return {
    slug, title, summary, type: "guide", kind: "Scam guide", areaSlug: "scams-and-money",
    topics: ["scams", "impersonation"], ageBands: [], platforms: [], group: "", order: 100 + index,
    updatedAt: "2026-12-16", sourceLinks: links,
    sources: links.map(link => link.title),
    body: [...paragraphs, reportAndShare, ...(CHECKER_OPEN ? ['<div id="scam-checker" />'] : [])].join("\n\n"),
  };
});

export function publishedScamTexts(): Guide[] {
  if (process.env.KEEPWISE_SCAM_TEXT_PAGES !== "1") return [];
  const today = new Date().toISOString().slice(0, 10);
  return scamTextGuides.filter((guide, index) =>
    [guide.title, drafts[index].copy, reportAndShare].every(wording =>
      claims.some(c => c.surfaces.includes(`/guides/${guide.slug}`) && c.wording === wording &&
        c.status === "approved" && c.approvedBy === "Ben" && validDay(c.approvedOn) && c.approvedOn <= today)));
}
