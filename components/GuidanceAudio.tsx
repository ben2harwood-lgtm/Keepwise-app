"use client";

import React, { useRef, useState } from "react";
import type { GuidanceMedia } from "../lib/media-manifest";
import { appSaveClick } from "../lib/files/output";

export function GuidanceAudio({ media }: { media: GuidanceMedia }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);
  const [speed, setSpeed] = useState("1");

  if (media.state === "unavailable") {
    return <p>This recording and transcript are unavailable. They need a recheck or a reviewed replacement.</p>;
  }

  return (
    <section lang={media.locale}>
      <h2>Guidance audio and transcript</h2>
      <p>Source version {media.sourceVersion}, dated {media.sourceDate}. Reviewed {media.reviewedOn}.</p>
      <audio
        ref={audio}
        controls
        tabIndex={0}
        preload="none"
        src={media.audioUrl}
        aria-label="Guidance recording"
        onError={() => setFailed(true)}
        onLoadedMetadata={(event) => { event.currentTarget.playbackRate = Number(speed); }}
      />
      <label>
        Playback speed{" "}
        <select value={speed} onChange={(event) => {
          const rate = event.currentTarget.value;
          setSpeed(rate);
          if (audio.current) audio.current.playbackRate = Number(rate);
        }}>
          <option value="0.75">0.75×</option>
          <option value="1">1×</option>
          <option value="1.25">1.25×</option>
          <option value="1.5">1.5×</option>
        </select>
      </label>
      {failed && (
        <div>
          <p role="alert">The audio could not load. Retry it or read the transcript below.</p>
          <button type="button" onClick={() => {
            const player = audio.current;
            if (!player) return;
            setFailed(false);
            // Only the local audio built into the page (lib/media-manifest.ts), never another site.
            if (!media.audioUrl.startsWith("data:audio/")) return;
            player.src = media.audioUrl;
            player.load();
            player.focus();
          }}>Retry audio</button>
        </div>
      )}
      <h3>Transcript</h3>
      <p className="whitespace-pre-wrap" style={{ whiteSpace: "pre-wrap" }}>{media.transcript}</p>
      <ul>
        <li data-kw-save><a className="underline" href={media.audioUrl} download={`${media.filename}.wav`} data-kw-save
          onClick={(event) => void appSaveClick(event, `${media.filename}.wav`, "audio/wav")}>Save audio (WAV)</a></li>
        <li data-kw-save><a className="underline" href={media.transcriptUrl} download={`${media.filename}.txt`} data-kw-save
          onClick={(event) => void appSaveClick(event, `${media.filename}.txt`, "text/plain")}>Save transcript (text)</a></li>
      </ul>
      <p>Saved copies work offline. Check here for updates before relying on an older copy.</p>
    </section>
  );
}
