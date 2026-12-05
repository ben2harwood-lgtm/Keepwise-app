import { createHash } from "node:crypto";
import React, { Children, isValidElement, useRef, useState, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import DownloadsPage from "../app/library/downloads/page";
import { GuidanceAudio } from "../components/GuidanceAudio";
import { projectMedia } from "../lib/media-manifest";
import { syntheticMedia } from "./fixtures/guidance-audio-preview";

const { guard, catalogue } = vi.hoisted(() => ({ guard: vi.fn<() => Promise<void>>(), catalogue: vi.fn() }));
vi.mock("@/lib/guard", () => ({ requireLibraryAccess: guard }));
vi.mock("@/lib/media-manifest", async (original) => ({
  ...await original<typeof import("../lib/media-manifest")>(),
  libraryMedia: catalogue,
}));
vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  return { ...actual, useRef: vi.fn(actual.useRef), useState: vi.fn(actual.useState) };
});

const media = projectMedia(syntheticMedia(input => createHash("sha256").update(input).digest("hex")));
afterEach(() => { vi.clearAllMocks(); });

function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap(child => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}

describe("audio and transcript delivery", () => {
  it("renders native controls, a labelled speed field, escaped transcript and local save links", () => {
    const html = renderToStaticMarkup(<GuidanceAudio media={media} />);
    expect(html).toMatch(/<audio[^>]*controls=""[^>]*preload="none"[^>]*aria-label="Guidance recording"/);
    expect(html).not.toMatch(/autoplay/i);
    expect(html).toMatch(/<label>Playback speed\s*<select/);
    expect(html).toContain("Synthetic test fixture &lt;tone&gt;");
    expect(html).toContain("Save audio (WAV)");
    expect(html).toContain("Save transcript (text)");
    expect(html).toMatch(/download="guidance-v2-2026-01-02-[a-f0-9]+\.wav"/);
    expect(html).toMatch(/download="guidance-v2-2026-01-02-[a-f0-9]+\.txt"/);
    expect(html).toContain("Source version 2, dated 2026-01-02. Reviewed 2026-01-03.");
  });

  it("reports a playback failure and retries the same bytes while retaining the selected rate", () => {
    if (media.state !== "available") throw new Error("Expected playable fixture");
    const player = { src: "", playbackRate: 1, load: vi.fn(), focus: vi.fn() };
    let failed = false;
    let speed = "1";
    const tree = () => {
      vi.mocked(useRef).mockReturnValueOnce({ current: player });
      vi.mocked(useState).mockReturnValueOnce([failed, value => { if (typeof value === "boolean") failed = value; }]);
      vi.mocked(useState).mockReturnValueOnce([speed, value => { if (typeof value === "string") speed = value; }]);
      return elements(GuidanceAudio({ media }));
    };
    let nodes = tree();
    nodes.find(e => e.type === "select")!.props.onChange({ currentTarget: { value: "1.5" } });
    expect(player.playbackRate).toBe(1.5);
    nodes.find(e => e.type === "audio")!.props.onError();
    nodes = tree();
    expect(nodes.find(e => e.props.role === "alert")?.props.children).toContain("could not load");
    nodes.find(e => e.type === "button" && e.props.children === "Retry audio")!.props.onClick();
    expect(player.src).toBe(media.audioUrl);
    expect(player.load).toHaveBeenCalledOnce();
    expect(player.focus).toHaveBeenCalledOnce();
    player.playbackRate = 1;
    nodes = tree();
    nodes.find(e => e.type === "audio")!.props.onLoadedMetadata({ currentTarget: player });
    expect(player.playbackRate).toBe(1.5);
    expect(nodes.some(e => e.props.role === "alert")).toBe(false);
  });

  it("shows a recheck or replacement state without exposing media when unavailable", () => {
    const html = renderToStaticMarkup(<GuidanceAudio media={{ state: "unavailable" }} />);
    expect(html).toContain("a recheck or a reviewed replacement");
    expect(html).not.toMatch(/<audio|<a\s|data:/);
  });
});

describe("library downloads route", () => {
  it("does not read the catalogue while access is pending or after denial", async () => {
    let deny!: (error: Error) => void;
    guard.mockReturnValueOnce(new Promise<void>((_resolve, reject) => { deny = reject; }));
    const pending = DownloadsPage();
    expect(guard).toHaveBeenCalledOnce();
    expect(catalogue).not.toHaveBeenCalled();
    deny(new Error("access denied"));
    await expect(pending).rejects.toThrow("access denied");
    expect(catalogue).not.toHaveBeenCalled();
  });

  it("reads after access and renders a truthful empty catalogue", async () => {
    guard.mockResolvedValueOnce(undefined);
    catalogue.mockReturnValueOnce([]);
    const html = renderToStaticMarkup(await DownloadsPage());
    expect(guard.mock.invocationCallOrder[0]).toBeLessThan(catalogue.mock.invocationCallOrder[0]);
    expect(html).toContain("No approved recordings or transcripts are available to download yet.");
    expect(html).not.toMatch(/<audio|download=|Synthetic/);
  });

  it("renders only the projected items after access is granted", async () => {
    guard.mockResolvedValueOnce(undefined);
    catalogue.mockReturnValueOnce([media, { state: "unavailable" }]);
    const html = renderToStaticMarkup(await DownloadsPage());
    expect(html).toContain("Save audio (WAV)");
    expect(html).toContain("a recheck or a reviewed replacement");
    expect(html).not.toContain("No approved recordings");
  });
});
