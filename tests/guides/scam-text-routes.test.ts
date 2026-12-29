import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Mdx } from "../../components/Mdx";
import { getGuide, type Guide } from "../../lib/guides";

async function renderBody(body: string) {
  return renderToStaticMarkup(Mdx({ source: body }).props.children);
}

function text(html: string) {
  return html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
}

function hasDistinctAction(html: string, action: RegExp) {
  const steps = text(html.match(/<ol>(.*?)<\/ol>/s)?.[1] ?? "");
  const matches = actions.filter(pattern => pattern.test(steps));
  return matches.length === 1 && matches[0] === action;
}

const callback = /call the number you already (?:have saved|trust)/i;

it("rejects a generic action list even when the rest of the guide mentions the right check and reporting routes", async () => {
  const html = await renderBody(getGuide("hi-mum-texts")!.body);
  const generic = html.replace(/<ol>.*?<\/ol>/s, "<ol><li>Pause and check.</li></ol>");
  expect(generic).toContain("7726");
  expect(generic).toContain("Report Fraud");
  expect(hasDistinctAction(generic, callback)).toBe(false);
});

it("rejects the same combined checklist on unrelated pages", async () => {
  const html = await renderBody(getGuide("hi-mum-texts")!.body);
  const combined = html.replace("</ol>", "<li>Use the tracking number from the shop.</li></ol>");
  expect(hasDistinctAction(combined, callback)).toBe(false);
});

const merged = {
  "parcel-texts": /use the tracking number from the shop/i,
  "hi-mum-texts": callback,
};

// PR 255 keeps its drafts out of getGuides(). Inspect them directly when the module lands.
const drafts = import.meta.glob<{ scamTextGuides: Guide[] }>("../../content/guides/scam-texts.ts", { eager: true });
const incoming = {
  "royal-mail-parcel-fee": /find the tracking number in your original order.*courier/i,
  "hi-mum-new-number": /ring your child using the contact you saved/i,
  "bank-fraud-team-call": /end the call.*dial the number printed on your bank card/i,
  "hmrc-refund": /go to GOV\.UK yourself.*HMRC contact details/i,
  "dvla-vehicle-tax": /search GOV\.UK.*vehicle tax check.*your own registration/i,
  "whatsapp-code-request": /leave the code private.*phone your friend outside the app/i,
  "deepfake-voice-call": /immediate danger.*999.*call your relative using an existing contact/i,
  "delivery-app-refund": /open your usual delivery app.*original order/i,
};
const actions = [...Object.values(merged), ...Object.values(incoming)];

function checkExample(example: string) {
  expect(example.trim()).not.toBe("");
  expect(example).not.toMatch(/https?:|www\.|\w\.[a-z]{2,}\b|\]\(|<|@|\d{3}|family (?:code )?word/i);
}

// The drafts still use the earlier routes. The two live guides use Astra A22 J02-16's wording and shared words part 11.
const draftRoutes = [/England, Wales and Northern Ireland, [^.]*Report Fraud.*0300 123 2040/, /In Scotland, call Police Scotland on 101\b/];
const liveRoutes = [
  /Call 999 in an emergency, including if a crime is happening now or a serious crime is about to happen\. In Scotland, also call 999 if the scam is happening right now\. Elsewhere, for other ongoing scams, call 101\./,
  /For non-emergencies in England and Wales, call 101 if the victim is vulnerable, the suspect is known or easily identified in the UK, or a crime is about to happen\./,
  /For other scams in England, Wales or Northern Ireland, report to Report Fraud at reportfraud\.police\.uk or on 0300 123 2040\./,
  /If you live in Scotland or it happened there, and it isn(?:'|&#x27;)t happening now, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK\./,
  /In Northern Ireland, call the police on 101 if it happened in the last 24 hours/,
  /In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101\./,
];

async function checkGuide(guide: Guide, action: RegExp, routes: RegExp[] = draftRoutes) {
  const html = await renderBody(guide.body);
  expect(hasDistinctAction(html, action), guide.slug).toBe(true);
  const body = text(html);
  expect(body).toMatch(/forward [^.]*to 7726\b/i);
  for (const route of routes) expect(body).toMatch(route);
  // The first-hour page covers 159 and 999 (tests/free-tools/free-tools.test.tsx).
  expect(html).toContain('href="/first-hour"');
  return body;
}

it.each(Object.entries(merged))("%s has its own first steps and reporting options", async (slug, action) => {
  const guide = getGuide(slug)!;
  // The page now opens with the 999 line and the bank-first lines (shared words part 1; Astra A22 J02-12), which carry
  // numbers on purpose. The scam described in the opening paragraph still mustn't: check the last paragraph before the first heading.
  const intro = guide.body.trim().split(/\n## /)[0].split("\n\n");
  // Rolling shared words item 2 (final 27 Dec 13:25; Scotland part changed 28 Dec 11:30): a scam that is still happening comes first, with hang up and 999.
  expect(intro[0]).toMatch(/^If the scammer is there with you or someone is coming to collect cash, cards or valuables, call 999 now\. If safe, hang up on any scam call, and use a different phone line if you can\. Your bank or the police will never come to your home to collect money or your card\. If safe, don't hand anything over\. In Scotland, call 999 if the scam is happening right now, even if the scammer isn't there with you\. In England, Wales or Northern Ireland, if the scam is still happening and it isn't an emergency, call the police on 101\./);
  expect(intro[0]).toContain("If anyone is in immediate danger or someone is threatening violence, call 999 now.");
  checkExample(intro[intro.length - 1]);
  const body = await checkGuide(guide, action, liveRoutes);
  // Astra R15 W7.10 and R16 W1.8: only a plain SMS goes to 7726.
  expect(body).toMatch(slug === "hi-mum-texts" ? /Forward it to 7726 for free if it has no pictures or videos\./ : /Forward a plain SMS text to 7726 for free\. Don(?:'|&#x27;)t forward pictures, videos or other attachments\./);
  expect(body).toMatch(/dial 159 yourself if your bank and phone provider support it/i);
  if (slug === "hi-mum-texts") expect(body).toMatch(/In WhatsApp: .*choose Report, then block/i);
});

for (const { scamTextGuides } of Object.values(drafts)) {
  it.each(Object.entries(incoming))("%s has its own first steps and reporting options", async (slug, action) => {
    const guide = scamTextGuides.find(g => g.slug === slug);
    expect(guide, slug).toBeDefined();
    const body = await checkGuide(guide!, action);
    expect(body).toMatch(/in danger or a crime is happening now, call 999\b/i);
    checkExample(guide!.body.split("## Fictional example")[1]?.split("## ")[0] ?? "");
  });
}
