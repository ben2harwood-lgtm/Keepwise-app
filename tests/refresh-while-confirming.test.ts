import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepAsking } from "../components/RefreshWhileConfirming";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("asks again every five seconds and stops after two minutes", () => {
  const refresh = vi.fn(); keepAsking(refresh, { visibilityState: "visible" });
  vi.advanceTimersByTime(5_000); expect(refresh).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(600_000); expect(refresh).toHaveBeenCalledTimes(24);
});
it("waits while the page is hidden, and stops when it is left", () => {
  const refresh = vi.fn(); const page = { visibilityState: "hidden" };
  const stop = keepAsking(refresh, page);
  vi.advanceTimersByTime(20_000); expect(refresh).not.toHaveBeenCalled();
  page.visibilityState = "visible";
  vi.advanceTimersByTime(5_000); expect(refresh).toHaveBeenCalledTimes(1);
  stop(); vi.advanceTimersByTime(20_000); expect(refresh).toHaveBeenCalledTimes(1);
});
it("never asks without a connection, because a failed refresh would replace the page", () => {
  const refresh = vi.fn(); let online = false;
  keepAsking(refresh, { visibilityState: "visible" }, () => online);
  vi.advanceTimersByTime(20_000); expect(refresh).not.toHaveBeenCalled();
  online = true; vi.advanceTimersByTime(5_000); expect(refresh).toHaveBeenCalledTimes(1);
});
