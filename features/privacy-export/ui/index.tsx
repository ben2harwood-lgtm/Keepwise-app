"use client";

import React, { useEffect, useRef, useState } from "react";
import { openPhoto, PHOTO_LIMITS } from "../../photo-cleaner/logic/image-file";
import { PhotoReview } from "./photo-review";

type OpenPhoto = Awaited<ReturnType<typeof openPhoto>>;

export default function PrivacyExport() {
  const [photo, setPhoto] = useState<OpenPhoto | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const chooser = useRef<HTMLInputElement>(null);
  const inUse = useRef<OpenPhoto | null>(null);
  const generation = useRef(0);

  function release() {
    generation.current++;
    inUse.current?.image.close();
    inUse.current = null;
  }

  function clear() {
    release();
    setPhoto(null);
    setLoading(false);
    setMessage("");
  }

  useEffect(() => {
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      release();
    };
  }, []);

  async function load(file: File) {
    clear();
    setLoading(true);
    const request = generation.current;
    try {
      const opened = await openPhoto(file);
      if (request !== generation.current) {
        opened.image.close();
        return;
      }
      inUse.current = opened;
      setPhoto(opened);
    } catch {
      if (request === generation.current) {
        setMessage("Could not open that image. Choose a supported still PNG or JPEG within the size limits.");
      }
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }

  return <>
    <p>Try this draft with a fictional JPEG or still PNG. Your image is processed in this tab.
      The input limit is {PHOTO_LIMITS.mib} MiB, {PHOTO_LIMITS.edge.toLocaleString("en-GB")} pixels per side,
      and {PHOTO_LIMITS.pixels / 1_000_000} million pixels in total.</p>
    <label>Choose a fictional image <input ref={chooser} type="file" accept="image/png,image/jpeg" style={{ maxWidth: "100%" }}
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file) void load(file);
      }} /></label>
    <p role="status">{loading ? "Opening image…" : message}</p>
    {(photo || loading || message) && <button type="button" className="button button-secondary" onClick={() => {
      clear();
      chooser.current?.focus();
    }}>Clear photo and edits</button>}
    {photo && <PhotoReview key={generation.current} {...photo} />}
  </>;
}
