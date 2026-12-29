import { numbersAsWords } from "../helpers/phone-numbers";
import { COURSE_OPEN } from "../helpers/switch-state";
import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import CourseSessionPage from "../../app/course/[session]/draft";
import { mixedReview } from "../../components/course/mixed-review";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { CoursePath } from "../../components/course/CoursePath";
import { PhoneSurface } from "../../components/course/PhoneSurface";
import { HelpStrip } from "../../components/course/help";
import { SessionPlayer, stepSpeech } from "../../components/course/SessionPlayer";
import { summaries } from "../../components/course/SessionData";
import { ROUTES } from "../../components/course/session-01";
import { FIRST_ROUTINE, RECAP_TITLE, twoPartRoutes } from "../../components/course/two-part";
import { courseRoutes } from "../../components/course/worked-examples";
import { withInteractions } from "../../components/course/sessions/interactions";
import { ROUTES as sessionThree } from "../../components/course/sessions/session-03";
import { ROUTES as sessionEight } from "../../components/course/sessions/session-08";
import { PRACTICE } from "../../components/course/sample";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { getGuide } from "../../lib/guides";
import { isLaunchPath } from "../../lib/launch";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";

// Exercise the actual controls, including speech cleanup when the visible choice changes.
const hooks = vi.hoisted(() => ({
  values: [] as unknown[], cursor: 0,
  effects: new Map<number, { deps: unknown[]; cleanup: void | (() => void) }>(),
}));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useRef: (current: unknown) => hooks.values[hooks.cursor++] ??= { current },
  useEffect: (effect: () => void | (() => void), deps: unknown[]) => {
    const i = hooks.cursor++;
    const previous = hooks.effects.get(i);
    if (previous && deps.length === previous.deps.length && deps.every((dep, j) => Object.is(dep, previous.deps[j]))) return;
    previous?.cleanup?.();
    hooks.effects.set(i, { deps, cleanup: effect() });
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
  for (const { cleanup } of hooks.effects.values()) cleanup?.();
  hooks.effects.clear();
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

function mount(component: () => ReactElement, hash = "", done = {}, browser = {}) {
  unmount();
  const storage = { getItem: () => JSON.stringify({ version: 1, done }), setItem: vi.fn(), removeItem: vi.fn() };
  const location = { hash, pathname: "/course/test", search: "" };
  vi.stubGlobal("window", {
    addEventListener: vi.fn(), removeEventListener: vi.fn(), localStorage: storage, location,
    history: { replaceState: vi.fn((_, __, url: string) => { location.hash = new URL(url, "https://example.test").hash; }) },
    ...browser,
  });
  vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(ROUTES) }) });
  const render = () => { hooks.cursor = 0; return component(); };
  render();
  const audio = () => elements(render()).find((el) => el.props["aria-label"] === "Read aloud with this device")!;
  return {
    storage,
    html: () => renderToStaticMarkup(render()),
    audioHtml: () => renderToStaticMarkup(audio()),
    select: (id: string, value: string) => elements(render()).find((el) => el.props.id === id)!.props.onChange({ target: { value } }),
    click(label: string, scope?: "audio") {
      const controls = elements(scope === "audio" ? audio() : render());
      const body = controls.find((el) => el.props.onPick);
      if (body) {
        const StepBody = body.type as React.FunctionComponent;
        controls.push(...elements(StepBody(body.props)));
      }
      for (const strip of controls.filter(el => el.type === HelpStrip)) controls.push(...elements(HelpStrip(strip.props as Parameters<typeof HelpStrip>[0])));
      const phone = controls.find(el => el.type === PhoneSurface);
      if (phone) controls.push(...elements(PhoneSurface(phone.props)));
      const button = controls.find((el) => el.type === "button" && renderToStaticMarkup(el).includes(label));
      if (!button) throw new Error(`Missing button: ${label}`);
      button.props.onClick();
      render();
    },
  };
}

const player = (routes = ROUTES) => SessionPlayer({
  sessionId: "the-voice-and-the-ask", routes: summaries(routes), paperHref: "/paper", dataId: "session-data",
});

function withSpeech(component = player) {
  const local = { localService: true, lang: "en-GB" };
  const remote = { localService: false, lang: "en-GB" };
  const speech = {
    getVoices: vi.fn(() => [remote, { localService: true, lang: "en-US" }, local]),
    speak: vi.fn<(utterance: SpeechSynthesisUtterance) => void>(),
    pause: vi.fn(), resume: vi.fn(), cancel: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  };
  vi.stubGlobal("SpeechSynthesisUtterance", vi.fn((text: string) => ({ text })));
  return { page: mount(component, "", {}, { speechSynthesis: speech }), speech, local, remote };
}

