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
const hooks = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0, mounted: false, cleanups: [] as (() => void)[] }));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useRef: (current: unknown) => hooks.values[hooks.cursor++] ??= { current },
  useEffect: (effect: () => void | (() => void)) => {
    if (hooks.mounted) return;
    const cleanup = effect();
    if (cleanup) hooks.cleanups.push(cleanup);
  },
  useState: (initial: unknown) => {
    const i = hooks.cursor++;
    if (!(i in hooks.values)) hooks.values[i] = initial;
    return [hooks.values[i], (next: unknown) => {
      hooks.values[i] = typeof next === "function" ? next(hooks.values[i]) : next;
    }];
  },
}));

function unmount() {
  hooks.cleanups.splice(0).forEach((cleanup) => cleanup());
  hooks.mounted = false;
  hooks.values = [];
}

afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
});

function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}

function mount(component: () => ReactElement, hash = "", done = {}, speechSynthesis?: unknown) {
  const storage = { getItem: () => JSON.stringify({ version: 1, done }), setItem: vi.fn(), removeItem: vi.fn() };
  vi.stubGlobal("window", {
    ...(speechSynthesis ? { speechSynthesis } : {}),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), localStorage: storage, location: { hash, pathname: "/course/test", search: "" },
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

function withSpeech() {
  const local = { localService: true, lang: "en-GB" };
  const remote = { localService: false, lang: "en-GB" };
  const speech = {
    getVoices: vi.fn(() => [remote, { localService: true, lang: "en-US" }, local]),
    speak: vi.fn<(utterance: SpeechSynthesisUtterance) => void>(),
    pause: vi.fn(), resume: vi.fn(), cancel: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  };
  vi.stubGlobal("SpeechSynthesisUtterance", vi.fn((text: string) => ({ text })));
  return { page: mount(player, "", {}, speech), speech, local, remote };
}

describe("Together contact book", () => {
  const saved = "Call Grandma (saved before today)";
  const reply = "Reply to the new number in the message";
  const sender = "Your reply goes to whoever sent the message.";
  const grandma = "Grandma answers on the number you saved before today.";

  it("text first: works through both destinations even if the voice list fails", () => {
    const speech = {
      getVoices: () => { throw new Error("Voice list unavailable"); },
      addEventListener: vi.fn(), removeEventListener: vi.fn(), speak: vi.fn(), cancel: vi.fn(),
      pause: vi.fn(), resume: vi.fn(),
    };
    vi.stubGlobal("SpeechSynthesisUtterance", vi.fn());
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => run(0));
    const page = mount(player, "", {}, speech);
    expect(page.html()).toContain('href="/paper"');
    page.click("Together");
    page.click("Wait, leave the code alone");
    page.click("Continue");
    expect(page.html()).not.toMatch(/Read aloud|<audio|<video/);
    expect(page.html()).not.toContain(grandma);
    page.click(reply);
    expect(page.html()).toContain(sender);
    page.click("Rewind and try again");
    page.click(saved);
    expect(page.html()).toContain(grandma);
    expect(SpeechSynthesisUtterance).not.toHaveBeenCalled();
    expect(speech.speak).not.toHaveBeenCalled();
    expect(speech.cancel).not.toHaveBeenCalled();
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it("optional audio: reads the same choices on request and only gives feedback after a choice", () => {
    const { page, speech, local } = withSpeech();
    page.click("Together");
    page.click("Wait, leave the code alone");
    page.click("Continue");
    const before = page.html();
    expect(before).not.toMatch(/<audio|<video/);
    expect(SpeechSynthesisUtterance).not.toHaveBeenCalled();
    expect(speech.speak).not.toHaveBeenCalled();
    expect(speech.cancel).not.toHaveBeenCalled();
    page.click("Read aloud");
    const first = speech.speak.mock.calls[0][0];
    expect(first.voice).toBe(local);
    expect(first.text).toBe(stepSpeech(ROUTES[0].steps[1], false));
    for (const label of [saved, reply]) {
      expect(before).toContain(label);
      expect(first.text).toContain(label);
    }
    for (const outcome of [sender, grandma]) expect(first.text).not.toContain(outcome);
    page.click("Pause");
    expect(speech.pause).toHaveBeenCalledOnce();
    page.click("Resume");
    expect(speech.resume).toHaveBeenCalledOnce();
    page.click("Replay");
    expect(speech.cancel).toHaveBeenCalledOnce();
    expect(speech.speak.mock.calls[1][0].text).toBe(first.text);
    first.onend?.call(first, {} as SpeechSynthesisEvent);
    page.click("Stop");
    expect(speech.cancel).toHaveBeenCalledTimes(2);
    expect(page.html()).not.toContain("Pause");
    page.click(saved);
    expect(page.html()).toContain(grandma);
    expect(speech.speak).toHaveBeenCalledTimes(2);
    page.click("Read aloud");
    const last = speech.speak.mock.calls[2][0];
    expect(last.text).toContain(grandma);
    expect(last.text).not.toContain(sender);
    last.onend!.call(last, {} as SpeechSynthesisEvent);
    expect(page.html()).not.toContain("Stop");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it("rechecks the voice on request and never falls back to a remote voice", () => {
    const { page, speech, remote } = withSpeech();
    page.click("Together");
    speech.getVoices.mockReturnValue([remote]);
    page.click("Read aloud");
    expect(speech.speak).not.toHaveBeenCalled();
    expect(page.html()).not.toContain("Read aloud</button>");
    page.click("Wait, leave the code alone");
    expect(page.html()).toContain("Continue");
  });

  it("keeps the exercise usable if playback fails or pause stops working", () => {
    const { page, speech } = withSpeech();
    page.click("Together");
    page.click("Read aloud");
    const first = speech.speak.mock.calls[0][0];
    first.onerror!.call(first, {} as SpeechSynthesisErrorEvent);
    expect(page.html()).toContain('role="status"');
    expect(page.html()).not.toContain("Pause");
    page.click("Read aloud");
    speech.pause.mockImplementation(() => { throw new Error("No pause"); });
    page.click("Pause");
    expect(speech.cancel).toHaveBeenCalledOnce();
    expect(page.html()).toContain("Voice unavailable");
    page.click("Wait, leave the code alone");
    expect(page.html()).toContain("Continue");
  });

  it("stops a paused reading on unmount and releases the voice listener", () => {
    const { page, speech } = withSpeech();
    page.click("Together");
    page.click("Read aloud");
    page.click("Pause");
    Object.assign(speech, { paused: true });
    unmount();
    expect(speech.cancel).toHaveBeenCalledOnce();
    expect(speech.resume).toHaveBeenCalledOnce();
    expect(speech.removeEventListener).toHaveBeenCalledWith("voiceschanged", speech.addEventListener.mock.calls[0][1]);
  });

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
