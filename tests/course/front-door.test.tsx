import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoursePath } from "../../components/course/CoursePath";
import { SessionPlayer, stepSpeech } from "../../components/course/SessionPlayer";
import { summaries } from "../../components/course/SessionData";
import { ROUTES } from "../../components/course/session-01";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { getGuide } from "../../lib/guides";
import { isLaunchPath } from "../../lib/launch";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";

// Exercise the actual controls in the node test environment. Run mount effects once.
const hooks = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0, mounted: false }));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useRef: (current: unknown) => ({ current }),
  useEffect: (effect: () => void) => { if (!hooks.mounted) effect(); },
  useState: (initial: unknown) => {
    const i = hooks.cursor++;
    if (!(i in hooks.values)) hooks.values[i] = initial;
    return [hooks.values[i], (next: unknown) => {
      hooks.values[i] = typeof next === "function" ? next(hooks.values[i]) : next;
    }];
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}

function mount(component: () => ReactElement, hash = "", done = {}) {
  hooks.mounted = false;
  hooks.values = [];
  const storage = { getItem: () => JSON.stringify({ version: 1, done }), setItem: vi.fn(), removeItem: vi.fn() };
  vi.stubGlobal("window", {
    addEventListener: vi.fn(), localStorage: storage, location: { hash, pathname: "/course/test", search: "" },
    history: { replaceState: vi.fn() },
  });
  vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(ROUTES) }) });
  const render = () => { hooks.cursor = 0; return component(); };
  render();
  hooks.mounted = true;
  return {
    storage,
    html: () => renderToStaticMarkup(render()),
    select: (id: string, value: string) => elements(render()).find((el) => el.props.id === id)!.props.onChange({ target: { value } }),
    click(label: string) {
      const controls = elements(render());
      const body = controls.find((el) => el.props.onPick);
      if (body) {
        const StepBody = body.type as React.FunctionComponent;
        controls.push(...elements(StepBody(body.props)));
      }
      const button = controls.find((el) => el.type === "button" && renderToStaticMarkup(el).includes(label));
      if (!button) throw new Error(`Missing button: ${label}`);
      button.props.onClick();
    },
  };
}

const player = (routes = ROUTES) => SessionPlayer({
  sessionId: "the-voice-and-the-ask", routes: summaries(routes), paperHref: "/paper", dataId: "session-data",
});

describe("Together contact book", () => {
  const saved = "Call Grandma (saved before today)";
  const reply = "Reply to the new number in the message";
  const sender = "Your reply goes to whoever sent the message.";
  const grandma = "Grandma answers on the number you saved before today.";

  it("gives the same clues on the buttons and in Read aloud before revealing either destination", () => {
    const page = mount(player);
    page.click("Together");
    page.click("Wait, leave the code alone");
    page.click("Continue");
    const html = page.html();
    const speech = stepSpeech(ROUTES[0].steps[1], false);
    const buttons = html.match(/<button\b[^>]*>.*?<\/button>/g) ?? [];
    for (const label of [saved, reply]) {
      expect(html).toContain(`<span>${label}</span></button>`);
      const tile = buttons.find(button => button.includes(label));
      expect(tile).toContain('aria-hidden="true">G</span>');
      expect(tile).not.toMatch(/aria-label(?:ledby)?=/);
      expect(speech).toContain(label);
    }
    for (const outcome of [sender, grandma]) {
      expect(html).not.toContain(outcome);
      expect(speech).not.toContain(outcome);
    }
  });

  it("shows who gets the reply, clears it on rewind and lets the family call Grandma", () => {
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => run(0));
    const page = mount(player);
    page.click("Together");
    page.click("Skip this step");
    page.click(reply);
    expect(page.html()).toContain(sender);
    expect(page.html()).toContain('aria-live="polite" aria-atomic="true"');
    expect(page.html()).not.toContain(grandma);
    expect(page.html()).not.toContain("Continue");
    page.click("Rewind and try again");
    expect(page.html()).not.toContain(sender);
    expect(page.html()).not.toContain('aria-pressed="true"');
    page.click(saved);
    expect(page.html()).toContain(grandma);
    expect(page.html()).not.toContain(sender);
    expect(page.html()).not.toContain("Rewind and try again");
    page.click("Continue");
    expect(page.html()).toContain("What will you say?");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });
});