describe("optional course phone", () => {
  const phone = () => SessionPlayer({
    sessionId: "the-voice-and-the-ask", routes: summaries(ROUTES), paperHref: "/paper",
    dataId: "session-data", phoneSurface: true,
  });

  it("leaves existing course and Academy callers on the plain player", () => {
    for (const [component, start] of [[player, "Together"], [() => player(ROUTES.slice(0, 1)), "Start"]] as const) {
      const page = mount(component);
      page.click(start);
      expect(page.html()).not.toContain("phone-practice");
      expect(page.html()).toContain("Grandma (new phone)");
    }
    expect(isLaunchPath("/course/the-voice-and-the-ask")).toBe(COURSE_OPEN);
  });

  it("keeps the same made-up message beside the contacts, without revealing a destination", () => {
    const { page, speech } = withSpeech(phone);
    page.click("Together");
    const frame = () => page.html().split('aria-labelledby="phone-practice"')[1]?.split("</section>")[0] ?? "";
    expect(frame()).toContain("Grandma (new phone)");
    expect(frame()).toContain('aria-label="What do you do?"');
    // Stop sits with the controls above the phone, never inside it (child walk-through, 22 Dec 2026).
    expect(frame()).not.toContain(">Stop</button>");
    expect(page.html()).toContain(">Stop</button>");
    expect(page.html()).not.toMatch(/saved before today|code stays private/);
    page.click("Wait, leave the code alone");
    page.click("Continue");
    expect(page.html().match(/Grandma \(new phone\)/g)).toHaveLength(1);
    expect(page.html().match(/>Stop<\/button>/g)).toHaveLength(1);
    expect(page.html()).toContain('href="/paper"');
    expect(frame()).toContain("sign-in code");
    expect(frame()).toMatch(/<blockquote[^>]*tabindex="0"[^>]*aria-labelledby="phone-sender"/i);
    // The held course page may show this PR's course lines, which wait for Ben's approval (CLM-349-002 onward). Nothing else.
    expect(checkRenderedClaims("/course/the-voice-and-the-ask", numbersAsWords(frame()).replace(/<[^>]+>/g, " "), claims)
      .filter(problem => !/: CLM-349-\d{3} is pending-ben: /.test(problem))).toEqual([]);
    expect(frame()).toContain('aria-label="Contacts"');
    expect(frame()).toContain("Call Grandma on 07700 900301");
    expect(frame()).toContain("Call Grandma on 07700 900302");
    expect(frame()).not.toMatch(/<a\b|<input|<form|disabled|aria-pressed="true"/);
    expect(page.html()).not.toMatch(/Grandma answers|We don’t know who would answer/);
    page.click("Read aloud");
    const spoken = speech.speak.mock.calls[0][0].text;
    expect(spoken).toMatch(/Grandma \(new phone\).*sign-in code.*Call Grandma on 07700 900301.*Call Grandma on 07700 900302/);
    expect(spoken).not.toMatch(/Grandma answers|We don’t know who would answer/);
    page.click("Call Grandma on 07700 900302");
    expect(page.html()).toContain("We don’t know who would answer");
    expect(page.html()).not.toContain("Grandma answers");
    page.click("Stop");
    expect(page.html()).toContain("Before you start");
    expect(page.html()).not.toMatch(/Grandma|We don’t know who would answer/);
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it("keeps the standalone bank check separate from the previous genuine payment (8C.7)", () => {
    const { page, speech } = withSpeech(phone);
    vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(sessionEight) }) });
    page.click("Hard cases");
    const steps = sessionEight.find(route => route.id === "hard-cases")!.steps;
    for (const step of steps) {
      if (step.title === "If money has already moved") break;
      page.click("Skip this step");
    }
    expect(page.html()).toContain("If money has already moved");
    expect(page.html()).toContain('aria-labelledby="phone-practice"');
    expect(page.html()).not.toContain("card payment you did make");
    page.click("Read aloud");
    expect(speech.speak.mock.calls[0][0].text).not.toContain("card payment you did make");
  });
});

