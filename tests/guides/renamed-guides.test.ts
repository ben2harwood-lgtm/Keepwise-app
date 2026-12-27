import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { serve } from "../../middleware";
import { RENAMED_GUIDES } from "../../lib/guide-renames";
import { getGuide, guideTabTitle } from "../../lib/guides";

// Astra roll-11 Q04 J01-1: the address and tab title of these two guides could give away a watched child.
describe("renamed guides", () => {
  it.each(Object.entries(RENAMED_GUIDES))("%s sends the visitor to %s without being cached", (from, to) => {
    for (const suffix of ["", "/", "?from=email"]) {
      const response = serve(new NextRequest(`https://keepwise.uk${from}${suffix}`));
      expect(response.status).toBe(307);
      const query = suffix.startsWith("?") ? suffix : "";
      expect(response.headers.get("location")).toBe(`https://keepwise.uk${to}${query}`);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("serves the new addresses with the neutral tab titles and the same page headings", () => {
    const photo = getGuide("ai-photo-apps")!;
    const picture = getGuide("picture-help")!;
    expect(guideTabTitle(photo)).toBe("AI photo apps");
    expect(guideTabTitle(picture)).toBe("Picture help");
    expect(photo.title).toBe("\"Nudify\" and AI image apps: what to say to your child");
    expect(picture.title).toBe("When someone makes a fake picture or video of your child");
    for (const from of Object.keys(RENAMED_GUIDES)) {
      expect(getGuide(from.replace("/guides/", ""))).toBeUndefined();
      expect(fs.existsSync(path.join(process.cwd(), "content", `${from}.mdx`))).toBe(false);
    }
  });

  it("leaves other guides' tab titles as their headings", () => {
    const guide = getGuide("cyberbullying")!;
    expect(guideTabTitle(guide)).toBe(guide.title);
  });
});
