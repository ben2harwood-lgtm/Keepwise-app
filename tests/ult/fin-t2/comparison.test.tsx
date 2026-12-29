import React, { type ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LinkAndQrScreen from "../../../features/link-and-qr/ui";
import { decodeQrFile } from "../../../features/link-and-qr/logic/qr-image";

// Exercise the screen's real event handlers with deterministic hook slots and deferred
// local reads. Actual DOM, browser decoding and accessibility stay with the host walk.
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useState(initial: unknown) {
    const slot = hooks.cursor++;
    if (!(slot in hooks.slots)) hooks.slots[slot] = initial;
    return [hooks.slots[slot], (value: unknown) => { hooks.slots[slot] = value; }];
  },
  useRef(initial: unknown) {
    const slot = hooks.cursor++;
    if (!(slot in hooks.slots)) hooks.slots[slot] = { current: initial };
    return hooks.slots[slot];
  },
  // The screen clears itself on leaving the page (Astra roll-96 Q07 J01-8); these handler tests don't leave it.
  useEffect() {},
}));
vi.mock("../../../features/link-and-qr/logic/qr-image", () => ({ decodeQrFile: vi.fn() }));

type Node = ReactElement<Record<string, any>>;
function screen() {
  hooks.cursor = 0;
  const nodes: Node[] = [];
  function visit(value: React.ReactNode) {
    if (Array.isArray(value)) value.forEach(visit);
    else if (React.isValidElement(value)) {
      const node = value as Node;
      nodes.push(node);
      visit(node.props.children);
    }
  }
  visit(LinkAndQrScreen());
  return {
    expected(value: string) {
      nodes.find((node) => node.type === "input" && node.props.placeholder)?.props.onChange({ currentTarget: { value } });
    },
    choose() {
      return nodes.find((node) => node.type === "input" && node.props.type === "file")!.props.onChange({
        currentTarget: { files: [new File([], "fictional-address.png")], value: "fictional-address.png" },
      }) as Promise<void>;
    },
    clear() { nodes.find((node) => node.props.children === "Clear inputs and results")!.props.onClick(); },
    observations: nodes.find((node) => node.props.title === "QR result")?.props.observations as string[] | undefined,
    statuses: nodes.filter((node) => node.props.role === "status").map((node) => node.props.children),
  };
}
function pendingRead() {
  let resolve!: (value: Awaited<ReturnType<typeof decodeQrFile>>) => void;
  vi.mocked(decodeQrFile).mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  return resolve;
}
const address = { kind: "decoded", payload: "https://club.example/events?ticket=made-up" } as const;
const wifi = { kind: "decoded", payload: "WIFI:T:WPA;S:Example Training;P:fictional-password;;" } as const;

beforeEach(() => { hooks.slots = []; hooks.cursor = 0; vi.mocked(decodeQrFile).mockReset(); });

describe("QR comparison lifecycle", () => {
  it("retains a decoded address while the expected host changes, clears or is invalid", async () => {
    vi.mocked(decodeQrFile).mockResolvedValueOnce(address);
    await screen().choose();
    for (const [expected, observation] of [
      ["club.example", "The site name matches the one you gave. The rest of the address may be different."],
      ["other.example", "This link does not go to the web address you gave."],
      ["???", "Enter a name, such as Royal Mail, or a web address."],
      ["", "This link starts at club.example."],
    ]) {
      screen().expected(expected);
      expect(screen().observations).toContain(observation);
      expect(screen().statuses).toContain("QR result ready.");
    }
    expect(decodeQrFile).toHaveBeenCalledTimes(1);
    screen().clear();
    screen().expected("club.example");
    expect(screen().observations).toBeUndefined();
  });

  it("finishes an in-flight decode against the current comparison input", async () => {
    const resolve = pendingRead();
    const reading = screen().choose();
    screen().expected("other.example");
    screen().expected("club.example");
    expect(screen().statuses).toContain("Reading image…");
    resolve(address);
    await reading;
    expect(screen().observations).toContain("The site name matches the one you gave. The rest of the address may be different.");
    // The UI's follow-on line (CLM-3888), straight after the match, so it is never read as the site being genuine.
    const seen = screen().observations!;
    expect(seen[seen.indexOf("The site name matches the one you gave. The rest of the address may be different.") + 1]).toBe("That doesn't show who runs the site.");
  });

  it("does not resurrect a pending result after Clear and another host edit", async () => {
    const resolve = pendingRead();
    const reading = screen().choose();
    screen().clear();
    screen().expected("club.example");
    resolve(address);
    await reading;
    expect(screen().observations).toBeUndefined();
    expect(screen().statuses).not.toContain("QR result ready.");
  });

  it.each([true, false])("ignores an older file read regardless of completion order (%s)", async (oldFirst) => {
    const oldResolve = pendingRead();
    const oldRead = screen().choose();
    const newResolve = pendingRead();
    const newRead = screen().choose();
    screen().expected("club.example");
    if (oldFirst) { oldResolve(address); await oldRead; expect(screen().observations).toBeUndefined(); }
    newResolve(wifi);
    await newRead;
    if (!oldFirst) { oldResolve(address); await oldRead; }
    expect(screen().observations).toEqual([
      "Represented action: Wi-Fi configuration. The preview leaves the action untouched.",
      "If it was unexpected, check with the sender using contact details you already know.",
    ]);
    expect(JSON.stringify(screen().observations)).not.toContain("fictional-password");
  });

  it("drops a completed payload when the replacement file fails", async () => {
    vi.mocked(decodeQrFile).mockResolvedValueOnce(address).mockResolvedValueOnce({ kind: "unsupported-image" });
    await screen().choose();
    await screen().choose();
    screen().expected("club.example");
    expect(screen().observations).toBeUndefined();
    expect(screen().statuses).toContain("Choose a PNG or JPEG image.");
  });
});