describe("Together role swap", () => {
  function startRoleSwap() {
    const page = mount(player, "#route-together");
    page.click("Start Together");
    for (let i = 0; i < 4; i++) page.click("Skip this step");
    return page;
  }

  it.each([5, 6])("Stop leaves step %i immediately without keeping an answer", (step) => {
    const page = startRoleSwap();
    if (step === 6) page.click("Skip this step");
    page.click(step === 5 ? "Let them send it" : "It&#x27;s a trick");
    expect(page.html()).toContain('aria-pressed="true"');
    expect(page.html()).toMatch(/<button[^>]*>Stop<\/button>/);
    page.click("Stop");
    expect(page.html()).toContain("Before you start");
    expect(page.html()).not.toMatch(/Restart this session|Keep playing|£20|Happy birthday|Mark session/);
    page.click("Ages 8 to 11");
    expect(page.html()).toContain("Together · Step 1");
    expect(page.html()).not.toContain('aria-pressed="true"');
    expect(page.storage.setItem).not.toHaveBeenCalled();
    expect(page.storage.removeItem).not.toHaveBeenCalled();
  });

  it("lets the child coach the adult and then accept an ordinary greeting", () => {
    const getUserMedia = vi.fn();
    const record = vi.fn();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    vi.stubGlobal("MediaRecorder", record);
    const page = startRoleSwap();
    expect(page.html()).toContain("Swap roles");
    expect(page.html()).toContain("made-up message");
    expect(page.html()).not.toContain("saved number");
    page.click("Let them send it");
    expect(page.html()).toContain("Rewind and try again");
    expect(page.html()).not.toContain("Continue");
    page.click("Wait, let");
    expect(page.html()).toContain("saved number");
    page.click("Continue");
    expect(page.html()).toContain("made-up message");
    expect(page.html()).toContain("Happy birthday!");
    page.click("It&#x27;s a trick");
    expect(page.html()).not.toContain("Continue");
    page.click("say thank you");
    expect(page.html()).toContain("No rush, no secret, nothing to give");
    page.click("Continue");
    expect(page.html()).toContain("A week later");
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });
});

describe("opening Help now speech (Astra round 6, finding 3)", () => {
  it("reads the whole box and single sections before any route is chosen", () => {
    const { page, speech } = withSpeech();
    page.click("Read Help now");
    expect(speech.speak).toHaveBeenCalledOnce();
    expect(speech.speak.mock.calls[0][0].text).toContain("keepwise dot UK slash emergency");
    page.click("Stop");
    expect(speech.cancel).toHaveBeenCalled();
    page.click(": Money</span>");
    expect(speech.speak.mock.calls[1][0].text).toMatch(/^Money\. If the scammer is there with you/);
  });
});

