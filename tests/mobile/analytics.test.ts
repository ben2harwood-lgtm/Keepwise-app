import { afterEach, expect, it, vi } from "vitest";
import { Analytics } from "../../components/Analytics";
import config from "../../mobile/capacitor.config.json";

// Even if web analytics is enabled later, the app must never fetch Plausible.
vi.mock("../../lib/events", () => ({ measurementEnabled: () => true, track: vi.fn() }));
vi.mock("../../lib/funnel", () => ({ funnelEnabled: () => false }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useEffect: (effect: () => void) => effect(),
}));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it.each([config.ios.appendUserAgent, config.android.appendUserAgent])("keeps Plausible off in %s", marker => {
  vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "fixture.example");
  vi.stubGlobal("window", { navigator: { userAgent: "Mozilla/5.0 " + marker } });
  const storage = { getItem: vi.fn(), setItem: vi.fn() };
  vi.stubGlobal("sessionStorage", storage);
  expect(Analytics()).toBeNull();
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

it("avoids server-side script preloads and still loads Plausible in a web browser", () => {
  vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "fixture.example");
  expect(Analytics()).toBeNull();
  vi.stubGlobal("window", { navigator: { userAgent: "Mozilla/5.0 Safari" } });
  expect(Analytics()?.props.src).toBe("https://plausible.io/js/script.js");
});
