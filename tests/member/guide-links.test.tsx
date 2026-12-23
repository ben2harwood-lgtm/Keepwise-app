import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const open = vi.hoisted(() => ({ slugs: new Set<string>() }));
vi.mock("../../features/_shell", () => ({ getCapability: (slug: string) => open.slugs.has(slug) ? { slug } : undefined }));
import { GuideLinks } from "../../components/member/GuideLinks";

afterEach(() => { vi.unstubAllEnvs(); open.slugs.clear(); });
const html = () => renderToStaticMarkup(<GuideLinks />);

describe("AI apps compared and monitoring apps at the top of /library/platforms", () => {
  it("shows each only while the menu group is open, its page is served and its capability is open, as in the menu", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    open.slugs = new Set(["ai-apps-compared", "monitoring-apps"]);
    // Menu group closed (as built): nothing.
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    expect(html()).toBe("");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,menu");
    vi.stubEnv("LAUNCH_ALL", "1");
    const both = html();
    expect(both).toContain('href="/library/x/ai-apps-compared"');
    expect(both).toContain('href="/library/x/monitoring-apps"');
    expect(both).toContain("AI apps compared");
    expect(both).toContain("Honest guide to monitoring apps");
    expect(both.indexOf("AI apps compared")).toBeLessThan(both.indexOf("monitoring apps"));
    // One capability closed: only the other.
    open.slugs = new Set(["monitoring-apps"]);
    expect(html()).not.toContain("ai-apps-compared");
    expect(html()).toContain("monitoring-apps");
    // Neither open (this branch): nothing, so the page is as before.
    open.slugs.clear();
    expect(html()).toBe("");
  });

  it("sits first on the page, above the guide list", () => {
    const page = readFileSync("app/library/platforms/page.tsx", "utf8");
    expect(page).toMatch(/<MemberFrame title="App guides"><GuideLinks \/><PlatformExplorer/);
  });
});