describe("Learning Review player", () => {
  it("uses the local voice only on request, reads the same clues and never contacts Pat", () => {
    const remote = { lang: "en-GB", localService: false };
    const local = { lang: "en-GB", localService: true };
    const speechSynthesis = {
      getVoices: () => [remote, local], addEventListener: vi.fn(), cancel: vi.fn(), speak: vi.fn(),
      pause: vi.fn(), resume: vi.fn(),
    };
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const page = mount(player, "", {}, { speechSynthesis, fetch });
    page.click("Short practice round");
    page.click("Skip this step");
    expect(speechSynthesis.speak).not.toHaveBeenCalled();
    page.click("Read aloud");
    const narration = speechSynthesis.speak.mock.calls[0][0];
    expect(narration.voice).toBe(local);
    expect(narration.text).toContain("No call or message is sent.");
    expect(narration.text).toContain("team shirts");
    expect(narration.text).toContain("Pat · 07700 900501");
    expect(narration.text).toContain("Pat · 07700 900502");
    expect(narration.text).not.toMatch(/Pat answers|who would answer that number/);
    page.click("Pat · 07700 900502");
    expect(speechSynthesis.cancel).toHaveBeenCalledOnce();
    page.click("Read aloud");
    expect(speechSynthesis.speak.mock.calls[1][0].text).toContain("who would answer that number");
    page.click("Pat · 07700 900501");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("offers a short shared round without giving the answer away or crediting a full session", () => {
    const page = mount(player, "#route-alongside");
    expect(page.html()).toContain('href="/paper#sample"');
    page.click("Short practice round");
    const first = page.html();
    expect(first).toContain("Both");
    expect(first).toContain("privately");
    expect(first).toContain("No call or message is sent.");
    expect(first).toContain('href="#for-adults"');
    expect(first).not.toMatch(/saved before today|Pat answers|aria-pressed="true"|disabled|<input|<form/i);
    page.click("Ask for a voice note");
    expect(page.html()).toContain("What else would help?");
    page.click("Check with Pat another way");
    page.click("Continue");
    expect(page.html()).toContain("team shirts");
    expect(page.html()).not.toMatch(/Pat answers|href="(?:tel|sms|mailto):/);
    page.click("Pat · 07700 900502");
    expect(page.html()).toContain("who would answer that number");
    expect(page.html()).not.toContain("Pat answers");
    page.click("Pat · 07700 900501");
    expect(page.html()).toContain("Pat answers");
    page.click("Continue");
    page.click("Reply with my favourite design");
    page.click("Continue");
    expect(page.html()).toContain("Compare your reasons");
    expect(page.html()).toContain("gift card code");
    expect(page.html()).toContain("stripes or plain shirts");
    expect(page.html()).not.toMatch(/Mark session|Keep track|score/i);
    page.click("Play again");
    expect(page.html()).toBe(first);
    page.click("Stop");
    expect(page.html()).not.toContain("team shirts");
    expect(page.storage.setItem).not.toHaveBeenCalled();
    expect(page.storage.removeItem).not.toHaveBeenCalled();
  });

  it("keeps an exit and roles on full steps and clears the rehearsal on Stop", () => {
    const page = mount(player);
    page.click("Together");
    expect(page.html()).toContain("Adult");
    expect(page.html()).toContain("Child");
    page.click("Skip this step");
    expect(page.html()).toContain("No call or message is sent.");
    expect(page.html()).toContain("sign-in code");
    page.click("Skip this step");
    page.click("Show an example");
    expect(page.html()).toContain("Hi Grandma");
    page.click("Stop");
    expect(page.html()).not.toContain("Hi Grandma");
    page.click("Hard cases");
    expect(page.html()).toContain("Teen");
    expect(page.html()).toContain('href="#for-adults"');
    page.click("Change route or restart");
    page.click("Stop");
    expect(page.html()).not.toContain("Keep playing");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });
});

describe("Together contact book", () => {
  const saved = "Call Grandma on 07700 900301";
  const reply = "Call Grandma on 07700 900302";
  const sender = "We don’t know who would answer that number.";
  const grandma = "Grandma answers on the number you saved before today.";

  it("text first: works through both destinations even if the voice list fails", () => {
    const speech = {
      getVoices: () => { throw new Error("Voice list unavailable"); },
      addEventListener: vi.fn(), removeEventListener: vi.fn(), speak: vi.fn(), cancel: vi.fn(),
      pause: vi.fn(), resume: vi.fn(),
    };
    vi.stubGlobal("SpeechSynthesisUtterance", vi.fn());
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => run(0));
    const page = mount(player, "", {}, { speechSynthesis: speech });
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
    const opening = ROUTES[0].steps[0];
    if (opening.kind !== "choice" || !opening.message) throw new Error("Missing opening message");
    const context = `${PRACTICE} Adult, read without hints. Child, choose first. ${opening.message.from}: ${opening.message.text} `;
    expect(first.text.slice(0, context.length)).toBe(context);
    expect(first.text.slice(context.length)).toBe(stepSpeech(ROUTES[0].steps[1], false));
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
    page.click("Stop", "audio");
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
    expect(page.audioHtml()).not.toContain("Stop");
    expect(page.html().match(/>Stop<\/button>/g)).toHaveLength(1);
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
    expect(start).toContain("What would you like to practise?");
    expect(start).toContain('href="/emergency"');
    expect(start.match(/href="\/course\/[^"]+"/g)).toEqual(['href="/course/ai-writes-it-doesnt-know"']);
    expect(start).not.toContain("/guides/");
    expect(checkRenderedClaims("/course", numbersAsWords(start).replace(/<[^>]+>/g, " "), claims)).toEqual([]);
    expect(isLaunchPath("/course")).toBe(COURSE_OPEN);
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
      expect(checkRenderedClaims("/course", numbersAsWords(start).replace(/<[^>]+>/g, " "), claims)).toEqual([]);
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
    page.click("Dad · 07700 900321");
    const before = page.html();
    expect(before).toContain("Alongside · Step 2");
    expect(before).toContain('aria-pressed="true"');
    expect(before).toContain("he might help you check");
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
    expect(choices.pop()).toContain("Short practice round");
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

  it("gives a single-route Academy activity one Start button and no talk of other routes", () => {
    const page = mount(() => player([ROUTES[0]]), "#route-together");
    expect(page.html()).not.toMatch(/Short practice round|#for-adults/);
    expect(page.html()).not.toContain("Start Together");
    expect(page.html()).toContain("Ready to start?");
    expect(page.html()).not.toContain("Pick the route");
    page.click("Ages 8 to 11");
    expect(page.html()).toContain("Step 1 of");
    expect(page.html()).not.toMatch(/Change route|Restart this session/);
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

describe("returning for the second sitting", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(["", "#route-together"])("starts a fresh visit at the recap without saved progress (%s)", (hash) => {
    vi.stubEnv("COURSE_TWO_PART", "1");
    vi.stubEnv("KEEPWISE_COURSE_WORKED_EXAMPLES", "1");
    const routes = twoPartRoutes(courseRoutes(1, ROUTES), FIRST_ROUTINE);
    const steps = routes[0].steps;
    const recap = steps.findIndex(step => step.title === RECAP_TITLE);
    const page = mount(() => player(routes), hash);
    vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(routes) }) });
    page.click("Start part two");
    expect(page.html()).toContain(RECAP_TITLE);
    expect(page.html()).toContain("Say, point to or write one check you made in the first half");
    page.click("Show an example");
    page.click("Continue");
    expect(page.html()).toContain(`Together · Step ${recap + 2} of ${steps.length}`);
    page.click("Stop");
    page.click("Ages 8 to 11");
    expect(page.html()).toContain("Together · Step 1");
    page.click("Change route or restart");
    expect(page.html()).not.toContain("Start part two");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it("omits the shortcut for an unsplit session", () => {
    expect(mount(player).html()).not.toContain("Start part two");
    vi.stubEnv("COURSE_TWO_PART", "0");
    const routes = twoPartRoutes(ROUTES, FIRST_ROUTINE);
    expect(mount(() => player(routes), "#route-alongside").html()).not.toContain("Start part two");
  });
});

describe("worked opening controls", () => {
  function workedPlayer() {
    const { page, speech } = withSpeech();
    const routes = courseRoutes(1, ROUTES);
    vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(routes) }) });
    function hear() {
      page.click("Read aloud");
      const text = speech.speak.mock.calls.at(-1)![0].text;
      page.click("Stop", "audio");
      return text;
    }
    return { page, hear };
  }

  afterEach(() => vi.unstubAllEnvs());

  it("lets the child decide first, then hands the check over, offers another try and clears feedback", () => {
    vi.stubEnv("KEEPWISE_COURSE_WORKED_EXAMPLES", "1");
    const { page, hear } = workedPlayer();
    page.click("Together");
    // Decide first (PR 349 repair): the child's own case and contact check come before the adult's example.
    expect(page.html()).toContain("A message on the tablet");
    page.click("Wait, leave the code alone");
    page.click("Continue");
    page.click("Call Grandma on 07700 900301");
    page.click("Continue");
    expect(hear()).toContain("Adult, read this example");
    page.click("Continue");
    expect(page.html()).toContain('role="group" aria-label="What do you do?"');
    expect(hear()).not.toContain("We had that number");
    page.click("The number at the end");
    expect(hear()).toContain("Which number did we already have for the dog walker?");
    expect(page.html()).not.toContain("We had that number");
    page.click("The dog walker’s number");
    expect(hear()).toContain("We had that number");
    page.click("Continue");
    expect(page.html()).toContain("What will you say?");
    expect(hear()).not.toContain("dog walker");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it("shows and speaks the adult question only after a successful contact choice", () => {
    vi.stubEnv("KEEPWISE_COURSE_WORKED_EXAMPLES", "1");
    const { page, hear } = workedPlayer();
    page.click("Alongside");
    page.click("Leave the code and check another way");
    page.click("Continue");
    page.click("Mum · 07700 900323");
    expect(page.html()).not.toContain("Adult, ask once");
    expect(hear()).not.toContain("Adult, ask once");
    page.click("Dad · 07700 900321");
    expect(page.html()).toContain("Adult, ask once");
    expect(hear()).toContain("Adult, ask once");
    page.click("Continue");
    expect(hear()).not.toContain("Adult, ask once");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });
});

describe("course hints on repeated choices", () => {
  const clue = "What could someone do with the code?";
  const reason = "The code could let someone into the account.";
  const contact = "Which number did you already have before this message arrived?";

  async function enabled() {
    vi.stubEnv("NEXT_PUBLIC_COURSE_HINTS", "1");
    vi.resetModules();
    const { ROUTES: routes } = await import("../../components/course/session-01");
    const voice = withSpeech();
    vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(routes) }) });
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => run(0));
    voice.page.click("Together");
    return voice;
  }

  afterEach(() => vi.unstubAllEnvs());

  it("keeps the existing loop by default, without embedding proposed hints", () => {
    expect(JSON.stringify(ROUTES)).not.toContain(clue);
    const page = mount(player);
    page.click("Together");
    for (let i = 0; i < 3; i++) page.click("Read Grandma the code");
    expect(page.html()).toContain("Rewind and try again");
    expect(page.html()).not.toContain(reason);
  });

  it("gives one clue after rewind and another pick, then models the repair without marking it done", async () => {
    const { page, speech } = await enabled();
    const read = () => {
      page.click("Read aloud");
      return speech.speak.mock.calls.at(-1)![0].text;
    };
    expect(page.html()).not.toContain(clue);
    expect(read()).not.toContain(reason);
    page.click("Read Grandma the code");
    expect(page.html()).toContain("like a key");
    expect(read()).not.toContain(clue);
    page.click("Rewind and try again");
    page.click("Not sure");
    expect(page.html().split(clue)).toHaveLength(2);
    expect(read()).toContain(clue);
    expect(page.html()).not.toContain(reason);
    page.click("Read Grandma the code");
    expect(page.html()).toMatch(/aria-live="polite" aria-atomic="true".*Wait, leave the code alone.*The code could let someone/);
    expect(page.html()).not.toMatch(/Continue|Rewind and try again|attempt|score/i);
    expect(read()).toContain(reason);
    expect(speech.speak.mock.calls.at(-1)![0].text).not.toContain(clue);
    page.click("Wait, leave the code alone");
    expect(page.html()).toContain("The code stays private");
    page.click("Continue");
    expect(page.html()).not.toContain(reason);
    page.click("Granddad");
    expect(page.html()).not.toContain(contact);
    page.click("Aunt Jo · 01632 960040");
    expect(page.html()).toContain(contact);
    page.click("Call Grandma on 07700 900302");
    expect(read()).toContain("Call Grandma on 07700 900301");
    expect(page.html()).toContain("A number you already had lets you check outside the new message.");
    expect(page.html()).not.toContain("Grandma answers");
    page.click("Call Grandma");
    expect(page.html()).toContain("Grandma answers");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it("keeps the clue on rewind but clears it on restart and skip", async () => {
    const { page } = await enabled();
    page.click("Read Grandma the code");
    page.click("Read Grandma the code");
    page.click("Rewind and try again");
    expect(page.html()).toContain(clue);
    page.click("Change route or restart");
    page.click("Restart on Together");
    page.click("Not sure");
    expect(page.html()).not.toContain(clue);
    page.click("Skip this step");
    page.click("Granddad");
    expect(page.html()).not.toContain(contact);
  });
});

it("lets a player try a phrase again, reads only chosen feedback and clears it on Continue", () => {
  const routes = withInteractions(3, sessionThree, true);
  const { page, speech } = withSpeech();
  vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(routes) }) });
  page.click("Ages 8 to 11");
  const index = routes[0].steps.findIndex(step => step.kind === "phrase");
  for (let i = 0; i < index; i++) page.click("Skip this step");
  const phrase = routes[0].steps[index];
  if (phrase.kind !== "phrase") throw Error("Missing phrase");
  const right = phrase.options.find(o => o.outcome === "next")!;
  const other = phrase.options.find(o => o.outcome === "stay")!;
  expect(page.html()).toContain(`role="group" aria-label="${phrase.lead}"`);
  expect(page.html()).not.toContain(right.feedback);
  page.click("Read aloud");
  expect(speech.speak.mock.calls[0][0].text).not.toContain(right.feedback);
  page.click(other.label);
  expect(page.html()).toContain(other.feedback);
  expect(page.html()).not.toContain("Continue");
  page.click(right.label);
  page.click("Read aloud");
  expect(speech.speak.mock.calls.at(-1)![0].text).toContain(right.feedback);
  page.click("Continue");
  expect(page.html()).not.toContain(right.feedback);
  expect(page.html()).toContain("Check my order");
  expect(page.storage.setItem).not.toHaveBeenCalled();
});