describe("course front door", () => {
  it("suggests just the first unfinished round when no situation is selected", () => {
    const done: Record<string, string> = { [COURSE_SESSIONS[0].id]: "2026-12-13" };
    const page = mount(CoursePath, "", done);
    const start = page.html().split("</section>")[0];
    expect(start).toContain("What happened?");
    expect(start).toContain('href="/emergency"');
    expect(start.match(/href="\/course\/[^"]+"/g)).toEqual(['href="/course/ai-writes-it-doesnt-know"']);
    expect(start).not.toContain("/guides/");
    expect(checkRenderedClaims("/course", start.replace(/<[^>]+>/g, " "), claims)).toEqual([]);
    expect(isLaunchPath("/course")).toBe(false);
  });

  it("offers a replay without clearing the certificate", () => {
    const done = Object.fromEntries(COURSE_SESSIONS.map((s) => [s.id, "2026-12-13"]));
    const page = mount(CoursePath, "", done);
    expect(page.html().split("</section>")[0]).toContain("Play again · The voice and the ask");
    expect(page.html()).toContain("Your family certificate");
    expect(page.html()).toContain("13 December 2026");
    expect(page.storage.removeItem).not.toHaveBeenCalled();
  });

  it.each([
    ["the-voice-and-the-ask", "hi-mum-texts"],
    ["the-code-on-your-phone", "whatsapp-settings"],
    ["what-never-goes-in", "ai-chatbots"],
    ["ai-and-schoolwork", "ai-and-schoolwork"],
  ])("pairs %s with a public guide and carries the age route to every session", (session, guide) => {
    const page = mount(CoursePath);
    page.select("situation", session);
    for (const { id } of ROUTES) {
      page.select("age-route", id);
      const html = page.html();
      const start = html.split("</section>")[0];
      expect(start.match(/href="\/course\/[^"]+"/g)).toEqual([`href="/course/${session}#route-${id}"`]);
      expect(start).toContain(`href="/guides/${guide}"`);
      for (const { href } of COURSE_SESSIONS) expect(html).toContain(`href="${href}#route-${id}"`);
      expect(checkRenderedClaims("/course", start.replace(/<[^>]+>/g, " "), claims)).toEqual([]);
    }
    expect(getGuide(guide)?.slug).toBe(guide);
    expect(isLaunchPath(`/guides/${guide}`)).toBe(true);
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it("keeps the opening guidance, allows cancellation and only restarts on a route choice", () => {
    const page = mount(player, "#route-alongside");
    expect(page.html()).toContain("Before you start");
    expect(page.html()).not.toContain("Ages 8 to 11");
    page.click("Start Alongside");
    page.click("Skip this step");
    page.click("Dad (already saved)");
    const before = page.html();
    expect(before).toContain("Alongside · Step 2");
    expect(before).toContain('aria-pressed="true"');
    expect(before).toContain("That works");
    page.click("Change route or restart");
    expect(page.html()).toContain("Your answers will clear");
    expect(page.html()).toContain("stay ticked");
    page.click("Keep playing");
    expect(page.html()).toBe(before);
    page.click("Change route or restart");
    page.click("Restart on Hard cases");
    expect(page.html()).toContain("Hard cases · Step 1");
    expect(page.html()).not.toContain('aria-pressed="true"');
    expect(page.html()).not.toContain("That works");
    page.click("Skip this step");
    page.click("Change route or restart");
    page.click("Restart on Hard cases");
    expect(page.html()).toContain("Hard cases · Step 1");
    expect(page.storage.setItem).not.toHaveBeenCalled();
    expect(page.storage.removeItem).not.toHaveBeenCalled();
  });

  it("offers all three age routes with playing instructions before the first case", () => {
    const opening = mount(player).html();
    expect(opening).toContain("Youngest player’s age?");
    const choices = opening.match(/<button\b.*?<\/button>/gs) ?? [];
    expect(choices).toHaveLength(3);
    ROUTES.forEach(({ name, ages, how }, i) => {
      expect(choices[i]).toContain(name);
      expect(choices[i]).toContain(ages);
      expect(choices[i]).toContain(how);
    });
    expect(opening).toContain("Before you start");
    expect(opening).toContain("This exercise doesn’t save or send your answers");
    expect(opening).toContain('href="/paper"');
  });

  it.each(ROUTES)("starts the same $name case from the age picker and its direct link", (route) => {
    const page = mount(player);
    page.click(route.ages);
    const firstCase = page.html();
    expect(firstCase).toContain(route.steps[0].title.replace(/"/g, "&quot;"));

    const direct = mount(player, `#route-${route.id}`);
    direct.click(`Start ${route.name}`);
    expect(direct.html()).toBe(firstCase);
  });

  it("offers every route for an unknown fragment", () => {
    const page = mount(player, "#route-unknown");
    for (const { ages } of ROUTES) expect(page.html()).toContain(ages);
  });

  it("allows a different age before starting", () => {
    const page = mount(player, "#route-hard-cases");
    page.click("Choose a different age route");
    page.click("Ages 8 to 11");
    expect(page.html()).toContain("Together · Step 1");
  });

  it("leaves the single-route Academy chooser alone", () => {
    const page = mount(() => player([ROUTES[0]]), "#route-together");
    expect(page.html()).not.toContain("Start Together");
    page.click("Ages 8 to 11");
    page.click("Change route");
    expect(page.html()).toContain("Ages 8 to 11");
    expect(page.html()).not.toContain("Restart this session?");
  });
});

it("links three invitations to the same round and private parent prompts", () => {
  const page = mount(CoursePath);
  page.select("age-route", "together");
  const html = page.html();
  const invitations = html.split('aria-label="Ways to start"')[1]?.split("</nav>")[0];
  expect(invitations?.match(/href="[^"]+"/g)).toEqual(['href="#suggestion"', 'href="#prediction"', 'href="#rehearsal"']);
  for (const id of ["suggestion", "prediction", "rehearsal"]) expect(html).toContain('id="' + id + '"');
  expect(html).toContain("What do you think your child will choose");
  expect(html).toContain("Swap roles");
  expect(html).not.toMatch(/<input|<textarea/);
  expect(page.storage.setItem).not.toHaveBeenCalled();
});

it("offers the same case to read together, listen to or take on paper before play", () => {
  const page = mount(player, "#route-together");
  const intro = page.html();
  expect(intro).toContain("Read together");
  expect(intro).toContain("Listen");
  expect(intro).toContain("ask someone to read");
  expect(intro).toContain('href="/paper"');
  expect(intro).not.toContain("Read aloud</button>");
});
