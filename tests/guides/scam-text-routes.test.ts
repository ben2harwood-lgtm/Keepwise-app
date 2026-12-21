import { MDXRemote } from "next-mdx-remote/rsc";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Mdx } from "../../components/Mdx";
import { getGuide, type Guide } from "../../lib/guides";

async function renderBody(body: string) {
  const remote = Mdx({ source: body }).props.children;
  return renderToStaticMarkup(await MDXRemote(remote.props));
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

async function checkGuide(guide: Guide, action: RegExp) {
  const html = await renderBody(guide.body);
  expect(hasDistinctAction(html, action), guide.slug).toBe(true);
  const body = text(html);
  expect(body).toMatch(/forward [^.]*to 7726\b/i);
  expect(body).toMatch(/England, Wales and Northern Ireland, [^.]*Report Fraud.*0300 123 2040/);
  expect(body).toMatch(/In Scotland, call Police Scotland on 101\b/);
  // The first-hour page covers 159 and 999 (tests/free-tools/free-tools.test.tsx).
  expect(html).toContain('href="/first-hour"');
  return body;
}

it.each(Object.entries(merged))("%s has its own first steps and reporting options", async (slug, action) => {
  const guide = getGuide(slug)!;
  checkExample(guide.body.trim().split("\n\n")[0]);
  const body = await checkGuide(guide, action);
  expect(body).toMatch(/or dial (<strong>)?159(<\/strong>)? yourself/i);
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