it("shows and reads only the selected scene before feedback, clearing it on rewind and advance", () => {
  vi.stubGlobal("requestAnimationFrame", vi.fn());
  const { page, speech } = withSpeech();
  page.click("Together");
  const heading = "What happens next in this story?";
  expect(page.html()).not.toContain(heading);
  page.click("Read aloud");
  expect(speech.speak.mock.calls[0][0].text).not.toContain(heading);
  page.click("Read Grandma the code");
  expect(page.html()).toMatch(/aria-live="polite" aria-atomic="true".*What happens next in this story.*The sender could get into Mum’s account.*sign-in code is like a key/);
  page.click("Read aloud");
  expect(speech.speak.mock.calls[1][0].text).toMatch(/What happens next in this story.*The sender could get into Mum’s account.*sign-in code is like a key/);
  page.click("Rewind and try again");
  expect(page.html()).not.toContain(heading);
  page.click("Wait, leave the code alone");
  expect(page.html()).toContain(heading);
  expect(page.html()).not.toContain("The sender could get into Mum’s account");
  page.click("Continue");
  expect(page.html()).not.toContain(heading);
  page.click("Call Grandma");
  expect(page.html()).toContain(heading);
  expect(page.storage.setItem).not.toHaveBeenCalled();
});

describe("optional mixed review in the course player", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns from mixed review to both options and keeps return cards separate from completion", async () => {
    vi.stubEnv("COURSE_MIXED_REVIEW", "1");
    vi.stubEnv("KEEPWISE_COURSE_TRY_ANOTHER", "1");
    const session = COURSE_SESSIONS[2].id;
    const tree = await CourseSessionPage({ params: Promise.resolve({ session }) });
    const props = elements(tree).find((el) => el.type === SessionPlayer)!.props;
    const { routes } = SESSION_ROUTES[session];
    const page = mount(() => SessionPlayer(props));
    vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(routes) }) });
    page.click(routes[0].name);
    for (let i = 1; i < routes[0].steps.length; i++) page.click("Skip this step");
    expect(page.html()).toContain("Try another message");
    page.click(props.review.title);
    for (const step of props.review.cases) {
      expect(page.html()).toContain(step.title);
      expect(page.html()).not.toContain("Try another message");
      page.click("Skip this step");
    }
    expect(page.html()).toContain("Mark session 3 finished");
    expect(page.html()).toContain(props.review.title);
    page.click("Try another message");
    expect(page.html()).toContain(props.returnCards[0].message.from);
    page.click("Skip this step");
    expect(page.html()).not.toContain(props.review.title);
    expect(page.html()).not.toContain("Mark session");
    expect(page.html()).toContain("Try another message");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it.each([3, 6, 9])("plays five cases after session %i on every route, with no writes", async (number) => {
    vi.stubEnv("COURSE_MIXED_REVIEW", "1");
    const session = COURSE_SESSIONS[number - 1].id;
    const tree = await CourseSessionPage({ params: Promise.resolve({ session }) });
    const props = elements(tree).find((el) => el.type === SessionPlayer)!.props;
    const { routes } = SESSION_ROUTES[session];
    const review = mixedReview(number)!;
    for (const route of routes) {
      const page = mount(() => SessionPlayer(props));
      vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(routes) }) });
      page.click(route.name);
      for (let i = 1; i < route.steps.length; i++) {
        expect(page.html()).not.toContain(review.title);
        page.click("Skip this step");
      }
      expect(page.html()).toContain(`Mark session ${number} finished`);
      page.click(review.title);
      for (const step of review.cases) {
        const before = page.html();
        expect(before).toContain(step.title);
        expect(before).toContain('aria-label="What do you do?"');
        expect(before).toContain("/paper#mixed-review");
        expect(before).not.toMatch(/<input|<form|aria-pressed="true"|>Continue<|Mark session/);
        expect(before).not.toContain("%");
        const retry = step.options.filter((option) => option.outcome !== "next");
        const correct = step.options.find((option) => option.outcome === "next")!;
        for (const option of [...retry, correct]) {
          expect(before).not.toContain(option.feedback);
          page.click(option.label);
          expect(page.html()).toContain(option.feedback);
          if (option !== correct && option.outcome !== "fine") expect(page.html()).not.toContain(">Continue<");
        }
        page.click("Continue");
      }
      expect(page.html()).toContain(`Mark session ${number} finished`);
      page.click(review.title);
      page.click("Skip this step");
      page.click("Stop");
      expect(page.html()).toContain("Before you start");
      expect(page.storage.setItem).not.toHaveBeenCalled();
      expect(page.storage.removeItem).not.toHaveBeenCalled();
    }
  });
});

