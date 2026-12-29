import { readFileSync, readdirSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SomethingReal } from "../../components/academy/SomethingReal";
import { StartLine } from "../../components/academy/StartLine";
import { isLaunchPath } from "../../lib/launch";

/** Every child-facing learning page gives the adult the same disclosure script and the emergency signpost. */
// The course renders its script from one component on every surface (PR 349): check that component and its wording.
const coursePages = ["app/course/[session]/draft.tsx", "app/course/the-voice-and-the-ask/draft.tsx"];
/** These pages all show the one shared component. tests/academy/practice.test.tsx also reads each rendered page. */
const shared = [
  "app/library/academy/[track]/[activity]/page.tsx",
  "app/library/academy/practice/page.tsx", "app/library/academy/[track]/practice/[sim]/page.tsx",
  "app/library/academy/look-closer/page.tsx",
  "app/library/academy/missions/page.tsx", "app/library/academy/[track]/missions/[mission]/page.tsx",
];

describe("disclosure script on learning pages", () => {
  for (const page of coursePages) {
    it(`${page} gives the adult the course disclosure script`, () => {
      expect(readFileSync(page, "utf8")).toMatch(/<Disclosure\b/);
    });
  }
  it("the course disclosure script says what to do if a child tells you something real", () => {
    const src = readFileSync("components/course/Disclosure.tsx", "utf8") + readFileSync("components/course/help.tsx", "utf8");
    expect(src).toContain("Thank you for telling me.");
    expect(src).toContain("0800 1111");
    expect(src).toContain("/emergency");
    // 27 Dec 2026 shared script: police on 101 or children’s social services, then the Northern Ireland routes.
    expect(src).toMatch(/police on 101, or contact children.s social services[^.]*\. In Scotland[^.]*\. In Northern Ireland, that.s the Gateway team/);
  });
  it("keeps 999 in view, then the shared script behind one tap, each line in its own paragraph", () => {
    const html = renderToStaticMarkup(React.createElement(SomethingReal));
    const [before, script] = html.split("<details");
    expect(before).toContain("<strong>If anyone is in immediate danger or someone is threatening violence, call 999 now.</strong>");
    expect(before).toContain('id="if-something-real"');
    expect(script).toContain("data-print-open");
    expect(script).toContain("<summary>For the adult: what to do if a child tells you something worrying</summary>");
    const lines = [...script.matchAll(/<p[^>]*>(.*?)<\/p>/g)].map(([, line]) => line.replace(/<\/?(strong|a)[^>]*>/g, ""));
    expect(lines).toEqual([
      "If anyone is in immediate danger or someone is threatening violence, call 999 now. Call 999 now if there may have been an overdose or serious self-injury, or if you can’t keep them from harm.",
      "If none of those emergencies applies, but they need urgent mental health help and you can keep them from harm for now, stay with them and get urgent advice today. For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000.",
      "Stop the activity and say: “Thank you for telling me. I’m listening. You did the right thing. If someone has hurt you, it isn’t your fault.”",
      "Let them speak at their own pace, and ask only what you need to know to check whether anyone is in danger. Don’t investigate or confront anyone, and don’t promise to keep it secret. Tell them who you’ll tell and what happens next.",
      "Don’t open, view, ask to see, save, screenshot, copy, download or forward any pictures or videos that are, or might be, intimate or sexual.",
      "If they’re frightened of you, or of someone at home or school, help them reach another adult they trust, or Childline. Don’t tell the person they fear.",
      "If a child may be unsafe, don’t wait for a helpline to open. Call the police on 101, or contact children’s social services where the child lives. In Scotland, that’s the council’s social work service. In Northern Ireland, that’s the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times.",
      "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
      "For advice about a child, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm.",
      "Children and young people under 19 can call Childline free, any time, on 0800 1111.",
      "If they’re 18, they can still call Childline until their 19th birthday. If the person telling you is 18 or over, you suspect abuse, exploitation or neglect, and it isn’t an emergency, help them call the police on 101 or contact the council’s adult social care team. In Scotland, that’s the council’s social work service. In Northern Ireland, that’s the Adult Protection Gateway Service at the local Health and Social Care Trust. Don’t involve anyone who may be harming them.",
      "Afterwards, write down what they said, in their words, and when. Keep the note private and somewhere anyone who may be harming them can’t find it. Don’t use a shared device or account, or the family sheet.",
      "See what to do next.",
    ]);
    expect(script).toContain('href="/emergency"');
  });
  it("opens the start panel with 999, not a link", () => {
    expect(renderToStaticMarkup(React.createElement(StartLine))).toMatch(/^<p><strong>If anyone is in immediate danger or someone is threatening violence, call 999 now\./);
    expect(readFileSync("components/course/SessionPlayer.tsx", "utf8")).toContain("\n          <StartLine />");
  });
  it("reads the course's help aloud on the course only: an academy lesson has its own help, by age", () => {
    const player = readFileSync("components/course/SessionPlayer.tsx", "utf8");
    // On the start panel (inside a course-only block) and beside "Read aloud" on each step.
    expect(player.match(/reading\.play\(helpSpeech\(\), true\)/g)).toHaveLength(2);
    expect(player).toMatch(/\{course && <button[^\n]*reading\.play\(helpSpeech\(\), true\)/);
  });
  it.each(shared)("%s shows the shared wording", (page) => {
    // The two item pages show it inside "Talk about it".
    const src = readFileSync(page, "utf8");
    expect(src).toMatch(/<SomethingReal \/>|<TalkAboutIt item=\{item\} \/>/);
    expect(readFileSync("components/academy/ItemNotes.tsx", "utf8")).toContain("<SomethingReal />");
  });
  it("leaves no academy page with practice or a mission off the list", () => {
    const pages = readdirSync("app/library/academy", { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith("page.tsx")).map((file) => `app/library/academy/${file}`);
    // The academy home and a track page only list links.
    expect(pages.sort()).toEqual([...shared, "app/library/academy/page.tsx", "app/library/academy/[track]/page.tsx"].sort());
  });
  it("the emergency page is on the launch list", () => {
    expect(isLaunchPath("/emergency")).toBe(true);
  });
});
