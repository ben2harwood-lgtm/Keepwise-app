import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ session: vi.fn(), db: vi.fn(), waiting: vi.fn(), saved: vi.fn(), downloaded: vi.fn(), copy: vi.fn() }));
vi.mock("../../lib/auth/session", () => ({ getAdultSession: mocks.session }));
vi.mock("../../lib/db", () => ({ getDb: mocks.db }));
vi.mock("../../lib/notices/waiting", () => ({ waitingConfirmation: mocks.waiting, confirmationSaved: mocks.saved, confirmationDownloaded: mocks.downloaded, purchaseCopy: mocks.copy }));
import { POST } from "../../app/api/notices/confirmation/route";

const APP = "https://example.test";
const copy = { invoice: "in_madeup", rendered: { html: "<p>Your confirmation</p>", text: "" } };
const request = (userAgent: string, body = "invoice=in_madeup") => new Request(`${APP}/api/notices/confirmation`, { method: "POST", body,
  headers: { "content-type": "application/x-www-form-urlencoded", origin: APP, "user-agent": userAgent } });

beforeEach(() => {
  vi.stubEnv("APP_URL", APP);
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ status: "authenticated", user: { id: "adult" } });
  mocks.db.mockReturnValue({});
  mocks.waiting.mockResolvedValue(copy);
  mocks.saved.mockResolvedValue(true);
  mocks.downloaded.mockResolvedValue(true);
});

describe("saving the purchase confirmation (brief A8)", () => {
  it("in the apps records nothing and opens nothing while the copy waits", async () => {
    for (const body of ["invoice=in_madeup", "invoice=in_madeup&saved=yes"]) {
      const response = await POST(request("Mozilla/5.0 (iPhone) KeepWiseApp/1.0", body));
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe("/library?confirmation=held");
    }
    expect(mocks.saved).not.toHaveBeenCalled();
    expect(mocks.downloaded).not.toHaveBeenCalled();
  });

  it("in a browser the download opens nothing, because it can break off", async () => {
    const response = await POST(request("Mozilla/5.0 (Macintosh) Safari/605"));
    expect(mocks.downloaded).toHaveBeenCalledWith({}, "adult", "in_madeup");
    expect(mocks.saved).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(await response.text()).toBe(copy.rendered.html);
  });

  it("opens the membership once the buyer says the copy arrived, and not before a download", async () => {
    const saved = () => POST(request("Mozilla/5.0 (Macintosh) Safari/605", "invoice=in_madeup&saved=yes"));
    expect((await saved()).headers.get("location")).toBe("/library");
    expect(mocks.saved).toHaveBeenCalledWith({}, "adult", "in_madeup");
    mocks.saved.mockResolvedValue(false);
    expect((await saved()).headers.get("location")).toBe("/library?confirmation=held");
    expect((await POST(request("Safari", "invoice=in_madeup&saved=no"))).headers.get("location")).not.toBe("/library");
  });
});