describe("Try another message", () => {
  const { id } = COURSE_SESSIONS[1];
  const done = { [id]: "2026-12-07" };
  const cards = [1, 2, 3].map((n) => ({
    kind: "choice" as const, title: "What would you do?", message: { from: "Sender " + n, text: "Request " + n },
    options: [{ label: "Check", outcome: "next" as const, feedback: "Only after choosing" }],
  }));

  function visit(storage: Storage, enabled = true) {
    return mount(() => SessionPlayer({
      sessionId: id, routes: summaries(ROUTES), paperHref: "/paper", dataId: "session-data",
      returnCards: enabled ? cards : undefined,
    }), "", {}, { localStorage: storage });
  }

  function device(initial?: object) {
    let value = initial ? JSON.stringify(initial) : null;
    return {
      getItem: () => value,
      setItem: vi.fn((key: string, next: string) => { value = next; }),
      removeItem: () => { value = null; },
    } as unknown as Storage;
  }

  it("waits for a saved finish on return, rotates in memory and never writes a card number (C12)", () => {
    const storage = device({ version: 1, done });
    expect(visit(storage, false).html()).not.toContain("Try another message");
    const page = visit(storage);
    expect(page.html()).toContain("We don’t save which card you tried or how you answered.");
    expect(page.html()).not.toContain("Request");
    for (const n of [1, 2, 3, 1]) {
      page.click("Try another message");
      expect(page.html()).toContain("Request " + n);
      expect(page.html()).not.toContain("Only after choosing");
      page.click("Check");
      expect(page.html()).toContain("Only after choosing");
      page.click("Stop");
    }
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(JSON.parse(storage.getItem("keepwise:course:v1")!)).toEqual({ version: 1, done });
  });

  it("offers practice after playing without requiring storage", () => {
    const storage = device();
    const page = visit(storage);
    expect(page.html()).not.toContain("Try another message");
    page.click("Ages 8 to 11");
    for (let i = 1; i < ROUTES[0].steps.length; i++) page.click("Skip this step");
    page.click("Try another message");
    expect(page.html()).toContain("Request 1");
    page.click("Stop");
    page.click("Try another message");
    expect(page.html()).toContain("Request 2");
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("does not restore a record forgotten in another tab", () => {
    const storage = device({ version: 1, done });
    const page = visit(storage);
    storage.removeItem("keepwise:course:v1");
    page.click("Try another message");
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("ignores an older saved card number and leaves the stored record untouched", () => {
    const record = { version: 2, done, cases: { [id]: 1 } };
    const storage = device(record);
    const page = visit(storage);
    page.click("Try another message");
    expect(page.html()).toContain("Request 1");
    page.click("Skip this step");
    expect(page.html()).not.toContain("Only after choosing");
    page.click("Try another message");
    expect(page.html()).toContain("Request 2");
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(JSON.parse(storage.getItem("keepwise:course:v1")!)).toEqual(record);
  });

  it("never discloses a card number field and forgets the entire record", () => {
    const storage = device({ version: 2, done, cases: { [id]: 2 } });
    const browser = { localStorage: storage };
    const page = mount(CoursePath, "", {}, browser);
    expect(page.html()).not.toContain("case number");
    expect(page.html()).toContain("Kept on this device only: which sessions are finished, the day, and the age route and step you reached in an unfinished session. The phone app also keeps which session to carry on.");
    page.click("Forget progress on this device");
    expect(storage.getItem("keepwise:course:v1")).toBeNull();
    expect(visit(storage).html()).not.toContain("Try another message");
  });
});

describe("draft navigation without saved answers", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("starts part two at the recap and lets a returning player reach the distinct week-later card", () => {
    const routes = SESSION_ROUTES["our-family-plan"].routes;
    const page = mount(() => player(routes));
    vi.stubGlobal("document", { getElementById: () => ({textContent: JSON.stringify(routes)}) });
    page.click("Start part two");
    expect(page.html()).toContain("Welcome back");
    page.click("Stop");
    page.click("Together");
    page.click("Practise a pretend week now");
    expect(page.html()).toContain("Lantern club");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });

  it("uses the full draft page phone prop, keeps the message focusable and stops", async () => {
    vi.stubEnv("NEXT_PUBLIC_COURSE_FULL","1");
    const session = "our-family-plan";
    const tree = await CourseSessionPage({params:Promise.resolve({session})});
    const props = elements(tree).find(el => el.type === SessionPlayer)!.props;
    expect(props.phoneSurface).toBe(true);
    const page = mount(() => SessionPlayer(props));
    const data = elements(tree).find(el => el.props.id === "session-data")!.props.routes;
    vi.stubGlobal("document", { getElementById: () => ({textContent: JSON.stringify(data)}) });
    page.click("Together");
    // Last time, then session 8 and the warning signs (Astra round 6, addendum 17).
    for (let i = 0; i < 3; i++) page.click("Continue without an example");
    expect(page.html()).toMatch(/<blockquote[^>]*tabindex="0"[^>]*aria-labelledby="phone-sender"/);
    page.click("Stop");
    expect(page.html()).toContain("Before you start");
    expect(page.storage.setItem).not.toHaveBeenCalled();
  });
});
