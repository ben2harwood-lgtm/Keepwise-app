import { readFileSync, readdirSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SomethingReal } from "../../components/academy/SomethingReal";
import { isLaunchPath } from "../../lib/launch";

/** Every child-facing learning page gives the adult the same disclosure script and the emergency signpost. */
const written = ["app/course/[session]/page.tsx", "app/course/the-voice-and-the-ask/page.tsx"];
/** These pages all show the one shared component. tests/academy/practice.test.tsx also reads each rendered page. */
const shared = [
  "app/library/academy/[track]/[activity]/page.tsx",
  "app/library/academy/practice/page.tsx", "app/library/academy/[track]/practice/[sim]/page.tsx",
  "app/library/academy/look-closer/page.tsx",
  "app/library/academy/missions/page.tsx", "app/library/academy/[track]/missions/[mission]/page.tsx",
];

describe("disclosure script on learning pages", () => {
  for (const page of written) {
    it(`${page} says what to do if a child tells you something real`, () => {
      const src = readFileSync(page, "utf8");
      expect(src).toContain("Thank you for telling me. We can stop.");
      expect(src).toContain("find someone who can help");
      expect(src).toContain("0800 1111");
      expect(src).toContain("/emergency");
    });
  }
  it("keeps the shared academy wording exactly", () => {
    const text = renderToStaticMarkup(React.createElement(SomethingReal)).replace(/&#x27;/g, "'").replace(/<\/?p[^>]*>/g, "").trim();
    expect(text).toBe("If your child tells you something worrying (about a person, a message, an image, or how they feel), stop the activity and say: “Thank you for telling me. I’m listening. You did the right thing.” If someone is in danger now, call 999 first. Otherwise, let them speak at their own pace, and ask only what you need to know to check whether anyone is in danger. Don’t investigate or confront anyone, and don’t promise to keep it secret. Don’t view, ask to see, save, screenshot, copy or forward any pictures or videos. Tell them who you’ll tell and what happens next. If you suspect abuse, contact your local children’s services (in Scotland, your council’s social work service; in Northern Ireland, the Gateway team at your local Health and Social Care Trust) or the police on 101. For advice about a child, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm. Children can call Childline free on 0800 1111. <a href=\"/emergency\">See what to do now</a>.");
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
